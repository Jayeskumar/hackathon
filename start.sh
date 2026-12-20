#!/usr/bin/env sh
# Serves Vizhi on http://localhost:8000 (camera needs localhost or https)
cd "$(dirname "$0")"
echo "Open http://localhost:8000 in Chrome or Edge"
python3 -m http.server 8000 2>/dev/null || python -m http.server 8000
