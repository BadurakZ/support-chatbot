#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
fi
. .venv/bin/activate
pip install -q -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port "${PORT:-8000}"
