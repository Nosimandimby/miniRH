#!/usr/bin/env bash
# Wrapper pour lancer le backend MiniRH (utilisé par systemd)
export BACKEND_PORT=8000
DIR="$(dirname "$0")"

cd "$DIR/backend"
exec venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000