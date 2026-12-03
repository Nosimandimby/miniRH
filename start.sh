#!/usr/bin/env bash
set -e

MINIRH_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "═══════════════════════════════════"
echo "        MiniRH - Lancement"
echo "═══════════════════════════════════"

# ---- Vérifications ----
echo ""
echo "→ Vérification des prérequis…"

if ! command -v python3 &>/dev/null; then
    echo "❌ Python3 introuvable. Installe Python 3.11+ : https://python.org"
    exit 1
fi
echo "  ✓ Python3 $(python3 --version | cut -d' ' -f2)"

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

# Détection pip
PIP="python3 -m pip"
if ! python3 -m pip --version &>/dev/null; then
    PIP="pip3"
    if ! command -v pip3 &>/dev/null; then
        PIP="pip"
        if ! command -v pip &>/dev/null; then
            echo "       Installation de pip…"
            if command -v curl &>/dev/null; then
                curl -sS https://bootstrap.pypa.io/get-pip.py | python3
            elif command -v wget &>/dev/null; then
                wget -qO- https://bootstrap.pypa.io/get-pip.py | python3
            else
                echo "❌ curl/wget introuvable. Installe pip manuellement :"
                echo "   curl -sS https://bootstrap.pypa.io/get-pip.py | python3"
                exit 1
            fi
            PIP="python3 -m pip"
        fi
    fi
fi

echo "       Installation des packages Python…"
# Tentatives d'installation (plusieurs méthodes pour compatibilité)
$PIP install -q -r requirements.txt --break-system-packages 2>/dev/null || \
$PIP install -q -r requirements.txt 2>/dev/null || \
$PIP install -q -r requirements.txt --user 2>/dev/null || {
    echo "❌ Échec de l'installation des dépendances Python."
    echo "   Essaie manuellement : cd backend && pip install -r requirements.txt"
    exit 1
}

echo "[2/3] Initialisation de la base de données…"
python3 seed.py

# ---- Nettoyage anciens processus ----
pkill -f "uvicorn app.main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 1

# ---- Démarrage ----
echo "[3/3] Démarrage des serveurs…"
echo ""

cd "$MINIRH_DIR/backend"
python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

cd "$MINIRH_DIR/frontend"
npx vite --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!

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