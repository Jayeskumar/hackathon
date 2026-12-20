# திறன் Thiran: Sports Talent Assessment

**CODE-AI 7, Topic 01 (SIH25073, Ministry of Youth Affairs and Sports)**

An AI app that measures an athlete's fitness from the phone camera, so talent in villages and small towns can be found without a coach on the ground.
**All AI runs on the device** (MediaPipe Pose). No server, no API key, no internet needed.

## What it does

| Feature | How (AI) |
|---|---|
| **Live squat counter that rejects half squats** | Pose Landmarker (33 body points, 3D) → knee angle. A rep counts only if the knee bends to 100° or less; a shallower dip is **rejected** with a buzz |
| **Form check** | Torso lean from vertical: more than 50° shows "Keep your chest up" and lowers the form % |
| **Sit-ups (side view)** | Shoulder–hip–knee angle; half sit-ups are rejected |
| **Vertical jump in cm** | Hip rise above the standing baseline, converted to cm using the athlete's height. **Fake jumps** (feet never leave the ground) are rejected |
| **30-second timed tests** | 3-2-1 countdown, timer, spoken rep count |
| **Talent card** | Game-style player card: overall rating, LEG / CORE / JUMP stats, gold/silver/bronze tier |
| **Suggested sport** | From relative strengths: jump → basketball/volleyball/high jump; legs → kabaddi/wrestling/weightlifting; core → gymnastics/swimming/hockey; all-round → athletics/football |
| **Leaderboard** | By athlete, college or district, with a filter for each of the 38 Tamil Nadu districts (live from the server, or saved on the device when offline) |
| **Tamil + English**, works on phones | Full Tamil UI; spoken counts use the device's built-in text-to-speech |

Ratings use **indicative** norms for 30-second tests (ages ~14–25), in `logic.js` → `NORMS`.

## Full stack architecture

```
 Phone / laptop browser                          Node.js server (server/server.js)
 ┌──────────────────────────────┐   REST/JSON    ┌───────────────────────────────┐
 │ Thiran test app  (index.html)│ ─────────────► │ /api/athletes   /api/results  │
 │  MediaPipe Pose (on-device)  │  offline queue │ /api/leaderboard              │
 │  rep counter, jump meter     │ ◄───────────── │ /api/auth/login (scrypt+HMAC) │
 ├──────────────────────────────┤                │ /api/scout/*   (token needed) │
 │ Scout dashboard (scout.html) │ ─────────────► │ anti-cheat + server scoring   │
 │ Public talent card (card.html)│               │        SQLite (sql.js WASM)   │
 └──────────────────────────────┘                └──────────────┬────────────────┘
   video never leaves the device                                │ data/thiran.db
```

- **Frontend:** the camera AI runs on the device. Only *scores* are uploaded, never video (privacy).
- **Offline-first:** with no network, results queue on the phone ("2 waiting to upload") and upload automatically when the connection returns. Each result has a unique id, so a re-sync never double-counts.
- **Backend:** Node.js with no npm dependencies. The database is **SQLite**, via sql.js (WASM) included in the repo, so no `npm install` is needed. Tables: `athletes`, `results`, `users`.
- **Server-side scoring and anti-cheat:** the server recalculates every rating itself (the browser's numbers aren't trusted), rejects impossible values, and **flags** suspicious ones (e.g. a 95 cm jump, or more rejected reps than valid ones) for a scout to approve.
- **Scout dashboard** (`/sports/scout.html`, login required): KPIs, average score by district, sport mix, filters (district, gender, age, search), ★ shortlist with notes, test history, flagged-result review, **CSV export**. Refreshes every 8 s.
- **Shareable talent card:** `/sports/card.html?id=…`, a public link for each athlete (scout notes stay private).
- **Security:** scrypt password hashes, HMAC-signed 12-hour tokens, login rate limit, path-traversal guard, server code and DB not served, CSV-injection-safe export.

