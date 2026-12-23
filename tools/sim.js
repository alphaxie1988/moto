// Headless balance check: loads the real game files and drives them with scripted players.
// Usage: node tools/sim.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
function env() {
  const noop = () => {};
  const ctx = { console, Math, Date, setTimeout, localStorage: { getItem: () => null, setItem: noop },
    navigator: {}, addEventListener: noop, document: { getElementById: () => null } };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['core', 'levels', 'input', 'audio', 'ui'].map((n) => `js/${n}.js`).concat(fs.readdirSync(root + '/js/games').map((g) => 'js/games/' + g)))
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  ctx.LR.W = 390; ctx.LR.H = 800; ctx.LR.level = CUR_LV;
  if (process.env.RAIN === '1') ctx.LR.weather.rain = true;   // RAIN=1 node tools/sim.js: check the balance on a wet day
  return ctx.LR;
}
function run(id, ctrl, maxT = 60) {
  const LR = env(); const g = LR.games[id].create(); if (g.layout) g.layout(); if (g.start) g.start();
  const dt = 1 / 60; let t = 0; const hist = [];
  while (!g.finished && t < maxT) { ctrl(g, LR, t, hist); g.update(dt, true); LR.time += dt; t += dt; }
  return g.result || { stars: -1, stats: [['unfinished', '']] };
}
let CUR_LV = '2A';
const delayed = (n) => { const q = []; return (v) => { q.push(v); return q.length > n ? q.shift() : 0; }; };
function trials(name, id, mk, n = 100) {
  if (!env().order.includes(id)) return;   // course not in this class (e.g. no Bumpy Road in 2B)
  let ok = 0, st = [0, 0, 0, 0], ex = null;
  for (let i = 0; i < n; i++) { const r = run(id, mk()); if (!r.fail) ok++; st[Math.max(0, r.stars)]++; ex = r; }
  console.log(`${CUR_LV.padEnd(3)} ${id.padEnd(8)} ${name.padEnd(28)} pass ${String(ok).padStart(3)}/${n}  stars[0..3]=${st.join(',')}  e.g. ${ex.stats.map((s) => s.join(':')).join(' | ')}${ex.reason ? ' | ' + ex.reason : ''}`);
}
const deg = (r) => (r * 180) / Math.PI;

