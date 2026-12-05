/* Circuit Map: unlocked when every class is cleared, by passing its licence test or getting ★★★ on all its courses (owner's request).
   The layout follows the owner's second reference diagram of the test circuit closely, hand-built from clean shapes
   in js/circuit-map.js (640 x 404 diagram px, M metres per px). Plank, Pylon Slalom,
   E-brake and Bumpy are placed where the owner's first reference map shows them; START, Figure 8, Crank and Slope
   follow the second diagram. The yellow-box junction in the middle has a traffic light.
   Tilt to steer, GAS slider + BRAKE button like the Slope.
   Modes: 'free' = ride anywhere, stop on a marker and tap ▶ to play that course.
          'test' = ride the class's course order from START; each marker starts its course automatically;
                   back at START the Licence Test Result shows, with an extra "Circuit riding" row.
   Running the red light = immediate fail (test) / back behind the stop line (free). Grass = +2 and back onto the road. */
(function () {
  const U = LR.util, ui = LR.ui;
  const MAP = LR.circuitMap, M = 0.35;                       // metres per map pixel
  const MW = MAP.w, MH = MAP.h;
  const VMAX = 12, ACC = 3.2, BRAKE = 7.5, DRAG = 0.7, RMIN = 2.6, MAX_YAW = 1.5;
  const m = (px) => px * M;

  // yellow box junction (map px) and its half sizes in metres
  const BOXPX = MAP.box;
  const J = [m((BOXPX[0] + BOXPX[2]) / 2), m((BOXPX[1] + BOXPX[3]) / 2)];
  const BHX = m((BOXPX[2] - BOXPX[0]) / 2), BHY = m((BOXPX[3] - BOXPX[1]) / 2);

  // ---- map shapes → Path2D (map px) ----
  const P2 = (d) => new Path2D(d);
  const P = {
    bounds: P2(MAP.bounds), grass: MAP.grass.map(P2), islands: MAP.islands.map(P2), buildings: MAP.buildings.map(P2),
    carve: MAP.carve.map((c) => ({ p: P2(c.d), w: c.w })), dashes: MAP.dashes.map(P2), stops: MAP.stops.map(P2), hatch: P2(MAP.hatch),
  };
  const pDiv = new Path2D(); for (const [x, y, w, h] of MAP.dividers) pDiv.rect(x, y, w, h);
  const COL = { grass: '#3f9b3c', edge: '#2f7d2d', road: '#6b717c', kerb: '#f2b630', bldg: '#e4e7eb', ink: '#2a2e35' };

  // ground layers. mask = true paints drivable white / blocked black (no outlines, no markings)
  function paintGround(x, mask, lw1 = 1) {
    const g = mask ? '#000' : COL.grass, r = mask ? '#fff' : COL.road, e = mask ? '#000' : COL.edge;
    const ol = Math.max(0.5, lw1 * 1.6);
    x.lineJoin = 'round'; x.lineCap = 'butt';
    x.fillStyle = g; x.fillRect(-40, -40, MW + 80, MH + 80);
    x.fillStyle = r; x.fill(P.bounds);
    for (const p of P.grass) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const c of P.carve) {
      if (c.w) {
        if (!mask) { x.lineWidth = c.w + ol * 2; x.strokeStyle = e; x.stroke(c.p); }
        x.lineWidth = c.w; x.strokeStyle = r; x.lineJoin = 'miter'; x.stroke(c.p); x.lineJoin = 'round';
      } else {
        if (!mask) { x.lineWidth = ol * 2; x.strokeStyle = e; x.stroke(c.p); }
        x.fillStyle = r; x.fill(c.p);
      }
    }
    for (const p of P.islands) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const p of P.buildings) { x.fillStyle = mask ? '#000' : COL.bldg; x.fill(p); if (!mask) { x.lineWidth = Math.max(0.6, lw1 * 2); x.strokeStyle = COL.ink; x.stroke(p); } }
    x.lineWidth = 2.4; x.strokeStyle = mask ? '#000' : COL.kerb; x.stroke(P.bounds);
  }

  // drivable mask (1 = road) at RES samples per map px, rasterised once from the same shapes that are drawn
  const RES = 2;
  let MASK = null, MINI = null;
  function build() {
    const c = document.createElement('canvas'); c.width = MW * RES; c.height = MH * RES;
    const x = c.getContext('2d');
    x.scale(RES, RES);
    paintGround(x, true);
    x.fillStyle = '#000'; x.fill(pDiv);
    const d = x.getImageData(0, 0, MW * RES, MH * RES).data;
    MASK = new Uint8Array(MW * RES * MH * RES);
    for (let i = 0; i < MASK.length; i++) MASK[i] = d[i * 4] > 128 ? 1 : 0;
    // minimap picture
    MINI = document.createElement('canvas'); MINI.width = MW; MINI.height = MH;
    const k = MINI.getContext('2d');
    paintGround(k, false, 0.6);
    k.fillStyle = '#f4f5f7'; k.fill(pDiv);
  }
  const maskAt = (px, py) => {   // map px
    const ix = Math.floor(px * RES), iy = Math.floor(py * RES);
    if (ix < 1 || iy < 1 || ix >= MW * RES - 1 || iy >= MH * RES - 1) return false;
    return MASK[iy * MW * RES + ix] === 1;
  };
  const onRoad = (x, y) => maskAt(x / M, y / M);   // metres
  // nearest road point to a map-px position (stations snap onto the road)
  function snap(px, py) {
    for (let r = 0; r < 40; r++) {
      for (let a = 0; a < 16; a++) {
        const x = px + Math.cos((a / 16) * 2 * Math.PI) * r, y = py + Math.sin((a / 16) * 2 * Math.PI) * r;
        if (maskAt(x, y)) return [m(x), m(y)];
      }
    }
    return [m(px), m(py)];
  }

  // course markers (map px before snapping)
  const STATION_PX = {
    handling: [377, 245, 'BIKE HANDLING'],
    slope: [119, 286, 'SLOPE'],
    figure8: [434, 232, 'FIGURE 8'],
    crank: [507, 220, 'CRANK COURSE'],
    plank: [27, 276, 'NARROW PLANK'],
    slalom: [27, 140, 'PYLON SLALOM'],
    ebrake: [420, 27, 'EMERGENCY BRAKE'],
    bumpy: [495, 27, 'BUMPY ROAD'],
  };
  const START_PX = [402, 300];
  let STATIONS = null, START = null;
  const NEAR = 4.5;
  function init() {
    if (STATIONS) return;
    build();
    STATIONS = {};
    for (const [id, [x, y, label]] of Object.entries(STATION_PX)) { const [sx, sy] = snap(x, y); STATIONS[id] = { x: sx, y: sy, label }; }
    const [sx, sy] = snap(...START_PX);
    START = { x: sx, y: sy, h: -Math.PI / 2 };   // START / END pad, facing north (as in the owner's map)
  }

  // traffic light: two phases (north–south, east–west), amber, then an all-red gap
  const CYCLE = [['ns', 'g', 6], ['ns', 'a', 2], ['-', 'r', 1.5], ['ew', 'g', 6], ['ew', 'a', 2], ['-', 'r', 1.5]];
  const CYC_T = CYCLE.reduce((s, c) => s + c[2], 0);
  function lightAt(t, axis) {
    let k = ((t % CYC_T) + CYC_T) % CYC_T;
    for (const [ax, col, d] of CYCLE) { if (k < d) return ax === axis ? col : 'r'; k -= d; }
    return 'r';
  }
  const inBoxAt = (x, y) => Math.abs(x - J[0]) < BHX && Math.abs(y - J[1]) < BHY;

  /* ---------- state that survives trips into the courses ---------- */
  const C = (LR.circuit = {
    state: null,
    unlocked: () => LR.levelOrder.every((lv) => LR.progress.cleared(lv)),   // each class: test passed or ★★★ on every course
    fresh(mode) {
      init();
      C.state = { mode, x: START.x, y: START.y, h: START.h, v: 0, c: 0, lightT: Math.random() * CYC_T, dem: 0, grass: 0,
        done: {}, fail: null, finished: false, time: 0, left: false, safe: [] };
      return C.state;
    },
    // the course the test wants next ('end' = back to START), or null in free ride
    next() {
      const s = C.state;
      if (!s || s.mode !== 'test') return null;
      return LR.order.find((i) => !s.done[i]) || 'end';
    },
  });

  function CircuitScene(onCourse, onEnd) {
    init();
    this.s = C.state; this.onCourse = onCourse; this.onEnd = onEnd;
    Object.assign(this, { brakeOn: false, ptrT: null, msg: '', msgT: 0, inBox: false, arrive: 0, endT: -1, play: null, safeT: 0 });
    this.s.safe = [{ x: this.s.x, y: this.s.y, h: this.s.h }];
    this.resize();
    LR.input.tiltMode = true; LR.input.calibrate();
    LR.input.dragIgnore = (p) => this.onControl(p.sx, p.sy);
    LR.audio.engineStart();
  }
  C.Scene = CircuitScene;

  CircuitScene.prototype.resize = function () {
    const W = LR.W, H = LR.H;
    this.sc = Math.max(13, Math.min(22, W / 22));            // screen px per metre
    const r = Math.min(52, W * 0.13);
    this.bb = { x: 18 + r, y: H - 24 - r, r };                // BRAKE (left thumb)
    this.track = { x: W - 44, y0: H - 40, y1: Math.max(LR.safeTop + 250, H - 40 - 230) };   // GAS (right thumb)
    this.mini = { w: Math.min(140, W * 0.36), x: 0, y: LR.safeTop + 62 };
    this.mini.h = (this.mini.w * MH) / MW; this.mini.x = W - this.mini.w - 10;
  };
  CircuitScene.prototype.onControl = function (x, y) {
    const t = this.track, bb = this.bb;
    return U.dist(x, y, bb.x, bb.y) < bb.r * 1.4 || (x > t.x - 50 && y > t.y1 - 40 && y < t.y0 + 30) || (this.play && this.inPlayBtn(x, y));
  };
  CircuitScene.prototype.inPlayBtn = function (x, y) { const b = this.playBtn; return b && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
  CircuitScene.prototype.say = function (msg, t = 2.4) { this.msg = msg; this.msgT = t; };
  CircuitScene.prototype.leave = function () { LR.input.dragIgnore = null; LR.input.tiltMode = false; LR.audio.engineStop(); };

  CircuitScene.prototype.pointer = function (type, p) {
    const t = this.track;
    if (type === 'down' && p.x > t.x - 50 && p.y > t.y1 - 40 && p.y < t.y0 + 30) this.ptrT = p.id;
    if ((type === 'up' || type === 'cancel') && p.id === this.ptrT) this.ptrT = null;
    if (type === 'down' && this.play && this.inPlayBtn(p.x, p.y)) this.launch(this.play);
  };

  CircuitScene.prototype.launch = function (id) {
    const s = this.s, st = STATIONS[id];
    s.x = st.x; s.y = st.y; s.v = 0; s.c = 0;
    this.leave(); LR.audio.go();
    this.onCourse(id);
  };

  CircuitScene.prototype.update = function (dt) {
    const s = this.s, I = LR.input;
    LR.fx.update(dt);
    this.msgT -= dt;
    s.lightT += dt;
    if (s.finished) {
      s.v = U.approach(s.v, 0, BRAKE * dt); this.move(dt, 0); this.endT += dt;
      if (this.endT > 2.2 && !this.ended) { this.ended = true; this.leave(); this.onEnd(); }
      return;
    }
    s.time += dt;

    // controls
    let brake = I.keys.has(' ');
    for (const p of I.pointers.values()) if (U.dist(p.sx, p.sy, this.bb.x, this.bb.y) < this.bb.r * 1.4 && U.dist(p.x, p.y, this.bb.x, this.bb.y) < this.bb.r * 2) brake = true;
    this.brakeOn = brake;
    const t = this.track;
    if (this.ptrT != null && I.pointers.has(this.ptrT)) s.c = U.clamp((t.y0 - I.pointers.get(this.ptrT).y) / (t.y0 - t.y1), 0, 1);
    if (I.keys.has('ArrowUp') || I.keys.has('w')) s.c = Math.min(1, s.c + 0.8 * dt);
    if (I.keys.has('ArrowDown') || I.keys.has('s')) s.c = Math.max(0, s.c - 1.6 * dt);

    // speed: GAS sets the target speed, BRAKE slows hard, otherwise engine braking/drag
    const target = s.c * VMAX;
    if (brake) s.v = Math.max(0, s.v - BRAKE * dt);
    else if (s.v < target) s.v = Math.min(target, s.v + ACC * (0.35 + s.c) * dt);
    else s.v = Math.max(target, s.v - DRAG * dt * (1 + s.v / 6));
    const lean = U.clamp(I.tilt / 32, -1, 1);
    this.lean = lean;
    this.move(dt, lean);
    LR.audio.engineSet(1300 + s.v * 380 + s.c * 900 + (brake ? -300 : 0), 0.06);

    // grass: +2 (test) and back to where the bike last was on the road
    if (!onRoad(s.x, s.y)) {
      s.grass++; if (s.mode === 'test') s.dem += 2;
      const back = s.safe[0] || { x: START.x, y: START.y, h: START.h };
      s.x = back.x; s.y = back.y; s.h = back.h; s.v = 0; s.c = 0; s.safe = [back];
      LR.audio.bonk(); LR.vibrate(60);
      LR.fx.show('ON THE GRASS!', '#ff9f3c', s.mode === 'test' ? '+2 demerit points' : 'Back on the road');
    } else {
      this.safeT += dt;
      if (this.safeT > 0.25) { this.safeT = 0; s.safe.push({ x: s.x, y: s.y, h: s.h }); if (s.safe.length > 5) s.safe.shift(); }
    }

    // traffic light at the yellow-box junction
    const inBox = inBoxAt(s.x, s.y);
    if (inBox && !this.inBox && s.v > 0.3) {
      const axis = Math.abs(Math.cos(s.h)) > Math.abs(Math.sin(s.h)) ? 'ew' : 'ns';
      if (lightAt(s.lightT, axis) === 'r') this.redLight(axis);
    }
    this.inBox = inBox;
    if (s.finished) return;

    // course markers
    const nxt = C.next();
    this.play = null;
    s.left = s.left || U.dist(s.x, s.y, START.x, START.y) > 15;
    let atNext = false;
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st || U.dist(s.x, s.y, st.x, st.y) > NEAR) continue;
      if (s.mode === 'free') { if (s.v < 1.2) this.play = id; }
      else if (id === nxt) atNext = true;
      else if (!s.done[id] && this.msgT <= 0) this.say(`Not yet! Next: ${nxt === 'end' ? 'back to START' : LR.games[nxt].title}`);
    }
    // test: arriving at the next course starts it (after a short moment on the marker)
    this.arrive = atNext ? this.arrive + dt : 0;
    if (this.arrive > 0.4) return this.launch(nxt);
    if (nxt === 'end' && s.left && U.dist(s.x, s.y, START.x, START.y) < NEAR + 1 && s.v < 1.5) {
      s.finished = true; this.endT = 0; LR.audio.good(); LR.fx.show('FINISHED!', '#ffd84d', 'Back at START');
    }
  };

  CircuitScene.prototype.redLight = function (axis) {
    const s = this.s;
    LR.audio.bad(); LR.vibrate([120, 60, 120]);
    if (s.mode === 'test') {
      s.fail = 'Ran the red light'; s.finished = true; this.endT = 0;
      LR.fx.show('RED LIGHT!', '#ff3b30', 'Immediate fail');
    } else {
      // free ride: back behind the stop line you crossed
      if (axis === 'ns') { s.y = J[1] - Math.sign(Math.sin(s.h)) * (BHY + 3); }
      else { s.x = J[0] - Math.sign(Math.cos(s.h)) * (BHX + 3); }
      s.v = 0; s.c = 0; s.safe = [{ x: s.x, y: s.y, h: s.h }];
      LR.fx.show('RED LIGHT!', '#ff3b30', 'Wait for green');
    }
  };

  CircuitScene.prototype.move = function (dt, lean) {
    const s = this.s;
    const yaw = U.clamp((lean * s.v) / RMIN, -MAX_YAW, MAX_YAW);
    s.h += yaw * dt;
    s.x += Math.cos(s.h) * s.v * dt; s.y += Math.sin(s.h) * s.v * dt;
  };

  /* ---------- drawing ---------- */
  CircuitScene.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s, sc = this.sc;
    const camX = s.x + Math.cos(s.h) * 5, camY = s.y + Math.sin(s.h) * 5;
    const X = (x) => W / 2 + (x - camX) * sc, Y = (y) => H * 0.52 + (y - camY) * sc;
    ctx.fillStyle = '#3f9b3c'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - camX * sc, H * 0.52 - camY * sc); ctx.scale(sc * M, sc * M);
    drawWorld(ctx, s, 1 / (sc * M));
    ctx.restore();

    // markers + labels (screen space so text stays readable)
    const nxt = C.next();
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st) continue;
      const g = LR.games[id], px = X(st.x), py = Y(st.y);
      if (px < -80 || px > W + 80 || py < -60 || py > H + 60) continue;
      const done = s.done[id], isNext = id === nxt, k = isNext ? 0.5 + 0.5 * Math.sin(LR.time * 5) : 0;
      ctx.beginPath(); ctx.arc(px, py, NEAR * sc * 0.75 + k * 4, 0, 7);
      ctx.fillStyle = done ? 'rgba(63,191,95,0.55)' : isNext || s.mode === 'free' ? 'rgba(255,216,77,0.6)' : 'rgba(255,255,255,0.3)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = done ? '#2f8f47' : '#3a2a1a'; ctx.stroke();
      ui.text(ctx, done ? '✓' : String(LR.num(id)), px, py + 1, 18, '#fff');
      ui.rr(ctx, px - 62, py - NEAR * sc - 26, 124, 20, 6); ctx.fillStyle = '#1e2a3a'; ctx.fill();
      ui.plain(ctx, `${g.icon} ${st.label}`, px, py - NEAR * sc - 15, 11, '#fff', 'center', 800);
    }
    ui.text(ctx, nxt === 'end' ? 'END' : 'START', X(START.x), Y(START.y + 5), 14, '#fff');

    // bike
    LR.bike.top(ctx, X(s.x), Y(s.y), s.h, sc, { lean: this.lean || 0, steer: U.clamp((this.lean || 0) * 0.5, -0.4, 0.4) });

    this.drawHUD(ctx, nxt);
  };

  // the map, in map px (1 unit = M metres); lw1 = one screen px in map units
  function drawWorld(ctx, s, lw1) {
    paintGround(ctx, false, lw1);
    // slope ramps (lighter, shaded) and their raised dividers
    for (const [x, y, w, h] of MAP.ramps) {
      const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#d9dde3'); gr.addColorStop(1, '#9aa0a9');
      ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = '#f4f5f7'; ctx.fill(pDiv); ctx.lineWidth = 0.4; ctx.strokeStyle = '#8a9099'; ctx.stroke(pDiv);

    const white = 'rgba(255,255,255,0.92)';
    // hatched area: outline + diagonal stripes
    ctx.save(); ctx.clip(P.hatch);
    ctx.strokeStyle = white; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let x = 40; x < 320; x += 5) { ctx.moveTo(x, 40); ctx.lineTo(x + 30, 90); }
    ctx.stroke(); ctx.restore();
    ctx.lineWidth = 0.8; ctx.strokeStyle = white; ctx.stroke(P.hatch);
    // dashed lane lines, stop lines
    ctx.lineCap = 'butt'; ctx.setLineDash([6, 5]); ctx.lineWidth = 0.8;
    for (const p of P.dashes) ctx.stroke(p);
    ctx.setLineDash([]); ctx.lineWidth = 1.6;
    for (const p of P.stops) ctx.stroke(p);
    // parking bays
    const b = MAP.bays; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let y = b.y0; y <= b.y1; y += b.step) { ctx.moveTo(b.x0, y); ctx.lineTo(b.x1, y); }
    ctx.stroke();
    // zebra crossings: stripes along the road, spread across it
    for (const [x, y, hd, half] of MAP.zebras) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.fillStyle = white;
      for (let k = -half + 1; k < half - 1; k += 3.6) ctx.fillRect(-5, k, 10, 1.9);
      ctx.restore();
    }
    // lane arrows
    for (const [x, y, hd] of MAP.arrows) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.fillStyle = white;
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(1.5, -3.2); ctx.lineTo(1.5, -1); ctx.lineTo(-6, -1); ctx.lineTo(-6, 1); ctx.lineTo(1.5, 1); ctx.lineTo(1.5, 3.2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // yellow box with its X
    const [x0, y0, x1, y1] = BOXPX;
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 1.3; ctx.lineCap = 'butt';
    ctx.strokeRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
    ctx.beginPath(); ctx.moveTo(x0 + 1, y0 + 1); ctx.lineTo(x1 - 1, y1 - 1); ctx.moveTo(x1 - 1, y0 + 1); ctx.lineTo(x0 + 1, y1 - 1); ctx.stroke();

    // traffic light heads at the box corners (north–south pair, east–west pair)
    const head = (x, y, axis, rot) => {
      const col = lightAt(s.lightT, axis);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ui.rr(ctx, -1.8, -4.6, 3.6, 9.2, 1); ctx.fillStyle = '#1b1d22'; ctx.fill();
      [['r', '#ff3b30', -1], ['a', '#ffb31a', 0], ['g', '#2fd35a', 1]].forEach(([k, c, i]) => { ctx.beginPath(); ctx.arc(0, i * 2.9, 1.2, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
      ctx.restore();
    };
    head(x1 + 4, y1 + 6, 'ns', 0); head(x0 - 4, y0 - 6, 'ns', Math.PI);
    head(x1 + 6, y0 - 4, 'ew', -Math.PI / 2); head(x0 - 6, y1 + 4, 'ew', Math.PI / 2);

    // START / END pad
    const sx = START.x / M, sy = START.y / M;
    ctx.fillStyle = 'rgba(255,111,181,0.45)'; ctx.fillRect(sx - 7, sy - 9, 14, 18);
    ctx.strokeStyle = '#ff6fb5'; ctx.lineWidth = 0.9; ctx.strokeRect(sx - 7, sy - 9, 14, 18);
  }

  CircuitScene.prototype.drawHUD = function (ctx, nxt) {
    const W = LR.W, H = LR.H, s = this.s;
    const kmh = Math.round(s.v * 3.6);
    ui.topBar(ctx, '🗺', s.mode === 'test' ? 'Map Test' : 'Free Ride', kmh + ' km/h');

    // minimap (the traced map, scaled down)
    const mm = this.mini, ms = mm.w / MW;
    const MX = (x) => mm.x + (x / M) * ms, MY = (y) => mm.y + (y / M) * ms;
    ui.rr(ctx, mm.x - 4, mm.y - 4, mm.w + 8, mm.h + 8, 10); ctx.fillStyle = 'rgba(30,42,58,0.85)'; ctx.fill();
    ctx.drawImage(MINI, mm.x, mm.y, mm.w, mm.h);
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st) continue;
      ctx.beginPath(); ctx.arc(MX(st.x), MY(st.y), id === nxt ? 4 : 2.6, 0, 7);
      ctx.fillStyle = s.done[id] ? '#3fbf5f' : id === nxt ? '#ffd84d' : '#fff'; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ctx.fillStyle = '#ff6fb5'; ctx.fillRect(MX(START.x) - 2.5, MY(START.y) - 2.5, 5, 5);
    ctx.beginPath(); ctx.arc(MX(s.x), MY(s.y), 3.6, 0, 7); ctx.fillStyle = '#ff3b30'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();

    // traffic light ahead (when near the junction)
    const dj = U.dist(s.x, s.y, J[0], J[1]);
    if (dj < 34 && !this.inBox) {
      const axis = Math.abs(Math.cos(s.h)) > Math.abs(Math.sin(s.h)) ? 'ew' : 'ns', col = lightAt(s.lightT, axis);
      const x = 12, y = LR.safeTop + (nxt ? 124 : 64);
      ui.rr(ctx, x, y, 34, 88, 10); ctx.fillStyle = '#1b1d22'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      [['r', '#ff3b30'], ['a', '#ffb31a'], ['g', '#2fd35a']].forEach(([k, c], i) => { ctx.beginPath(); ctx.arc(x + 17, y + 16 + i * 28, 10, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
    }

    // where to go (test): pill + arrow
    if (nxt) {
      const tx = nxt === 'end' ? START.x : STATIONS[nxt].x, ty = nxt === 'end' ? START.y : STATIONS[nxt].y;
      const d = Math.round(U.dist(s.x, s.y, tx, ty)), a = Math.atan2(ty - s.y, tx - s.x);
      const label = nxt === 'end' ? 'Back to START' : `Next: ${LR.games[nxt].title}`;
      ctx.font = `800 14px ${ui.FONT}`;
      const txt = `${label} · ${d} m`, tw = Math.min(W - this.mini.w - 40, ctx.measureText(txt).width + 22);
      ui.rr(ctx, 10, LR.safeTop + 62, tw, 28, 14); ctx.fillStyle = 'rgba(255,248,231,0.95)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(10, LR.safeTop + 62, tw, 28); ctx.clip();
      ui.plain(ctx, txt, 21, LR.safeTop + 77, 14, ui.INK, 'left', 800); ctx.restore();
      ctx.save(); ctx.translate(W / 2, H * 0.52 - 70); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-8, -13); ctx.lineTo(-2, 0); ctx.lineTo(-8, 13); ctx.closePath();
      ctx.fillStyle = 'rgba(255,216,77,0.95)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.restore();
      if (s.mode === 'test') ui.text(ctx, `Demerits ${s.dem}`, 12, LR.safeTop + 106, 15, '#fff', 'left');
    }

    // controls: BRAKE (left) and GAS slider (right)
    const bb = this.bb;
    ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, 7); ctx.fillStyle = this.brakeOn ? '#c23a22' : '#ff5a3c'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.text(ctx, 'BRAKE', bb.x, bb.y, 17, '#fff');
    const t = this.track, th = t.y0 - t.y1, ky = t.y0 - th * s.c;
    ui.rr(ctx, t.x - 13, t.y1, 26, th, 13); ctx.fillStyle = 'rgba(255,248,231,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    if (t.y0 - ky - 4 > 4) { ui.rr(ctx, t.x - 9, ky, 18, t.y0 - ky - 4, 9); ctx.fillStyle = '#3fbf5f'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(t.x, ky, 19, 0, 7); ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ui.plain(ctx, 'GAS', t.x, t.y1 - 16, 13, '#fff', 'center', 800);

    // ▶ play button (free ride, stopped on a marker)
    this.playBtn = null;
    if (this.play) {
      const g = LR.games[this.play], x = this.bb.x + this.bb.r + 12, w = this.track.x - 34 - x, h = 52, y = H - 24 - h;
      this.playBtn = { x, y, w, h };
      ui.rr(ctx, x, y + 5, w, h, 26); ctx.fillStyle = ui.INK; ctx.fill();
      ui.rr(ctx, x, y, w, h, 26); ctx.fillStyle = '#3fbf5f'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.text(ctx, `▶ ${g.title}`, x + w / 2, y + h / 2 + 1, w < 190 ? 16 : 20, '#fff');
    }
    const hint = this.msgT > 0 ? this.msg
      : s.finished ? '' : s.v < 0.2 && s.c < 0.05 && !this.play ? 'GAS ▲ · tilt to steer'
      : s.mode === 'free' && !this.play && s.v > 0.5 ? 'Stop on a marker' : '';
    const l = this.bb.x + this.bb.r + 6, rgt = this.track.x - 30;
    if (hint) ui.hint(ctx, hint, (l + rgt) / 2, H - 50, rgt - l);
  };
})();
