@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  echo Starting full-stack server on http://localhost:8000
  start "" http://localhost:8000
  node server\server.js
  goto :eof
)
echo Node.js not found - static mode. Install Node 18+ for server features.
start "" http://localhost:8000
python -m http.server 8000 || py -m http.server 8000