for (const LV of (process.argv[2] ? [process.argv[2]] : ['2B', '2A', '2'])) {
CUR_LV = LV;
// PLANK
trials('phone flat on table', 'plank', () => (g, LR) => { LR.input.tilt = 0; });
for (const [kp, kd, lag] of [[2.0, 0.5, 12], [1.6, 0.4, 15], [1.2, 0.3, 18]]) {
  trials(`PD kp${kp} kd${kd} lag${lag}f`, 'plank', () => { const d = delayed(lag); return (g, LR) => {
    LR.input.tilt = Math.max(-40, Math.min(40, d(-(kp * deg(g.phi) + kd * deg(g.om) + 40 * g.x)))); }; });
}
// BUMPY
trials('phone flat', 'bumpy', () => (g, LR) => { LR.input.tilt = 0; });
trials('lean vs pitch, lag 15f', 'bumpy', () => { const d = delayed(15); return (g, LR) => { LR.input.tilt = d(deg(g.pitch)); }; });
trials('lean vs pitch, lag 8f', 'bumpy', () => { const d = delayed(8); return (g, LR) => { LR.input.tilt = d(deg(g.pitch)); }; });
trials('counter sway, lag 15f', 'bumpy', () => { const d = delayed(15); return (g, LR) => { LR.input.tilt = d(deg(g.pitch - g.psi)); }; });
trials('counter sway half, lag 20f', 'bumpy', () => { const d = delayed(20); return (g, LR) => { LR.input.tilt = d(0.6 * deg(g.pitch - g.psi)); }; });
// E-BRAKE
for (const [name, f, r, react, relAt] of [['both full, 0.3s', 1, 1, 0.3, 99], ['front only, 0.3s', 1, 0, 0.3, 99], ['rear only', 0, 1, 0.3, 99],
  ['both, ease at 9 m/s', 1, 1, 0.3, 9], ['both, ease at 7 m/s', 1, 1, 0.3, 7], ['both, ease at 5 m/s', 1, 1, 0.35, 5]]) {
  trials(name, 'ebrake', () => { let sig = null, eased = false; return (g, LR, t) => {
    LR.input.keys.clear();
    if (g.signalT != null && sig == null) sig = t;
    if (sig != null && t - sig > react) {
      if (relAt < 99 && g.v < relAt && !eased) { eased = true; }
      if (!eased || (eased && Math.floor(t * 4) % 2 === 0)) { if (f) LR.input.keys.add('ArrowRight'); if (r) LR.input.keys.add('ArrowLeft'); }
      else if (eased) { if (r) LR.input.keys.add('ArrowLeft'); }
    } }; }, 30);
}
// SLOPE: brake, ease clutch to c1 at rate, release brake, continue ramp
for (const [name, rate, c1] of [['slow ramp, release @0.50', 0.25, 0.5], ['slow ramp, release @0.55', 0.25, 0.55], ['release @0.45', 0.25, 0.45], ['release @0.42', 0.25, 0.42], ['release too early @0.35', 0.25, 0.35], ['dump clutch', 5, 0.5]]) {
  trials(name, 'slope', () => { let released = false; return (g, LR, t) => {
    LR.input.keys.clear();
    if (!released) LR.input.keys.add(' ');
    if (t > 0.3) g.c = Math.min(1, g.c + rate / 60 * (released ? 0.8 : 1));
    if (g.c >= c1 && t > 0.5) released = true; }; }, 5);
}
// SLOPE: never touch the brake (must roll back and fail), or find the brake late
trials('no brake, no clutch', 'slope', () => (g, LR) => { LR.input.keys.clear(); }, 3);
trials('brake 0.3 s late, then @0.50', 'slope', () => { let released = false; return (g, LR, t) => {
  LR.input.keys.clear();
  if (t > 0.3 && !released) LR.input.keys.add(' ');
  if (t > 0.6) g.c = Math.min(1, g.c + 0.25 / 60 * (released ? 0.8 : 1));
  if (g.c >= 0.5 && t > 0.8) released = true; }; }, 3);
// FIGURE 8 / CRANK: pure pursuit along the course centreline
function pursuit(lookahead, gain) { return (g, LR) => {
  let tx, ty, hx = g.x, hy = g.y, th = g.h;
  if (g.pts) { const i = Math.min(g.pts.length - 1, g.idx + Math.round(lookahead / (3.2 * Math.PI / 180))); tx = g.pts[i].x; ty = g.pts[i].y; }
  let err = Math.atan2(ty - hy, tx - hx) - th; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
  LR.input.tilt = Math.max(-44, Math.min(44, deg(err) * gain)); }; }
trials('pursuit la1.2', 'figure8', () => pursuit(1.2, 1.0), 5);
trials('pursuit la1.8', 'figure8', () => pursuit(1.8, 1.2), 5);
// crank: follow a hand-made "wide line" waypoint list
function crankLine(wps, la, gain) { return () => { let k = 0; return (g, LR) => {
  const L = 1.38, fx = g.rx + Math.cos(g.th) * L, fy = g.ry + Math.sin(g.th) * L;
  while (k < wps.length - 1 && Math.hypot(wps[k][0] - fx, wps[k][1] - fy) < la) k++;
  let err = Math.atan2(wps[k][1] - fy, wps[k][0] - fx) - g.th; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
  LR.input.tilt = Math.max(-44, Math.min(44, deg(err) * gain)); }; }; }
const center = [[2.5, 0], [2.5, -5.25], [8, -5.25], [8, -11], [3, -11]];
trials('centreline', 'crank', crankLine(center, 1.0, 1.5), 3);
trials('centreline late turn-in', 'crank', crankLine(center, 0.6, 1.5), 3);
function lagged(mk, n) { return () => { const c = mk(), d = delayed(n); return (g, LR, t) => { c(g, LR, t); LR.input.tilt = d(LR.input.tilt); }; }; }
trials("centreline lag 15f", "crank", lagged(() => crankLine(center, 1.0, 1.5)(), 15), 3);
trials('fig8 lag 15f', 'figure8', lagged(() => pursuit(1.5, 1.0), 15), 3);
// BRAKE (Figure 8, Crank): a lagged player who brakes while leaning hard, letting go before the stall speed; and one who rides the brake into a stall
function braking(mk, id, lean, floor) { return () => { const c = mk(); return (g, LR, t) => {
  c(g, LR, t); LR.input.keys.delete(' ');
  if (Math.abs(LR.input.tilt) > lean && g.v > floor * LR.P(id).speed) LR.input.keys.add(' '); }; }; }
trials('fig8 lag 15f + brake in turns', 'figure8', braking(lagged(() => pursuit(1.5, 1.0), 15), 'figure8', 12, 0.9), 3);
trials("crank lag 15f + brake in turns", "crank", braking(lagged(() => crankLine(center, 1.0, 1.5)(), 15), 'crank', 12, 0.9), 3);
trials('fig8 holds brake (stalls)', 'figure8', () => (g, LR, t) => { LR.input.tilt = 0; if (t > 0.9) LR.input.keys.add(' '); }, 1);
trials('crank holds brake (stalls)', 'crank', () => (g, LR, t) => { LR.input.tilt = 0; if (t > 1) LR.input.keys.add(' '); }, 1);
// PYLON SLALOM: tilt to weave; pursue a weave of amplitude A through the cones (lag in frames, noise in degrees)
function weave(A, la, gain, lag, noise) { return () => { const d = delayed(lag); return (g, LR) => {
  const G = -g.cones[0].y, path = (y) => { const s = Math.min(1, Math.max(0, (g.startY - y) / (G + 0.5))); return A * s * s * (3 - 2 * s) * Math.cos(Math.PI * (-y / G - 1)); };
  const ty = g.y - la, tx = path(ty); let e = Math.atan2(ty - g.y, tx - g.x) - g.h; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
  LR.input.tilt = Math.max(-45, Math.min(45, d(e * gain * 32) + (Math.random() - 0.5) * noise)); }; }; }
trials('phone flat', 'slalom', () => (g, LR) => { LR.input.tilt = 0; }, 3);
trials('weave A0.7 lag12', 'slalom', weave(0.7, 1.0, 1.5, 12, 0), 20);
trials('weave A0.65 lag12 noise4', 'slalom', weave(0.65, 1.0, 1.5, 12, 4), 20);
trials('weave A0.75 lag18 noise4', 'slalom', weave(0.75, 0.9, 1.5, 18, 4), 20);
}
