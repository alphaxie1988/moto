# Licence Rider: project guide

A Cooking-Mama-style mobile web game based on the motorcycle circuit test, with 8 mini-games (Bike Handling is Class 2 only).
It is plain HTML5 Canvas and vanilla JS: no build step, no npm dependencies, no modules. Scripts load in order from `index.html` and share the global `LR` namespace.

Live at https://alphaxie1988.github.io/moto/, served by GitHub Pages from `main` (repo `alphaxie1988/moto`, this folder is the repo root). Pushing to `main` deploys within about a minute.

## Run and test

```bash
python3 -m http.server 8765          # http://localhost:8765. Desktop: ←/→ or drag = tilt, Space = brake, ↑/↓ = clutch
node tools/sim.js [2B|2A|2]          # headless balance check that drives the real game code with scripted players
```

- **Run the sim after changing any physics or `js/levels.js` value.** Target per class: doing nothing (e.g. phone flat) gets 0–1 stars, a decent player gets 2–3, and each class is harder than the one before.
- **Circuit Map preview:** open `?mapview` (or `?mapview=2B|2A|2` for a class) to land in Self Practice on the whole-map overview. Tap a course marker or a road to jump there.
- **Visual check:** Playwright at 390×800. Jump straight into a course with
  `LR.app.mode='practice'; LR.app.queue=['plank']; LR.app.idx=0; LR.app.play('plank')`.
  Emoji render as boxes in headless Chromium; that's expected.
- **The gyro only works over HTTPS** (the live site, or a tunnel). iOS asks for permission on the Start tap (`LR.input.requestPermission`).

## Layout

