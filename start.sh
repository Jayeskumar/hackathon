#!/usr/bin/env sh
# Starts the apps on http://localhost:8000
# With Node.js: full stack (Thiran API + SQLite database + scout dashboard)
# Without Node: static only (everything works, results stay on the device)
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  echo "Starting full-stack server (Node $(node --version)) → http://localhost:8000"
  exec node server/server.js
fi
echo "Node.js not found → static mode (install Node 18+ for the server features)"
echo "Open http://localhost:8000"
python3 -m http.server 8000 2>/dev/null || python -m http.server 8000
