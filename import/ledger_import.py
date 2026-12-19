#!/usr/bin/env python3
"""把微信/支付宝/银行卡导出的 CSV 安全地导入 DSH 个人账本。

设计原则：
- expenses.csv 只写真正的消费；账户间转账、借出、收回、退款都只进 transactions.csv。
- 默认 dry-run；只有显式 --apply 才写账本。
- 不猜“转给某人”是借款还是赠与，放进 review 状态，之后用 resolve 明确处理。
- 以交易号/指纹幂等；银行卡的“支付宝/财付通”流水不直接记消费，避免与钱包账单重复。

示例：
  python3 import/ledger_import.py import ~/Downloads/alipay.csv --source alipay
  python3 import/ledger_import.py import ~/Downloads/wechat.csv --source wechat --apply
  python3 import/ledger_import.py review
  python3 import/ledger_import.py resolve TXID --kind lend --note "借给朋友 A"

配置（可选）：
  --config import/ledger_import.example.json
  LEDGER_BOOK=<当前账本名> python3 import/ledger_import.py ...
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import tempfile
import unicodedata
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

LEDGER_ROOT = Path(os.environ.get("DSH_LEDGER_ROOT", "~/.dsh/ledger")).expanduser()
DEFAULT_CONFIG = Path(__file__).with_name("ledger_import.example.json")
TX_FIELDS = [
    "id", "date", "time", "source", "source_id", "kind", "direction",
    "amount", "currency", "merchant", "description", "category",
    "account_from", "account_to", "counterparty", "status", "fingerprint", "note",
    "linked_event_id", "loan_id", "raw_file_hash", "confidence",
]
EXPENSE_FIELDS = ["date", "category", "item", "amount", "share", "my_amount", "note"]
DIGITAL_SOURCES = {"alipay", "wechat"}
BANK_MARKERS = ("支付宝", "微信", "财付通", "微信支付", "支付宝（中国）", "网联")
SUCCESS_MARKERS = ("成功", "已完成", "支付成功", "交易成功", "已入账", "正常")
FAIL_MARKERS = ("失败", "关闭", "撤销", "退款成功", "不计入")
TRANSFER_WORDS = ("转账", "转入", "转出", "零钱通", "余额宝", "提现", "充值", "还款")
REFUND_WORDS = ("退款", "退回", "返还", "售后")
REPAY_WORDS = ("还款", "归还", "收回", "还钱", "借款返还")


def default_book() -> str:
    return os.environ.get("LEDGER_BOOK") or os.environ.get("DSH_SESSION_ID") or "me"


def book_dir(book: str) -> Path:
    # 账本名来自环境/命令行，不允许穿越到 ledger 目录外。
    if not re.fullmatch(r"[A-Za-z0-9._-]+", book):
        raise SystemExit("账本名只能包含字母、数字、点、下划线和连字符")
    return LEDGER_ROOT / "books" / book


def read_json(path: Optional[Path]) -> dict:
    if path is None:
        path = DEFAULT_CONFIG
    if not path.exists():
        return {}
    with path.open(encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        raise SystemExit("配置文件必须是 JSON 对象")
    return data


def clean_text(value: object) -> str:
    s = "" if value is None else str(value)
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", s)).strip()


def norm_text(value: object) -> str:
    s = clean_text(value).lower()
    s = re.sub(r"[\s\-_/（）()：:，,。.!！?？'\"`·]+", "", s)
    return s


def parse_amount(value: object) -> Optional[Decimal]:
    s = clean_text(value).replace(",", "").replace("，", "")
    if not s or s in {"-", "—", "--"}:
        return None
    negative = s.startswith("-") or (s.startswith("(") and s.endswith(")"))
    s = re.sub(r"[^0-9.\-]", "", s.strip("()"))
    if not s or s in {"-", "."}:
        return None
    try:
        amount = abs(Decimal(s))
    except (InvalidOperation, ValueError):
        return None
    return -amount if negative else amount


def parse_datetime(value: object) -> Tuple[str, str]:
    s = clean_text(value)
    if not s:
        return "", ""
    s = s.replace("年", "-").replace("月", "-").replace("日", " ")
    s = re.sub(r"\s+", " ", s)
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d", "%Y/%m/%d %H:%M:%S", "%Y/%m/%d %H:%M", "%Y/%m/%d"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt.strftime("%Y-%m-%d"), dt.strftime("%H:%M:%S") if "%H" in fmt else ""
        except ValueError:
            pass
    m = re.search(r"(20\d\d)[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?", s)
    if m:
        d = f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
        t = f"{int(m.group(4)):02d}:{m.group(5)}:{m.group(6) or '00'}" if m.group(4) else ""
        return d, t
    return "", ""


def detect_header(rows: List[List[str]]) -> Tuple[int, List[str]]:
    labels = {
        "交易时间", "交易创建时间", "交易日期", "日期", "交易号", "交易单号", "流水号",
        "交易对方", "商家名称", "对方户名", "商品", "商品说明", "交易分类",
        "金额", "收/付款", "收付款", "支出", "收入", "借方", "贷方", "支付方式",
        "收/付款方式", "交易类型", "交易摘要", "摘要", "当前状态", "交易状态",
    }
    best = (-1, -1, [])
    for i, row in enumerate(rows[:80]):
        normalized = [clean_text(x) for x in row]
        score = sum(1 for x in normalized if x in labels)
        if score > best[0]:
            best = (score, i, normalized)
    if best[0] < 2:
        raise ValueError("找不到账单表头；请确认导出的是 CSV，并用 --source 指定渠道")
    return best[1], best[2]


def read_csv_rows(path: Path) -> Tuple[List[Dict[str, str]], str]:
    raw = path.read_bytes()
    encodings = ("utf-8-sig", "gb18030", "utf-8")
    last_error = None
    for encoding in encodings:
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError as exc:
            last_error = exc
    else:
        raise ValueError(f"无法解码 {path.name}: {last_error}")
    rows = list(csv.reader(text.splitlines()))
    header_i, headers = detect_header(rows)
    data: List[Dict[str, str]] = []
    for row in rows[header_i + 1:]:
        if not any(clean_text(x) for x in row):
            continue
        row = row + [""] * max(0, len(headers) - len(row))
        data.append({headers[i]: clean_text(row[i]) for i in range(len(headers))})
    return data, encoding


def first(row: Dict[str, str], names: Iterable[str]) -> str:
    for name in names:
        if name in row and clean_text(row[name]):
            return clean_text(row[name])
    return ""


def source_account(source: str, row: Dict[str, str], config: dict) -> str:
    accounts = config.get("accounts", {})
    default = accounts.get(source, {"wechat": "微信钱包", "alipay": "支付宝", "bank": "银行卡"}.get(source, source))
    method = first(row, ("收/付款方式", "支付方式", "付款方式", "账户", "账号"))
    aliases = config.get("payment_account_aliases", {})
    for alias, account in aliases.items():
        if alias and alias in method:
            return clean_text(account)
    return clean_text(default)


def own_account_match(text: str, config: dict) -> str:
    t = clean_text(text)
    for account, aliases in config.get("own_account_aliases", {}).items():
        values = [account] + (aliases if isinstance(aliases, list) else [])
        if any(a and a in t for a in values):
            return clean_text(account)
    return ""


def category_for(merchant: str, description: str, provided: str, config: dict) -> str:
    if provided:
        return provided
    text = f"{merchant} {description}"
    for category, words in config.get("category_rules", {}).items():
        if any(clean_text(word) and clean_text(word) in text for word in words):
            return category
    return "待分类"


def normalize_direction(source: str, row: Dict[str, str], amount: Optional[Decimal]) -> Tuple[str, Decimal]:
    direction_value = first(row, ("收/付款", "收付款", "借贷标志", "方向", "交易方向"))
    typ = first(row, ("交易类型", "交易摘要", "摘要", "类型"))
    debit = parse_amount(first(row, ("支出", "借方", "付款金额", "借方金额")))
    credit = parse_amount(first(row, ("收入", "贷方", "收款金额", "贷方金额")))
    if debit is not None and debit != 0:
        return "out", abs(debit)
    if credit is not None and credit != 0:
        return "in", abs(credit)
    text = f"{direction_value} {typ}"
    if any(x in text for x in ("收入", "收款", "入账", "转入", "退款")):
        return "in", abs(amount or Decimal("0"))
    if any(x in text for x in ("支出", "付款", "消费", "转出", "借记")):
        return "out", abs(amount or Decimal("0"))
    # 银行 CSV 中负数一般表示支出；支付宝/微信金额列本身通常无符号，交给类型字段判断。
    if amount is not None and amount < 0:
        return "out", abs(amount)
    return "unknown", abs(amount or Decimal("0"))


def status_of(row: Dict[str, str]) -> str:
    s = first(row, ("当前状态", "交易状态", "状态"))
    if not s:
        return "ok"
    if any(x in s for x in FAIL_MARKERS):
        return "bad"
    if any(x in s for x in SUCCESS_MARKERS):
        return "ok"
    return "review"


def stable_id(source: str, source_id: str, fingerprint: str) -> str:
    raw = f"{source}|{source_id}|{fingerprint}".encode("utf-8")
    return hashlib.sha1(raw).hexdigest()[:16]


def fingerprint(date: str, time: str, amount: Decimal, direction: str, merchant: str, description: str) -> str:
    # 精确到分钟，避免不同导出文件中秒数格式差异造成重复。
    minute = time[:5] if time else ""
    raw = "|".join((date, minute, f"{amount:.2f}", direction, norm_text(merchant), norm_text(description)))
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:20]


def infer_internal_account(text: str, config: dict) -> str:
    configured = own_account_match(text, config)
    if configured:
        return configured
    for markers, account in (
        (("支付宝", "余额宝"), "支付宝"),
        (("微信", "财付通", "零钱", "零钱通"), "微信钱包"),
        (("花呗",), "花呗"),
        (("信用卡",), "信用卡"),
        (("银行卡", "银行", "储蓄卡", "借记卡"), "银行卡"),
    ):
        if any(x in text for x in markers):
            return account
    return ""


def parse_record(source: str, row: Dict[str, str], config: dict, raw_file_hash: str = "") -> dict:
    if source == "alipay":
        date_value = first(row, ("交易创建时间", "交易时间", "时间"))
        source_id = first(row, ("交易号", "商家订单号", "流水号"))
        merchant = first(row, ("交易对方", "商家名称", "对方"))
        description = first(row, ("商品说明", "商品", "交易备注", "备注"))
        provided_category = first(row, ("交易分类", "分类"))
        amount_value = first(row, ("金额", "订单金额"))
        type_value = first(row, ("收/付款", "交易类型"))
    elif source == "wechat":
        date_value = first(row, ("交易时间", "时间"))
        source_id = first(row, ("交易单号", "交易号", "流水号"))
        merchant = first(row, ("交易对方", "商户", "对方"))
        description = first(row, ("商品", "商品说明", "备注"))
        provided_category = ""
        amount_value = first(row, ("金额(元)", "金额", "交易金额"))
        type_value = first(row, ("交易类型", "收/付款"))
    else:
        date_value = first(row, ("交易日期", "交易时间", "日期", "记账日期"))
        source_id = first(row, ("流水号", "交易流水号", "参考号", "交易号"))
        merchant = first(row, ("交易对方", "对方户名", "商户名称", "收款人", "付款人"))
        description = first(row, ("交易摘要", "摘要", "用途", "备注"))
        provided_category = ""
        amount_value = first(row, ("金额", "交易金额", "发生额"))
        type_value = first(row, ("借贷标志", "收付款", "方向", "交易方向", "交易类型"))
    d, t = parse_datetime(date_value)
    amount = parse_amount(amount_value)
    direction, amount = normalize_direction(source, row, amount)
    merchant = clean_text(merchant)
    description = clean_text(description)
    status = status_of(row)
    account_from = source_account(source, row, config) if direction == "out" else ""
    account_to = source_account(source, row, config) if direction == "in" else ""
    combined = f"{type_value} {merchant} {description}"
    own_target = infer_internal_account(combined, config)
    kind = "expense"
    state = "imported"
    note = ""

    if status == "bad" or not d or not amount:
        kind, state = "ignore", "ignored"
        note = "状态失败/撤销/缺少日期或金额"
    elif own_target and any(x in combined for x in ("转账", "转入", "转出", "提现", "充值", "还款", "余额宝", "零钱通")):
        kind = "transfer"
        if direction == "out":
            account_to = own_target
        else:
            account_from = own_target
        state = "imported"
        note = "本人账户间转账，不计入消费"
    elif any(x in combined for x in REFUND_WORDS) and direction == "in":
        kind, state = "refund", "review"
        note = "退款/退回需与原消费核对"
    elif source in DIGITAL_SOURCES and ("转账" in combined or any(x in combined for x in ("红包", "转给", "转入", "转出")) or any(x in combined for x in REPAY_WORDS)):
        if direction == "in" and any(x in combined for x in REPAY_WORDS):
            kind, state = "loan_repay", "review"
            note = "收到个人转账，是否为借款收回/还款待确认"
        elif direction == "out" and any(x in combined for x in REPAY_WORDS):
            kind, state = "debt_repay", "review"
            note = "向个人/机构付款且含还款语义，不能当作消费，待确认债务归属"
        elif direction == "out":
            kind, state = "loan_out", "review"
            note = "转给他人不自动算消费：可能借出、赠与或其他转账"
        else:
            kind, state = "review", "review"
            note = "个人转账用途待确认"
    elif source == "bank" and direction == "out" and any(x in combined for x in BANK_MARKERS):
        kind, state = "possible_duplicate", "review"
        note = "银行卡钱包扣款可能已出现在微信/支付宝账单，待跨渠道核对"
    elif any(x in combined for x in TRANSFER_WORDS) and source == "bank":
        kind, state = "review", "review"
        note = "银行转账/充值未识别为本人账户转账，待确认"
    else:
        kind = "expense" if direction == "out" else "income"
        if kind == "income":
            state = "review"
            note = "收入/收款不计入消费，需确认是否为退款、借款收回或其他收入"

    category = category_for(merchant, description, provided_category, config)
    fp = fingerprint(d, t, amount, direction, merchant, description)
    return {
        "id": stable_id(source, source_id, fp), "date": d, "time": t, "source": source,
        "source_id": source_id, "kind": kind, "direction": direction,
        "amount": f"{amount:.2f}", "currency": "CNY", "merchant": merchant,
        "description": description, "category": category, "account_from": account_from,
        "account_to": account_to, "counterparty": merchant, "status": state,
        "fingerprint": fp, "note": note, "linked_event_id": "", "loan_id": "",
        "raw_file_hash": raw_file_hash, "confidence": "high" if state == "imported" else "review",
    }


def read_table(path: Path, fields: List[str]) -> List[dict]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def atomic_write(path: Path, fields: List[str], rows: List[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent), text=True)
    try:
        with os.fdopen(fd, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
            writer.writeheader()
            for row in rows:
                writer.writerow({k: row.get(k, "") for k in fields})
        os.chmod(tmp, 0o600)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def load_book(book: str) -> Tuple[Path, List[dict], List[dict]]:
    directory = book_dir(book)
    return directory, read_table(directory / "transactions.csv", TX_FIELDS), read_table(directory / "expenses.csv", EXPENSE_FIELDS)


def exact_duplicate(record: dict, transactions: List[dict], expenses: List[dict]) -> bool:
    for old in transactions:
        if record.get("source_id") and record["source_id"] == old.get("source_id") and record["source"] == old.get("source"):
            return True
        if record.get("fingerprint") and record["fingerprint"] == old.get("fingerprint"):
            return True
    item_norm = norm_text(f"{record.get('merchant', '')} {record.get('description', '')}")
    if record.get("kind") == "expense":
        for old in expenses:
            if old.get("date") == record.get("date") and abs(Decimal(old.get("amount", "0") or "0") - Decimal(record.get("amount", "0") or "0")) < Decimal("0.005"):
                if norm_text(old.get("item", "")) and norm_text(old.get("item", "")) in item_norm or item_norm and item_norm in norm_text(old.get("item", "")):
                    return True
    return False


def cross_wallet_duplicate(record: dict, transactions: List[dict]) -> bool:
    if record.get("source") != "bank" or record.get("kind") != "possible_duplicate":
        return False
    for old in transactions:
        if old.get("source") not in DIGITAL_SOURCES or old.get("direction") != "out" or old.get("date") != record.get("date"):
            continue
        if abs(Decimal(old.get("amount", "0") or "0") - Decimal(record.get("amount", "0") or "0")) > Decimal("0.005"):
            continue
        # 银行导出的钱包扣款通常只有“支付宝/财付通”，不与实际商户名相同；同日同额即列为待核对而不再次记账。
        return True
    return False


def import_files(args: argparse.Namespace) -> int:
    if args.book and args.book != default_book():
        raise SystemExit("写操作只能写当前会话账本；请先设置 LEDGER_BOOK，再不要用 --book 指向其他账本")
    config = read_json(Path(args.config).expanduser() if args.config else None)
    book = args.book or default_book()
    directory, transactions, expenses = load_book(book)
    parsed: List[dict] = []
    for filename in args.files:
        path = Path(filename).expanduser()
        if not path.is_file():
            print(f"跳过：找不到文件 {path}", file=sys.stderr)
            continue
        source = args.source
        if source == "auto":
            name = path.name.lower()
            source = "alipay" if "alipay" in name or "支付宝" in name else "wechat" if "wechat" in name or "微信" in name else "bank"
        try:
            rows, encoding = read_csv_rows(path)
            print(f"读取 {path.name}：{len(rows)} 行，编码 {encoding}")
            raw_hash = hashlib.sha256(path.read_bytes()).hexdigest()
            for row in rows:
                parsed.append(parse_record(source, row, config, raw_hash))
        except Exception as exc:
            print(f"无法解析 {path.name}：{exc}", file=sys.stderr)
    if not parsed:
        print("没有可导入的记录")
        return 1
    new_records: List[dict] = []
    skipped = 0
    for record in parsed:
        if exact_duplicate(record, transactions + new_records, expenses) or cross_wallet_duplicate(record, transactions + new_records):
            skipped += 1
            continue
        new_records.append(record)
    counts: Dict[str, int] = {}
    for r in new_records:
        counts[f"{r['kind']}:{r['status']}"] = counts.get(f"{r['kind']}:{r['status']}", 0) + 1
    print(f"候选 {len(parsed)} 条；新增 {len(new_records)} 条；重复跳过 {skipped} 条")
    print("分类：" + ("，".join(f"{k}={v}" for k, v in sorted(counts.items())) or "无"))
    for r in new_records:
        print(f"  {r['date']} {r['amount']:>8} {r['source']:<6} {r['kind']:<17} {r['merchant'][:24]} {r['note']}")
    if not args.apply:
        print("仅预览，未写入。确认无误后加 --apply。")
        return 0
    all_transactions = transactions + new_records
    all_expenses = list(expenses)
    for r in new_records:
        if r["kind"] == "expense" and r["status"] == "imported":
            all_expenses.append({
                "date": r["date"], "category": r["category"],
                "item": r["merchant"] or r["description"] or "未命名消费",
                "amount": r["amount"], "share": "自付", "my_amount": r["amount"],
                "note": f"event:{r['id']}；{r['source']} 导入" + (f"；{r['description']}" if r["description"] and r["description"] != r["merchant"] else ""),
            })
    all_transactions.sort(key=lambda r: (r.get("date", ""), r.get("time", ""), r.get("id", "")))
    all_expenses.sort(key=lambda r: (r.get("date", ""), r.get("category", ""), r.get("item", "")))
    atomic_write(directory / "transactions.csv", TX_FIELDS, all_transactions)
    atomic_write(directory / "expenses.csv", EXPENSE_FIELDS, all_expenses)
    print(f"已写入账本〔{book}〕：transactions.csv + expenses.csv")
    print(f"待复核：{sum(1 for r in new_records if r['status'] == 'review')} 条；用 review 查看")
    return 0


def cmd_review(args: argparse.Namespace) -> int:
    book = args.book or default_book()
    _, transactions, _ = load_book(book)
    rows = [r for r in transactions if r.get("status") == "review"]
    if not rows:
        print(f"〔{book}〕没有待复核流水")
        return 0
    for r in rows:
        print(f"{r['id']}  {r['date']} {r['amount']}  {r['source']}  {r['kind']}  {r['merchant']}  {r['note']}")
    print(f"共 {len(rows)} 条。resolve 用法：resolve <ID> --kind loan_out|loan_repay|debt_repay|transfer|expense|income|refund|ignore")
    return 0


def cmd_resolve(args: argparse.Namespace) -> int:
    if args.book and args.book != default_book():
        raise SystemExit("写操作只能写当前会话账本；请先设置 LEDGER_BOOK，再不要用 --book 指向其他账本")
    book = args.book or default_book()
    directory, transactions, expenses = load_book(book)
    matches = [r for r in transactions if r.get("id") == args.id]
    if not matches:
        print(f"找不到流水 ID：{args.id}", file=sys.stderr)
        return 1
    r = matches[0]
    aliases = {"lend": "loan_out", "lend_repayment": "loan_repay"}
    args.kind = aliases.get(args.kind, args.kind)
    allowed = {"loan_out", "loan_repay", "debt_repay", "transfer", "expense", "income", "refund", "ignore"}
    if args.kind not in allowed:
        print("kind 必须是：" + ", ".join(sorted(allowed)), file=sys.stderr)
        return 1
    if args.kind == "expense" and r.get("direction") != "out":
        print("收入方向不能解析为 expense", file=sys.stderr)
        return 1
    r["kind"] = args.kind
    r["status"] = "ignored" if args.kind == "ignore" else "imported"
    if args.category:
        r["category"] = args.category
    if args.note:
        r["note"] = args.note
    if args.apply and args.kind == "expense":
        marker = f"event:{r['id']}"
        if not any(marker in x.get("note", "") for x in expenses):
            expenses.append({"date": r["date"], "category": r["category"] or "待分类", "item": r["merchant"] or r["description"] or "未命名消费", "amount": r["amount"], "share": "自付", "my_amount": r["amount"], "note": f"{marker}；{r['source']} 转人工确认"})
    if not args.apply:
        print(f"预览：{r['id']} → {args.kind}；加 --apply 才写入")
        return 0
    atomic_write(directory / "transactions.csv", TX_FIELDS, transactions)
    atomic_write(directory / "expenses.csv", EXPENSE_FIELDS, expenses)
    print(f"已处理 {r['id']}：{args.kind}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    imp = sub.add_parser("import", help="导入 CSV，默认只预览")
    imp.add_argument("files", nargs="+")
    imp.add_argument("--source", choices=("auto", "alipay", "wechat", "bank"), default="auto")
    imp.add_argument("--config")
    imp.add_argument("--book")
    imp.add_argument("--apply", action="store_true")
    rev = sub.add_parser("review", help="列出待复核流水")
    rev.add_argument("--book")
    res = sub.add_parser("resolve", help="明确一条待复核流水的性质")
    res.add_argument("id")
    res.add_argument("--kind", required=True)
    res.add_argument("--category")
    res.add_argument("--note")
    res.add_argument("--book")
    res.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    if args.command == "import":
        return import_files(args)
    if args.command == "review":
        return cmd_review(args)
    return cmd_resolve(args)


if __name__ == "__main__":
    raise SystemExit(main())
