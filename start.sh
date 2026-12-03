#!/usr/bin/env bash
set -e

MINIRH_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "═══════════════════════════════════"
echo "        MiniRH - Lancement"
echo "═══════════════════════════════════"

# ---- Vérifications préalables ----
echo ""
echo "→ Vérification des prérequis…"

if ! command -v python3 &>/dev/null; then
    echo "❌ Python3 introuvable. Installe Python 3.11+ : https://python.org"
    exit 1
fi
echo "  ✓ Python3 $(python3 --version | cut -d' ' -f2)"

# Trouver pip (python3 -m pip, pip3, ou pip)
PIP_CMD=""
if python3 -m pip --version &>/dev/null; then
    PIP_CMD="python3 -m pip"
elif command -v pip3 &>/dev/null; then
    PIP_CMD="pip3"
elif command -v pip &>/dev/null; then
    PIP_CMD="pip"
fi

if [ -z "$PIP_CMD" ]; then
    echo "  → pip introuvable. Installation de pip…"
    if command -v curl &>/dev/null; then
        curl -sS https://bootstrap.pypa.io/get-pip.py | python3 || true
    elif command -v wget &>/dev/null; then
        wget -qO- https://bootstrap.pypa.io/get-pip.py | python3 || true
    else
        echo "⚠️  curl/wget introuvable. Installation manuelle nécessaire :"
        echo "   curl -sS https://bootstrap.pypa.io/get-pip.py | python3"
    fi
    # Re-vérifier après installation (dans le PATH et ~/.local/bin)
    if python3 -m pip --version &>/dev/null; then
        PIP_CMD="python3 -m pip"
    elif command -v pip3 &>/dev/null; then
        PIP_CMD="pip3"
    elif command -v pip &>/dev/null; then
        PIP_CMD="pip"
    elif [ -f "$HOME/.local/bin/pip3" ]; then
        PIP_CMD="$HOME/.local/bin/pip3"
    elif [ -f "$HOME/.local/bin/pip" ]; then
        PIP_CMD="$HOME/.local/bin/pip"
    fi
fi

if [ -z "$PIP_CMD" ]; then
    echo "❌ pip toujours introuvable. Installe-le manuellement :"
    echo "   curl -sS https://bootstrap.pypa.io/get-pip.py | python3"
    exit 1
fi
echo "  ✓ $(python3 -m pip --version 2>/dev/null || $PIP_CMD --version 2>/dev/null || echo pip)"

if ! command -v node &>/dev/null; then
    echo "❌ Node.js introuvable. Installe Node 18+ : https://nodejs.org"
    exit 1
fi
echo "  ✓ Node $(node --version)"

if ! command -v npm &>/dev/null; then
    echo "❌ npm introuvable."
    exit 1
fi
echo "  ✓ npm $(npm --version)"

# ---- Backend ----
echo ""
echo "[1/3] Installation des dépendances backend…"
cd "$MINIRH_DIR/backend"

if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "       Fichier .env créé"
fi

# Tentative d'installation (--break-system-packages nécessaire sur Ubuntu 24+)
echo "       Installation des packages Python…"
$PIP_CMD install -q -r requirements.txt --break-system-packages --user 2>/dev/null || \
$PIP_CMD install -q -r requirements.txt 2>/dev/null || \
$PIP_CMD install -q -r requirements.txt --user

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