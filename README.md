# Licence Rider

A Cooking-Mama-style mobile web game with 7 mini-games based on the Class 2B circuit test, ridden on an MT-03-style bike.
Plain HTML5 Canvas + JS. No build step and no dependencies.

| # | Course | Mechanic | Controls |
|---|--------|----------|----------|
| 1 | Slope Start | Rollback meter: find the friction point, move off without rolling back or stalling | Hold BRAKE + slide CLUTCH |
| 2 | Figure 8 | Tilt to steer, stay inside the lines, over-tilt = foot down. Dotted preview of both tyres | Gyro tilt |
| 3 | Crank Course | Bicycle physics, so the rear tyre cuts in. Dotted preview of both tyres | Gyro tilt |
| 4 | Plank | Unstable balance with random dizzy spells, so a phone lying flat on a table falls | Gyro tilt |
| 5 | Pylon Slalom | Draw one line through the cones, then the bike rides it | Finger draw |
| 6 | Emergency Brake | Stop between the yellow and red lines; full brakes stop short | FRONT + REAR buttons |
| 7 | Bumpy Road | Bumps throw the rider's weight; lean against the lurch to keep grip | Gyro tilt |

That is the order for Classes 2A and 2. Class 2B runs six courses in its own order: Figure 8, Crank Course, Slope Start, Plank, Pylon Slalom, Emergency Brake (no Bumpy Road).

### Licence classes

| Class | Difficulty | Bike | Unlock |
|---|---|---|---|
| 2B | Easy | GSX-S150 | Available from the start |
| 2A | Medium | MT-03 | Pass the Class 2B test, or ★★★ on all 6 courses in Class 2B |
| 2 | Hard | MT-07 | Pass the Class 2A test, or ★★★ on all 7 courses in Class 2A |

Each class changes the course settings, such as slope angle, lane width, dizzy-spell strength, brake-test speed and spill limit. All values are in `js/levels.js`. Best stars per class, the selected class and the last licence result are saved in `localStorage` under keys starting with `lr_`.

At the end of the full test you get a **Licence Test Result**: you pass with 18 demerit points or fewer and no immediate fails. These are game rules, not the official scoring.

## Run

```bash
cd game
python3 -m http.server 8000
# open http://localhost:8000 (desktop: arrow keys / drag to tilt, Space = brake)
```

**Phone gyro needs HTTPS.** Browsers only give the gyroscope to pages served securely. Options:
- `npx localtunnel --port 8000` or `cloudflared tunnel --url http://localhost:8000`, then open the https URL on your phone
- Or deploy the `game/` folder to any static host (GitHub Pages, Netlify, Vercel)

On iPhone, tap **Start** and allow "Motion & Orientation" access when asked.

## Code map

- `js/core.js`: namespace, utils, canvas + main loop
- `js/levels.js`: licence classes, per-class settings, progress and unlocks
- `js/input.js`: gyro tilt (zeroed when you press Ready), multi-touch, keyboard and drag fallback
- `js/ui.js`: outlined text, buttons, popups and banners
- `js/bike.js`: bike drawings (side, top and rear views)
- `js/audio.js`: WebAudio blips and engine drone
- `js/games/*.js`: one file per course. Each exports `create()` → `{update(dt, active), draw(ctx), finished, result}`
- `js/app.js`: screens (title, menu, intro, result, licence) and the play-scene wrapper
- `tools/sim.js`: headless balance tests that drive the real game code with scripted players (`node tools/sim.js [2B|2A|2]`)

## Disclaimer

The circuit map is modelled on the ComfortDelGro Driving Centre circuit. This app is not affiliated with or endorsed by ComfortDelGro Driving Centre.
