# CODE-AI 7: offline AI demos

Two hackathon projects in one repo. Each runs fully in the browser with MediaPipe: **no API key, no server, no internet** after the page loads.

| Folder | Project | Topic |
|---|---|---|
| [`drowsiness/`](drowsiness/) | **விழி Vizhi**: Driver Drowsiness Alert | 07 · Road safety |
| [`sports/`](sports/) | **திறன் Thiran**: Sports Talent Assessment | 01 · SIH25073 |

`index.html` at the root is a home page linking both. `shared/vendor/` holds the MediaPipe library used by both.

## Run locally
- **Windows:** double-click `start.bat` · **Mac/Linux:** `./start.sh`
- Open **http://localhost:8000** in Chrome or Edge (the camera needs `localhost` or `https`)

## Host free on GitHub Pages
Settings → Pages → *Deploy from a branch* → pick this branch, `/ (root)` → Save.
- Home: `https://<user>.github.io/hackathon/`
- Vizhi: `…/hackathon/drowsiness/`
- Thiran: `…/hackathon/sports/`

See each folder's README for features and a 5-minute demo script.