### API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | – | Server status |
| POST | `/api/athletes` | – | Register or find an athlete `{name, age, gender, district, college, heightCm}` |
| GET | `/api/athletes/:id` | – | Public card data |
| POST | `/api/results` | – | Submit `{athleteId, test, value, rejected, formPct, clientId}` |
| GET | `/api/leaderboard?group=athlete\|college\|district&district=` | – | Rankings |
| POST | `/api/auth/login` | – | `{username, password}` → token |
| GET | `/api/scout/stats` | scout | KPIs, district averages, flagged, recent |
| GET | `/api/scout/athletes?district=&gender=&minAge=&maxAge=&q=&shortlisted=1` | scout | Search |
| GET | `/api/scout/athletes/:id` | scout | Detail and history |
| POST | `/api/scout/athletes/:id/shortlist` | scout | `{shortlisted, note}` |
| POST | `/api/scout/results/:id/verify` | scout | Approve a flagged result |
| GET | `/api/scout/export.csv` | scout | CSV download |

`npm test` runs 25 API checks against a temporary database.

## Run it
From the repo root: `start.bat` (Windows) or `./start.sh`. With **Node.js 18+** installed it starts the full stack; without it, a static server (everything still works, but results stay on the device).

- Test app: **http://localhost:8000/sports/**
- Scout dashboard: **http://localhost:8000/sports/scout.html** · default login **scout / thiran@2026** (set `SCOUT_PASSWORD` to change it before the first run)
- Data is stored in `data/thiran.db` (git-ignored). Delete it to start fresh; 12 sample athletes are seeded.
- **Phones on the same Wi-Fi** can open `http://<laptop-ip>:8000/sports/scout.html` for the dashboard. The camera test on a phone needs https, so use the hosted copy for that.

### Free hosting
- **Frontend only:** GitHub Pages (already live), in offline/device mode.
- **Full stack:** Render.com free plan → *New → Blueprint* → pick this repo (uses `render.yaml`). It sleeps after 15 min idle and the free disk resets on restart (sample data is re-seeded).
- To point the GitHub Pages frontend at a hosted backend, open it once with `?api=https://your-app.onrender.com`.

Keyboard: `1` squats · `2` sit-ups · `3` jump · `T` start test · `C` talent card

## 5-minute demo script
1. **(30 s) Problem:** "Rural kids with talent are never tested; there are no coaches or equipment. Thiran turns any phone into a talent scout."
2. **(90 s) Judge does squats:** the count goes up live. Ask them to do a **half squat**: red "Half squat, not counted". Lean forward: "Keep your chest up".
3. **(60 s) Start the 30 s test** with a team member. Show the timer and the final count.
4. **(45 s) Vertical jump:** stand still → "Ready" → jump → height in cm. Then rise onto tiptoes: "Feet did not leave the ground".
5. **(30 s) Talent card** → suggested sport → **Copy share link** → Leaderboard (now "Live from server") → filter by district.
6. **(30 s) Scout dashboard on a second screen or phone:** the new athlete appears within 8 s → ★ shortlist → add a note → export CSV. Show a flagged (too-good-to-be-true) result.
7. **(30 s) Tech:** "33-point 3D pose model on the phone; Node + SQLite backend recalculates scores so nobody can fake them; results queue offline in villages and sync later. Video never leaves the phone."

## Tips for the hall
- The camera needs to see the **whole body**: put the laptop on a chair 2–3 m away, or use a phone on a stand.
- Turn the camera **sideways to the athlete** for sit-ups.
- Enter the real **height** before the jump test, because the cm value depends on it.

## Files
- `logic.js`: pure rep counter, jump meter, scoring and sport suggestion, **shared by browser and server**
- `app.js`: camera, pose model, UI · `api.js`: API client and offline queue · `card.js`: talent card renderer
- `scout.html` / `scout.js`: scout dashboard · `card.html`: public talent card
- `../server/server.js`: API + static server · `../server/test.js`: API tests · `models/pose_landmarker_lite.task`: MediaPipe model (Apache-2.0)
