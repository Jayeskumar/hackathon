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
| **Leaderboard** | By athlete, college or district, with a filter for each of the 38 Tamil Nadu districts (saved on the device) |
| **Tamil + English**, works on phones | Full Tamil UI; spoken counts use the device's built-in text-to-speech |

Ratings use **indicative** norms for 30-second tests (ages ~14–25), in `logic.js` → `NORMS`.

## Run it
From the repo root: `start.bat` (Windows) or `./start.sh`, then open **http://localhost:8000/sports/**

Keyboard: `1` squats · `2` sit-ups · `3` jump · `T` start test · `C` talent card

## 5-minute demo script
1. **(30 s) Problem:** "Rural kids with talent are never tested; there are no coaches or equipment. Thiran turns any phone into a talent scout."
2. **(90 s) Judge does squats:** the count goes up live. Ask them to do a **half squat**: red "Half squat, not counted". Lean forward: "Keep your chest up".
3. **(60 s) Start the 30 s test** with a team member. Show the timer and the final count.
4. **(45 s) Vertical jump:** stand still → "Ready" → jump → height in cm. Then rise onto tiptoes: "Feet did not leave the ground".
5. **(30 s) Talent card** → suggested sport → **Save** → Leaderboard → filter by district → switch to Colleges.
6. **(30 s) Tech:** "33-point 3D pose model running on the phone. No cloud, no cost, works in a village with no internet."

## Tips for the hall
- The camera needs to see the **whole body**: put the laptop on a chair 2–3 m away, or use a phone on a stand.
- Turn the camera **sideways to the athlete** for sit-ups.
- Enter the real **height** before the jump test, because the cm value depends on it.

## Files
- `logic.js`: pure rep counter, jump meter, scoring and sport suggestion (unit-testable)
- `app.js`: camera, pose model, UI · `models/pose_landmarker_lite.task`: MediaPipe model (Apache-2.0)
