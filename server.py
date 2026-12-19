#!/usr/bin/env python3
"""Private, read-only DSH expense dashboard server.

Binds to the address supplied at startup and only reads the current session book.
No write endpoint is exposed. Start with:
  LEDGER_BOOK=<book> python3 server.py --host 127.0.0.1 --port 8767
"""
from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import os
import re
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
LEDGER_ROOT = Path(os.environ.get("DSH_LEDGER_ROOT", "~/.dsh/ledger")).expanduser()
BOOK_RE = re.compile(r"^[A-Za-z0-9._-]+$")


def current_book() -> str:
    book = os.environ.get("LEDGER_BOOK") or os.environ.get("DSH_SESSION_ID") or "me"
    if not BOOK_RE.fullmatch(book):
        raise RuntimeError("invalid LEDGER_BOOK")
    return book


def read_rows(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def money(value: object) -> Decimal:
    try:
        return Decimal(str(value or "0")).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        return Decimal("0.00")


def ym(value: str) -> str:
    return value[:7] if value and len(value) >= 7 else ""


def previous_month(month: str) -> str:
    try:
        first = date.fromisoformat(f"{month}-01")
    except ValueError:
        return ""
    prev = first - timedelta(days=1)
    return prev.strftime("%Y-%m")


def percentage(now: Decimal, old: Decimal) -> float | None:
    if old == 0:
        return None
    return round(float((now - old) / old * 100), 1)


def decimal_total(rows: list[dict[str, str]]) -> Decimal:
    return sum((money(r.get("my_amount") or r.get("amount")) for r in rows), Decimal("0.00"))


def make_summary(period: str, month: str) -> dict:
    book_dir = LEDGER_ROOT / "books" / current_book()
    expenses = read_rows(book_dir / "expenses.csv")
    transactions = read_rows(book_dir / "transactions.csv")
    if period != "all":
        expenses = [r for r in expenses if ym(r.get("date", "")) == month]
        compare_rows = [r for r in read_rows(book_dir / "expenses.csv") if ym(r.get("date", "")) == previous_month(month)]
    else:
        compare_rows = []

    total = decimal_total(expenses)
    previous_total = decimal_total(compare_rows)
    by_category: dict[str, Decimal] = {}
    by_day: dict[str, Decimal] = {}
    for row in expenses:
        category = row.get("category") or "未分类"
        by_category[category] = by_category.get(category, Decimal("0.00")) + money(row.get("my_amount") or row.get("amount"))
        day = row.get("date") or "未知日期"
        by_day[day] = by_day.get(day, Decimal("0.00")) + money(row.get("my_amount") or row.get("amount"))

    category_items = sorted(by_category.items(), key=lambda item: item[1], reverse=True)
    recent = sorted(expenses, key=lambda r: (r.get("date", ""), r.get("item", "")), reverse=True)[:8]
    flows = [
        r for r in transactions
        if r.get("kind") in {"transfer", "loan_out", "loan_repay", "debt_repay", "refund", "income", "possible_duplicate"}
    ]
    flows = sorted(flows, key=lambda r: (r.get("date", ""), r.get("time", "")), reverse=True)[:8]
    review_count = sum(1 for r in transactions if r.get("status") == "review")

    def expense_json(row: dict[str, str]) -> dict:
        return {
            "date": row.get("date", ""),
            "category": row.get("category") or "未分类",
            "item": row.get("item") or "未命名消费",
            "amount": float(money(row.get("my_amount") or row.get("amount"))),
            "note": row.get("note", ""),
        }

    def flow_json(row: dict[str, str]) -> dict:
        return {
            "date": row.get("date", ""),
            "time": row.get("time", ""),
            "kind": row.get("kind", ""),
            "amount": float(money(row.get("amount"))),
            "merchant": row.get("merchant") or row.get("counterparty") or "未命名流水",
            "description": row.get("description", ""),
            "status": row.get("status", ""),
        }

    return {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "period": period,
        "month": month,
        "book_label": "我的账本",
        "total": float(total),
        "previous_total": float(previous_total),
        "change_percent": percentage(total, previous_total),
        "count": len(expenses),
        "average": float((total / len(expenses)).quantize(Decimal("0.01"))) if expenses else 0,
        "largest": expense_json(max(expenses, key=lambda r: money(r.get("my_amount") or r.get("amount")))) if expenses else None,
        "categories": [{"name": k, "value": float(v)} for k, v in category_items],
        "daily": [{"date": k, "value": float(v)} for k, v in sorted(by_day.items())],
        "recent": [expense_json(r) for r in recent],
        "flows": [flow_json(r) for r in flows],
        "review_count": review_count,
        "has_data": bool(expenses),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "DshLedgerDashboard/0.1"

    def log_message(self, fmt: str, *args) -> None:
        # 不把账目内容写入访问日志。
        print(f"[dashboard] {self.address_string()} {fmt % args}")

    def send_bytes(self, body: bytes, content_type: str, status: int = 200) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_bytes(b'{"ok":true}', "application/json; charset=utf-8")
            return
        if parsed.path == "/api/summary":
            query = parse_qs(parsed.query)
            period = query.get("period", ["month"])[0]
            if period not in {"month", "all"}:
                period = "month"
            month = query.get("month", [datetime.now().strftime("%Y-%m")])[0]
            if not re.fullmatch(r"20\d\d-\d\d", month):
                month = datetime.now().strftime("%Y-%m")
            try:
                payload = json.dumps(make_summary(period, month), ensure_ascii=False).encode("utf-8")
                self.send_bytes(payload, "application/json; charset=utf-8")
            except Exception:
                self.send_bytes(b'{"error":"unable to read ledger"}', "application/json; charset=utf-8", 500)
            return

        path = "/index.html" if parsed.path in {"", "/"} else parsed.path
        target = (ROOT / path.lstrip("/")).resolve()
        if ROOT not in target.parents and target != ROOT:
            self.send_bytes(b"Not found", "text/plain; charset=utf-8", 404)
            return
        if not target.is_file():
            self.send_bytes(b"Not found", "text/plain; charset=utf-8", 404)
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self.send_bytes(target.read_bytes(), f"{content_type}; charset=utf-8" if content_type.startswith("text/") or content_type == "application/javascript" else content_type)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8767)
    args = parser.parse_args()
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"DSH expense dashboard: http://{args.host}:{args.port}")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
