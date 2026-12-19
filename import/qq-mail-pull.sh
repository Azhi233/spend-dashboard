#!/usr/bin/env bash
# QQ 邮箱账单拉取：默认 dry-run；加 --apply 才正式写入 DSH 账本。
# 邮箱密码/授权码只从本机环境变量 LEDGER_MAIL_PASSWORD 读取。
set -euo pipefail

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
: "${LEDGER_MAIL_PASSWORD:?请先在本机安全环境设置 LEDGER_MAIL_PASSWORD（QQ 邮箱授权码），不要发到聊天}"
export LEDGER_BOOK="${LEDGER_BOOK:-${DSH_SESSION_ID:-me}}"
CONFIG="${LEDGER_IMPORT_CONFIG:-$ROOT/ledger_import.json}"
if [[ ! -f "$CONFIG" ]]; then
  CONFIG="$ROOT/ledger_import.example.json"
fi

exec python3 "$ROOT/mail_import.py" \
  --host imap.qq.com \
  --port 993 \
  --user "${LEDGER_MAIL_USER:-bills@example.com}" \
  --limit "${LEDGER_MAIL_LIMIT:-20}" \
  --config "$CONFIG" \
  "$@"
