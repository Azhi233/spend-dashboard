#!/usr/bin/env python3
"""从 IMAP 邮箱拉取账单附件，并交给 ledger_import.py。

安全边界：
- 邮箱密码只从 LEDGER_MAIL_PASSWORD 环境变量读取，不接受命令行参数、不写入文件。
- 原始附件保存在当前账本的 raw-mail/（0700/0600），只记录 UID/哈希，不保存邮件正文。
- 默认 dry-run；定时任务应显式传 --apply。
- 仅处理 CSV 和 ZIP 内的 CSV；PDF/XLSX 只记录为未支持，不会擅自解析。

示例：
  export LEDGER_BOOK=<当前账本>
  export LEDGER_MAIL_PASSWORD='由你在本机安全设置，不要发给我'
  python3 import/mail_import.py \\
    --host imap.example.com --user bills@example.com \\
    --config import/ledger_import.json --apply

支付宝/微信 ZIP 若有密码，可在本机设置 LEDGER_ALIPAY_ZIP_PASSWORD 或
LEDGER_WECHAT_ZIP_PASSWORD；脚本不会打印、保存或上传密码。
"""
from __future__ import annotations

import argparse
import email
import hashlib
import imaplib
import json
import os
import re
import shutil
import sys
import tempfile
import zipfile
from email import policy
from email.message import Message
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
import ledger_import as ledger  # noqa: E402

MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024
MAX_EXTRACTED_BYTES = 100 * 1024 * 1024


def secure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)
    os.chmod(path, 0o700)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def safe_name(name: str) -> str:
    name = Path(name or "attachment.bin").name
    name = re.sub(r"[^A-Za-z0-9._一-龥-]+", "_", name)
    return name[:180] or "attachment.bin"


def infer_source(subject: str, sender: str, filename: str) -> str:
    text = f"{subject} {sender} {filename}".lower()
    if any(x in text for x in ("支付宝", "alipay")):
        return "alipay"
    if any(x in text for x in ("微信", "wechat", "weixin", "财付通")):
        return "wechat"
    return "bank"


def state_path(book: str) -> Path:
    return ledger.book_dir(book) / "mail_import_state.json"


def load_state(book: str) -> dict:
    path = state_path(book)
    if not path.exists():
        return {"uidvalidity": "", "processed": {}}
    try:
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("processed", {}), dict):
            return data
    except (OSError, ValueError):
        pass
    return {"uidvalidity": "", "processed": {}}


def save_state(book: str, state: dict) -> None:
    path = state_path(book)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent), text=True)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.chmod(tmp, 0o600)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def save_attachment(raw_root: Path, filename: str, payload: bytes) -> Tuple[Path, str]:
    if len(payload) > MAX_ATTACHMENT_BYTES:
        raise ValueError(f"附件超过 {MAX_ATTACHMENT_BYTES // 1024 // 1024} MB 限制")
    digest = sha256_bytes(payload)
    directory = raw_root / digest[:16]
    secure_dir(directory)
    path = directory / safe_name(filename)
    if not path.exists():
        with path.open("wb") as f:
            f.write(payload)
        os.chmod(path, 0o600)
    return path, digest


def attachment_parts(message: Message) -> Iterable[Tuple[str, bytes]]:
    if not message.is_multipart():
        return []
    result = []
    for part in message.walk():
        if part.is_multipart():
            continue
        filename = part.get_filename()
        if not filename:
            continue
        payload = part.get_payload(decode=True)
        if payload is not None:
            result.append((filename, payload))
    return result


def zip_password(source: str) -> Optional[bytes]:
    key = "LEDGER_ALIPAY_ZIP_PASSWORD" if source == "alipay" else "LEDGER_WECHAT_ZIP_PASSWORD" if source == "wechat" else "LEDGER_BILL_ZIP_PASSWORD"
    value = os.environ.get(key)
    return value.encode() if value else None


def safe_extract_csvs(archive: Path, source: str, raw_root: Path) -> List[Path]:
    password = zip_password(source)
    output: List[Path] = []
    total = 0
    with zipfile.ZipFile(archive) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            member = Path(info.filename)
            if member.is_absolute() or ".." in member.parts:
                raise ValueError("ZIP 含有不安全路径，已拒绝解压")
            if info.file_size > MAX_ATTACHMENT_BYTES or total + info.file_size > MAX_EXTRACTED_BYTES:
                raise ValueError("ZIP 解压内容超过安全大小限制")
            if not member.name.lower().endswith(".csv"):
                continue
            try:
                with zf.open(info, "r", pwd=password) as src:
                    data = src.read(MAX_ATTACHMENT_BYTES + 1)
            except RuntimeError as exc:
                if "password" in str(exc).lower() or "encrypted" in str(exc).lower():
                    raise ValueError("ZIP 需要密码；请在本机设置对应的 LEDGER_*_ZIP_PASSWORD") from exc
                raise
            if len(data) > MAX_ATTACHMENT_BYTES:
                raise ValueError("ZIP 内 CSV 超过大小限制")
            total += len(data)
            digest = sha256_bytes(data)
            directory = raw_root / "extracted" / digest[:16]
            secure_dir(directory)
            path = directory / safe_name(member.name)
            if not path.exists():
                with path.open("wb") as f:
                    f.write(data)
                os.chmod(path, 0o600)
            output.append(path)
    return output


def mail_header(message: Message, name: str) -> str:
    value = str(message.get(name, ""))
    return ledger.clean_text(value)


def fetch_message(client: imaplib.IMAP4_SSL, uid: bytes) -> Message:
    typ, data = client.uid("fetch", uid, "(RFC822)")
    if typ != "OK" or not data or not isinstance(data[0], tuple):
        raise RuntimeError(f"无法读取邮件 UID {uid.decode(errors='replace')}")
    return email.message_from_bytes(data[0][1], policy=policy.default)


