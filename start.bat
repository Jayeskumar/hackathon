@echo off
cd /d "%~dp0"
echo Open http://localhost:8000 in Chrome or Edge
start "" http://localhost:8000
python -m http.server 8000 || py -m http.server 8000
