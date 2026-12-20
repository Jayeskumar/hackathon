# விழி Vizhi: Driver Drowsiness Alert

**CODE-AI 7, Topic 07: Driver Drowsiness Alert (road safety)**

A camera app that wakes a sleepy or distracted driver before an accident happens.
**All AI runs on the device, in the browser.** No server, no API key, no internet needed at the venue.

## What it does

| Feature | How (AI) |
|---|---|
| **Eyes closed ≥ 2 s → loud siren + flashing "WAKE UP!" + voice** | MediaPipe Face Landmarker (478 points) → Eye Aspect Ratio (EAR) + blink blendshapes |
| **Per-driver calibration** (3 s at start) | Learns *this* driver's open-eye EAR; threshold = 72% of it, so it works with small eyes, glasses and different lighting |
| **Yawn detection** | Mouth aspect ratio + `jawOpen` blendshape, held for more than 1.2 s (talking doesn't count) |
| **Looking away / looking down** | Head pose from nose position relative to cheeks, forehead and chin |
| **Phone in hand → on-screen warning** | EfficientDet-Lite0 object detector (COCO "cell phone") |
| **Fatigue score 0–100** | PERCLOS (% of the last minute with eyes closed, a standard drowsiness research measure) + yawns + microsleeps + slow blinks + distractions |
| **Trip fatigue chart** with alarm markers | Live chart |
| **"Take a break" + nearest rest stops** | Pops up when fatigue reaches 60 or more (rest stop list is sample data) |
| **SMS to family (simulated)** | When fatigue reaches 75 or more, or after 2 microsleeps in 10 min. Includes a GPS map link |
| **Fleet dashboard** | Trip history and risk badges for bus and truck owners (saved on the device) |
| **Tamil + English** | Full UI in Tamil. Voice alerts use the device's built-in text-to-speech |
| **Works on a phone** | Responsive layout, front camera, keeps the screen awake, vibration |

## Run it (laptop)

The camera only works on `localhost` or `https`, so start a tiny local server:

- **Windows:** double-click `start.bat`
- **Mac/Linux:** `./start.sh`
- or: `python -m http.server 8000`, then open **http://localhost:8000/drowsiness/** in Chrome or Edge

Wait for **"AI ready ✓ (offline)"**, then click **Start drive** and look at the camera for 3 seconds to calibrate.

Keyboard shortcuts: `S` start · `C` recalibrate · `E` end trip · `Space` = "I'm awake"

### Backup if the camera fails
Click **Use video file** and pick your recorded backup video. The same AI runs on it live.

## 5-minute demo script

1. **(30 s) Problem:** "Drowsy driving causes a large share of highway accidents in India, especially among night bus and truck drivers. Vizhi is a ₹0 add-on: any phone becomes a co-pilot."
2. **(20 s) Start drive:** show calibration. "It learns *your* eyes, so it works for everyone."
3. **(60 s) Judge closes eyes for 3 s:** the siren goes off, the screen flashes red, the voice says "Wake up". Eyes open → the alarm stops and the log shows "Driver responded in X s".
4. **(30 s) Yawn twice / look down at your lap:** yawn counter, "Eyes on the road" warning.
5. **(30 s) Pick up a phone:** red box + "Put the phone down".
6. **(30 s) Close eyes again:** fatigue score climbs past 60 → "Take a break" with the nearest rest stops → SMS sent to family.
7. **(30 s) Switch to தமிழ், then the Fleet tab:** "Bus owners see which drivers are at risk."
8. **(30 s) Tech:** "Runs fully offline in the browser with MediaPipe. No cloud, no API cost, no driver video ever leaves the phone (privacy)."

## Tech

- `drowsiness/index.html`, `style.css`, `app.js`: plain HTML/JS, no build step
- `shared/vendor/`: MediaPipe Tasks Vision 1.5.0 (Apache-2.0), WASM runtime
- `drowsiness/models/face_landmarker.task`, `drowsiness/models/efficientdet_lite0.tflite`: Google MediaPipe models (Apache-2.0)

## Tips for the hall
- Test in the hall lighting during check-in. If it's dark, put a phone torch behind the laptop, facing the judge.
- If the alarm fires too easily or too late, click **Recalibrate** or change the seconds slider in **Trip & alert settings**.
- Tamil voice: Chrome on Android usually has a Tamil voice. On a laptop without one, the app speaks English and still shows Tamil text.
