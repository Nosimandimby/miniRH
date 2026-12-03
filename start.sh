#!/usr/bin/env bash
set -e

MINIRH_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "═══════════════════════════════════"
echo "        MiniRH - Lancement"
echo "═══════════════════════════════════"

# ---- Backend ----
echo ""
echo "[1/3] Installation des dépendances backend…"
cd "$MINIRH_DIR/backend"

pip3 install -q -r requirements.txt --break-system-packages --user 2>/dev/null || \
pip install -q -r requirements.txt --break-system-packages --user

if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "       Fichier .env créé"
fi

echo "[2/3] Initialisation de la base de données…"
python3 seed.py

echo "[3/3] Démarrage des serveurs…"

# Nettoyer les anciens processus
pkill -f "uvicorn app.main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 1

cd "$MINIRH_DIR/backend"
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

cd "$MINIRH_DIR/frontend"
npx vite --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!

echo ""
echo "═══════════════════════════════════"
echo "  Backend  → http://localhost:8000"
echo "  Frontend → http://localhost:5173"
echo "═══════════════════════════════════"
echo ""
echo "Identifiants : admin / admin123"
echo ""
echo "Appuyez sur Ctrl+C pour tout arrêter."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait