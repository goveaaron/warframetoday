#!/bin/bash
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Please install Node.js first from https://nodejs.org then run this again."; read -r; exit 1; }
[ -d node_modules/sharp ] || npm install --no-audit --no-fund
(sleep 12; open http://localhost:4000) &
node core/serve.js