| File | Role |
|---|---|
| `js/core.js` | `LR` namespace, `LR.util`, `LR.store` (localStorage, `lr_` prefix), canvas, main loop, `LR.baseOrder` (default course order) |
| `js/levels.js` | Licence classes 2B/2A/2 (bike, colour, per-course settings, optional `order`), `LR.P(gameId)`, `LR.order`/`LR.orderFor(lv)` (course list of the current/given class), `LR.num(id)` (course number shown), `LR.progress` (best stars and unlocks), `LR.setLevel` |
| `js/input.js` | `LR.input.tilt` (degrees, zeroed at GO, scaled by the player's calibrated `LR.settings.tiltGain`), pointers, keys, drag-to-tilt fallback when there's no gyro |
| `js/audio.js` | WebAudio: blips, `dizzy(dir, strength)`, and a synthesized engine (`engineStart/Set/Stop`, `crackle`). Firing order and tone per bike are in `ENGINES` |
| `js/ui.js` | `LR.ui` canvas helpers (`topBar` draws the class chip), `LR.fx` popups/banner/particles |
| `js/bike.js` | `LR.bike.side/top/rear` in metres × px-per-m. `setModel('GSX-S150'|'MT-03'|'MT-07')`, `withModel` |
| `js/games/*.js` | One course per file (see the contract below) |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA: install to home screen and offline play. The service worker reads `index.html` and caches every local file it references, so there's no file list to maintain. The page is network-first; versioned files are cache-first. Icons were rendered from `LR.bike.side` on the title-screen yellow. |
| `js/circuit-map.js` | `LR.circuitMap`: the Circuit Map geometry, hand-built from clean SVG-path shapes (islands, carved roads, buildings, slope ramps) plus road markings copied from the plan: thin dashed lane lines, the bold dashed outer-lane line, thin solid lines, stop lines, about 40 floor arrows (`[x, y, heading, type]`, type S/L/R/SL/SR/LR/SLR, drawn by `floorArrow`; all one size, `ARROW` in `js/circuit.js`, the largest that fits the 2 m zig-zag gaps, so every marking stays on the road), speed humps, zebras, hatching and bays. Follows the owner's high-res plan of the circuit; units are that image's pixels at `M` = 0.1 m (about 126 × 90 m; the owner found the earlier 224 m map too big). Shapes are SVG paths or `{ p, r }` rounded polygons |
| `js/circuit.js` | Circuit Map scene (`LR.circuit`): drivable mask painted from the same shapes that are drawn, course markers (`STATION_PX`, snapped onto the road), herringbone slope ramps, PUSH (walk the bike back), whole-map overview, yellow box and traffic light cycle, free ride / map test state that survives trips into the courses |
| `js/app.js` | DOM screens (title → class picker → menu → intro → play → result → licence), coach SVG, `PlayScene` |

## Game contract

`LR.games[id] = { id, num, title, icon, controls: 'tilt'|'touch', tip, demo: 'tilt'|'clutch'|'draw'|'brake', keys, create }`

- **`create()` reads class settings first.** It sets module-level `let` values from `LR.P(id)`, then returns the instance. Only one game instance exists at a time.
- **Instance methods:** `update(dt, active)`, `draw(ctx)`, and optionally `layout()`, `pointer(type, p)`, `start()`, `stop()`.
- **Finishing:** set `finished = true` and `result = { stars 0–3, demerits, fail, reason, stats: [[label, value], …] }`, and show `LR.fx.show(...)`.
- **Licence result rule** (game rules, not official): pass with ≤ 18 demerits and no `fail`.

## Product decisions (from the owner; keep these)

- **Course mechanics:**
  - Bike Handling (**Class 2 only, before the Slope**; owner's request), engine off, 4 steps. (1) Lay the bike down and (2) lift it up, in rear view: hold the grip and drag. Gravity grows with lean and strength is capped (`grip`). Slamming it down (impact over `safe` rad/s) or letting go is an immediate fail, and so is pulling it over the other side. (3) Push it round a **full 8 shaped like an infinity sign** (owner's request): two round lobes joined by an X in the middle. Start in the START box on the far left **facing south**, go round the left lobe anticlockwise, cross the X, go round the right lobe clockwise, cross back, and stop in the same START box. Progress only counts in order, so the X can't skip a lobe. Drag ahead of the bike, and a finger behind rolls it back. A wheel off the lane = +2. (4) Main stand: tap with the needle in the green; a miss = +2, 3 misses = fail.
  - Slope: rollback meter, hold BRAKE and slide CLUTCH. The slope pulls the bike back from GO: **without the brake it rolls back** (owner's request), so players must hold BRAKE before GO.
  - Figure 8: tilt to steer, with the same front/rear tyre trails, dotted previews and contact markers as Crank (owner's request). Layout copies the owner's aerial photo of the real course: two side-by-side ring lanes touching in the middle. Start in the pink box on the top road **facing screen-left**, turn left down the entry lane, turn right onto the left ring and go ¾ anticlockwise. Cross onto the right ring, go ¾ clockwise, exit down, then turn left (east) to the finish. **Time limit 11 s** on the test clock. A tyre on the white edge line is a line touch (4 = fail); a tyre past the line **on the grass is an immediate fail** (owner's request).
  - Crank: rear-tyre tracking with dotted previews. Layout copies the owner's photo: bottom road heading east, then left, right, left, left onto the top road, finishing heading west. Straights are half the first version's length (owner's request). **Time limit 6 s** on the test clock.
  - Plank: gyro balance with random **dizzy spells** (owner asked for these instead of wind gusts): the bike sways one way and back, the view rolls and doubles, stars circle the helmet. A phone lying flat on a table must still fail
  - Slalom: **tilt to steer, like Figure 8** (owner's request; it used to be draw-a-line), with the same tyre trails, dotted previews and contact markers. The bike rolls up the lane at a steady per-class `speed` and must pass the cones on alternate sides. **Touching a cone or the grass, or skipping a cone, is an immediate fail** (owner's request): the ride stops there and a red ring marks it. The checks use the bike's body (tyre to tyre) and width (`BIKE_HALF`). Otherwise stars come from too-sharp turns (tilting 30° or more for a moment) and smoothness.
  - E-brake: stop past the yellow line and before the red line
  - Bumpy: 7 bumps, stay balanced. No ground shadow under the bike (it rotated with the bike when it fell). The owner asked for something more realistic than the old coffee cup. Bumps throw the rider's weight forward or back, and tilting the phone leans the rider against the lurch. Being outside the safe zone drains GRIP; at 0 the rider falls off (immediate fail).
- **Test clock:** the games run in slow motion, so the on-screen clock is scaled (`k` in figure8/crank) until a clean line reads under the real limit. `slack` in `js/levels.js` sets how tight that is per class.
- **Course order per class:** 2B runs Figure 8, Crank, Slope, Plank, Pylon Slalom, E-brake, with **no Bumpy Road** (owner's request). 2A runs the default seven: Slope, Figure 8, Crank, Plank, Slalom, E-brake, Bumpy. Class 2 runs **Bike Handling first**, then the default seven. Course numbers and star totals follow the class's list, so never hard-code them.
- **Circuit Map** (owner's request, after their two reference maps of the real circuit): **open from the start, with no unlock** (owner's request). The main menu runs, top to bottom: class chip and Change class, the **practice course list**, **Self Practice** (riding the circuit freely; first called Free Ride, code mode still `free`), then **TP Test (Full Circuit)** (the licence test) (owner's order); there is no separate Circuit Map screen. The layout **follows the owner's high-resolution plan** (their third reference image; its coloured routes and symbols are left out by the owner's choice), drawn as clean, mostly straight geometry with real road markings (owner's request: no traced blobs); Plank and Pylon Slalom sit in the outer lane of the left road (Slalom above Plank) and E-brake then Bumpy in the outer lane of the top road, as in the owner's first map (E-brake later moved 30 m west, near where the top-left curve begins; owner's request). The other markers are where the owner placed them: Bike Handling in the open space below Figure 8, Slope on the right-hand (motorcycle) ramps (the left pair is for cars), Figure 8 at its entrance on the road above the rings, and Crank at its entrance at the bottom-left of its block. The Figure 8 block has an entry lane from the road above into the left ring, as in the game; below the rings it is grass, with an exit lane down from the right ring (owner's request). Round the top-left curve above Pylon Slalom and the bottom-left corner, the outer lane runs out to a thin verge just inside the wall (owner's red-line sketch); along the left road it keeps its width. **Cones close off the area east and south of the building** (owner's request; `cones` and `closed` in `js/circuit-map.js`): riding into them is a hard stop with no demerits (push back out), the closed area isn't drivable, and the whole map won't jump there. A top-down map with an outer loop, a middle cross with a **yellow-box junction and traffic light**, and a marker on the road for each of the current class's courses. Tilt to steer (like Figure 8), with a GAS slider and BRAKE button (like the Slope), and a **PUSH** button to walk the bike backwards (owner's request). Self Practice has a 🗺 Whole map button: tap a marker or road there to jump to it. Two modes: **Self Practice** (riding onto any marker starts that course (owner's request); after a whole-map jump onto a marker you sit on it with ▶ until you ride off). **Each course has an exit** (`EXIT_PX` in `js/circuit.js`; owner's placements): finishing a course, in either mode, puts the rider there. Bike Handling ends at its own marker facing west, Slope at the bottom of the ramp heading south, Figure 8 out of its exit lane facing east, Crank on the road above its block heading west, Plank and Pylon Slalom 10 m and 20 m north, E-brake 50 m east and Bumpy 10 m east, both heading east. Backing out of an intro or quitting a course leaves the rider on the marker and **TP Test (Full Circuit)** (in code, mode `'test'`/`maptest`; the class's course order from START; arriving at the next marker starts it; back at START shows the Licence Test Result with an extra "Circuit riding" row). **The traffic light is for show: running a red light is ignored in every mode** (owner's request; the yellow box is road, not out of bounds). **Grass = +2 and back onto the road.**
- **Settings** (owner's request): a gear button on the Pick your licence screen opens Settings, which holds Sound, Buzz, Tilt control and Reset progress; the main menu has none of these. **Tilt control** shows only when a gyro is present: a live gauge plus a 3-step calibration (hold steady, lean left, lean right) that stores the player's comfy lean as `tiltGain`, so that lean counts as 30° in every course. Zeroing still happens at GO.
- **Reset progress:** the Settings button opens a "Licence Revoked!" screen (too many demerit points, back to riding school; owner's request) with Start over / Keep my licence. Start over clears stars, passed tests, unlocks and last results (`LR.progress.reset`). It keeps sound/buzz settings and the licence name.
- **Title screen:** the title sits at the top (`justify-content: flex-start`) and the bike canvas is 215 px tall, so the rider's helmet isn't clipped (owner's request).
- **The only licence test is TP Test (Full Circuit)** (owner's request): the old mini-games-only test (TP Test (Minigame only), before that "Full Licence Test") was removed. In-game top bar: "TP Test"; code mode `maptest`, circuit state mode `'test'`.
- **Classes:** Easy 2B = GSX-S150, Medium 2A = MT-03, Hard 2 = MT-07. The next class unlocks by **passing the previous class's TP Test (Full Circuit)** (`passed_<class>` in storage; passes from the old mini-games-only test still count) **or** by getting ★★★ on every course of that class. The class chip must stay visible during play.
- **Intros:** Cooking-Mama-short, meaning one tip line plus an animated gesture demo. No instruction lists.
- **Look:** Cooking Mama style, mixed camera views, stars per course, Licence Test Result card at the end.
- **Bike sizes:** each model follows approximate real proportions (`MODELS` in `js/bike.js`: length/wheelbase `kx`, height `ky`, tank/engine `bulk`, rear tyre width `tyre`). Tank and engine bulk is a little exaggerated so the difference reads on a phone. The rider is never resized.
- **Branding:** bikes are generic drawings with no logos. Model names appear only as text.
- **Analytics:** the Google Analytics tag `G-KTJTR3X63V` sits right after `<head>` in `index.html`. Keep it.

## Conventions

- **Layout:** portrait phone first. Lay out from `LR.W`/`LR.H` (CSS px) and offset from the top with `LR.safeTop`.
- **Cache-busting:** bump the `?v=` version on every script and stylesheet in `index.html` with each release. Otherwise GitHub Pages' 10-minute cache can mix old and new files on players' phones. The service worker also relies on it: an unchanged `?v=` URL is served from its cache forever. Unversioned files (icons, manifest) are cached once, so bump `CACHE` in `sw.js` if you change them.
- **Commits:** author is `alphaxie1988` with the GitHub noreply email.
- **Outside this folder:** `../index.json` and `../.env` are unrelated files. Never touch, read or commit them.
