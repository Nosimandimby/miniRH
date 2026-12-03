#!/usr/bin/env bash
# Wrapper pour lancer le frontend MiniRH (utilisé par systemd)
export BACKEND_PORT=8000
DIR="$(dirname "$0")"

# Charger nvm si présent (gère les chemins node/npm/npx)
if [ -f "$HOME/.nvm/nvm.sh" ]; then
    source "$HOME/.nvm/nvm.sh"
fi

cd "$DIR/frontend"
npx vite --host 0.0.0.0 --port 5173