def run_import(book: str, files: List[Path], source: str, config: Optional[str], apply: bool) -> int:
    namespace = argparse.Namespace(
        files=[str(p) for p in files], source=source, config=config,
        book=book, apply=apply,
    )
    return ledger.import_files(namespace)


def process_mail(client: imaplib.IMAP4_SSL, uid: bytes, args: argparse.Namespace, raw_root: Path) -> Tuple[str, str, List[str], List[str]]:
    """返回 (status, message, skipped, hashes)；status ∈ imported|skipped|failed。"""
    message = fetch_message(client, uid)
    subject = mail_header(message, "Subject")
    sender = mail_header(message, "From")
    supported: Dict[str, List[Path]] = {"alipay": [], "wechat": [], "bank": []}
    attachment_hashes: List[str] = []
    skipped: List[str] = []
    for filename, payload in attachment_parts(message):
        lower = filename.lower()
        source = infer_source(subject, sender, filename)
        try:
            saved, digest = save_attachment(raw_root, filename, payload)
            attachment_hashes.append(digest)
            if lower.endswith(".csv"):
                supported[source].append(saved)
            elif lower.endswith(".zip"):
                supported[source].extend(safe_extract_csvs(saved, source, raw_root))
            elif lower.endswith((".pdf", ".xlsx", ".xls")):
                skipped.append(f"{filename}（暂不解析 {Path(filename).suffix}）")
            else:
                skipped.append(f"{filename}（不支持的附件类型）")
        except Exception as exc:
            skipped.append(f"{filename}（{exc}）")
    if not any(supported.values()):
        return "skipped", f"{subject or '(无主题)'}：无账单 CSV，跳过", skipped, attachment_hashes
    failures = []
    for source, files in supported.items():
        if not files:
            continue
        result = run_import(args.book, files, source, args.config, args.apply)
        if result != 0:
            failures.append(source)
    if failures:
        return "failed", f"{subject or '(无主题)'}：导入失败 {','.join(failures)}", skipped, attachment_hashes
    return "imported", f"{subject or '(无主题)'}：已处理 {sum(len(x) for x in supported.values())} 个 CSV", skipped, attachment_hashes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", required=True, help="IMAP SSL 主机")
    parser.add_argument("--port", type=int, default=993)
    parser.add_argument("--user", required=True, help="邮箱地址；密码不放命令行")
    parser.add_argument("--mailbox", default="INBOX")
    parser.add_argument("--book", default=None)
    parser.add_argument("--config")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--all", action="store_true", help="不只处理未读邮件；仍受 UID 状态去重")
    parser.add_argument("--apply", action="store_true", help="导入并写账本；默认只预览")
    args = parser.parse_args()
    password = os.environ.get("LEDGER_MAIL_PASSWORD")
    if not password:
        raise SystemExit("未设置 LEDGER_MAIL_PASSWORD；请在本机安全环境中设置，不要把密码写入脚本或发到聊天")
    book = args.book or ledger.default_book()
    if args.book and args.book != ledger.default_book():
        raise SystemExit("写操作只能写当前会话账本；请用 LEDGER_BOOK 指定当前账本")
    args.book = book
    directory = ledger.book_dir(book)
    raw_root = directory / "raw-mail"
    secure_dir(raw_root)
    state = load_state(book)

    client = imaplib.IMAP4_SSL(args.host, args.port)
    try:
        client.login(args.user, password)
        typ, data = client.select(args.mailbox)
        if typ != "OK":
            raise SystemExit(f"无法打开邮箱文件夹：{args.mailbox}")
        response = client.response("UIDVALIDITY")
        uidvalidity = str(response[1][0]) if response and response[1] else ""
        if state.get("uidvalidity") and state["uidvalidity"] != uidvalidity:
            state["processed"] = {}
        state["uidvalidity"] = uidvalidity
        criteria = "ALL" if args.all else "UNSEEN"
        typ, data = client.uid("search", None, criteria)
        if typ != "OK":
            raise SystemExit("IMAP 搜索失败")
        uids = data[0].split()[-max(1, args.limit):] if data and data[0] else []
        if not uids:
            print("没有待处理邮件")
            return 0
        done = 0
        skipped_count = 0
        failed = 0
        for uid in uids:
            key = uid.decode(errors="replace")
            if key in state.get("processed", {}):
                continue
            try:
                status, message, skipped, hashes = process_mail(client, uid, args, raw_root)
            except Exception as exc:
                status, message, skipped, hashes = "failed", f"UID {key}：{exc}", [], []
            print(message)
            for item in skipped:
                print(f"  跳过/待处理：{item}")
            if status in ("imported", "skipped"):
                if status == "imported":
                    done += 1
                else:
                    skipped_count += 1
                if args.apply:
                    state.setdefault("processed", {})[key] = {"attachments": hashes, "apply": True}
                    client.uid("store", uid, "+FLAGS", "(\\Seen)")
                # 保留最近 5000 个 UID，避免状态文件无限增长。
                if len(state["processed"]) > 5000:
                    for old in sorted(state["processed"], key=lambda x: int(x) if x.isdigit() else 0)[:-5000]:
                        state["processed"].pop(old, None)
                save_state(book, state)
            else:
                failed += 1
        print(f"邮件处理完成：导入 {done}，无账单跳过 {skipped_count}，失败/待处理 {failed}；模式={'apply' if args.apply else 'dry-run'}")
        return 1 if failed else 0
    finally:
        try:
            client.logout()
        except Exception:
            pass


if __name__ == "__main__":
    raise SystemExit(main())
