#!/usr/bin/env bash
set -euo pipefail
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
export LEDGER_BOOK="${LEDGER_BOOK:-me}"
exec python3 "$ROOT/server.py" --host "${DASHBOARD_HOST:-127.0.0.1}" --port "${DASHBOARD_PORT:-8767}"
