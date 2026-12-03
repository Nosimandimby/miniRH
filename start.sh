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

# ─── Environnement virtuel ───
VENV_DIR="$MINIRH_DIR/backend/venv"
VENV_PYTHON="$VENV_DIR/bin/python3"
if [ ! -f "$VENV_PYTHON" ]; then
    VENV_PYTHON="$VENV_DIR/bin/python"
fi

if [ -d "$VENV_DIR" ]; then
    echo "       Environnement virtuel existant"
else
    echo "       Création de l'environnement virtuel…"
    # --without-pip fonctionne même quand ensurepip n'est pas disponible
    python3 -m venv "$VENV_DIR" --without-pip 2>/dev/null || \
    python3 -m venv "$VENV_DIR" 2>/dev/null || {
        echo "⚠️  Échec de la création du venv. Installation directe…"
    }
fi

# ─── Pip dans le venv ───
VENV_PIP="$VENV_DIR/bin/pip3"
[ -f "$VENV_PIP" ] || VENV_PIP="$VENV_DIR/bin/pip"

if [ -d "$VENV_DIR" ] && [ ! -f "$VENV_PIP" ] && [ -f "$VENV_PYTHON" ]; then
    echo "       Installation de pip dans le venv…"
    # get-pip.py fonctionne dans un venv (pas de PEP 668 à l'intérieur)
    if command -v curl &>/dev/null; then
        curl -sS https://bootstrap.pypa.io/get-pip.py | "$VENV_PYTHON" 2>/dev/null || true
    elif command -v wget &>/dev/null; then
        wget -qO- https://bootstrap.pypa.io/get-pip.py | "$VENV_PYTHON" 2>/dev/null || true
    fi
    # Re-trouver pip
    [ -f "$VENV_DIR/bin/pip3" ] && VENV_PIP="$VENV_DIR/bin/pip3"
    [ -f "$VENV_DIR/bin/pip" ] && VENV_PIP="$VENV_DIR/bin/pip"
fi

# ─── Installation des dépendances ───
if [ -f "$VENV_PIP" ]; then
    echo "       Installation des packages (venv)…"
    "$VENV_PIP" install -q -r requirements.txt
    PYTHON_CMD="$VENV_PYTHON"
    UVICORN_CMD="$VENV_PYTHON -m uvicorn"
else
    echo "       Installation des packages (système)…"
    PYTHON_CMD="python3"
    UVICORN_CMD="python3 -m uvicorn"
    # Essayer toutes les méthodes pour l'installation système
    pip3 install -q -r requirements.txt --break-system-packages 2>/dev/null || \
    python3 -m pip install -q -r requirements.txt --break-system-packages 2>/dev/null || \
    pip install -q -r requirements.txt --break-system-packages 2>/dev/null || \
    pip3 install -q -r requirements.txt --user 2>/dev/null || \
    python3 -m pip install -q -r requirements.txt --user 2>/dev/null || {
        echo "❌ Échec de l'installation des dépendances."
        echo "   Essaie manuellement : cd backend && pip install -r requirements.txt"
        exit 1
    }
fi

echo "[2/3] Initialisation de la base de données…"
"$PYTHON_CMD" seed.py

echo "[3/3] Démarrage des serveurs…"
echo ""

# Nettoyer les anciens processus
pkill -f "uvicorn" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 1

# Détection d'un port libre (à partir de 8000)
find_free_port() {
    local port=8000
    while true; do
        if command -v ss &>/dev/null; then
            ss -tlnp 2>/dev/null | grep -q ":$port " || break
        elif command -v lsof &>/dev/null; then
            lsof -i:"$port" &>/dev/null || break
        else
            # Test simple via Python (fonctionne partout)
            python3 -c "import socket; s=socket.socket(); s.bind(('', $port)); s.close()" 2>/dev/null && break
        fi
        port=$((port + 1))
        if [ "$port" -gt 8020 ]; then
            port=8000
            break
        fi
    done
    echo "$port"
}

BACKEND_PORT=$(find_free_port)
export BACKEND_PORT
echo "       Port backend : $BACKEND_PORT"

cd "$MINIRH_DIR/backend"
$UVICORN_CMD app.main:app --reload --host 0.0.0.0 --port "$BACKEND_PORT" &
BACKEND_PID=$!

cd "$MINIRH_DIR/frontend"
echo "       Installation des dépendances frontend…"
npm install --silent 2>/dev/null
npx --yes vite --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!

echo "═══════════════════════════════════"
echo "  Backend  → http://localhost:$BACKEND_PORT"
echo "  Frontend → http://localhost:5173"
echo "═══════════════════════════════════"
echo ""
echo "Identifiants : admin / admin123"
echo ""
echo "Appuyez sur Ctrl+C pour tout arrêter."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait