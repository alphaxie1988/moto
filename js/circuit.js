/* Circuit Map: open from the start. Its TP Test (Full Circuit) is the licence test, and Self Practice is the other mode (owner's request).
   The layout follows the owner's high-resolution plan of the test circuit, hand-built from clean shapes in
   js/circuit-map.js (plan pixels, MAP.M metres each). Plank, Pylon Slalom, E-brake and Bumpy are placed where the
   owner's first reference map shows them. The yellow-box junction in the middle has a traffic light.
   Tilt to steer, THROTTLE slider + BRAKE button like the Slope, and hold PUSH to walk the bike backwards (owner's request).
   Modes: 'free' = ride anywhere; riding onto a marker starts that course (owner's request). A finished course puts
                   you at its exit (EXIT_PX); after a whole-map jump onto a marker you sit on it: tap ▶ to play or ride off. The 🗺 button shows the whole map;
                   tap a marker or a road there to jump to it. ?mapview opens this straight from the URL, for testing.
          'test' = ride the class's course order from START; each marker starts its course automatically;
                   back at START the Licence Test Result shows, with an extra "Circuit riding" row.
   The traffic light is for show: a red light is ignored in every mode (owner's request). Grass = +2 and back onto the road. */
(function () {
  const U = LR.util, ui = LR.ui;
  const MAP = LR.circuitMap, M = MAP.M;                      // metres per map pixel
  const MW = MAP.w, MH = MAP.h;
  const CRASH_KMH = 25;   // hitting the grass faster than this is a crash: black-and-white WASTED screen, then back to the menu (owner's request)
  const VMAX = 10,   // fallback top speed (m/s) if a class has no circuit.vmax
    ACC = 3.2, BRAKE = 7.5, DRAG = 0.7, RMIN = 2.6, MAX_YAW = 1.5;
  const THROTTLE_RETURN = 0.7;                                 // released throttle eases back to zero: fraction of full per second
  const PUSH_V = 0.9;                                          // walking the bike backwards, m/s
  const K = 0.1 / M;                                           // drawing sizes below are in px at 0.1 m/px
  const ARROW = 1.5;                                           // floor arrow size: the largest that fits the 2 m zig-zag gaps
  const m = (px) => px * M;

  // yellow box junction (map px) and its half sizes in metres
  const BOXPX = MAP.box;
  const J = [m((BOXPX[0] + BOXPX[2]) / 2), m((BOXPX[1] + BOXPX[3]) / 2)];
  const BHX = m((BOXPX[2] - BOXPX[0]) / 2), BHY = m((BOXPX[3] - BOXPX[1]) / 2);

  // ---- map shapes → Path2D (map px) ----
  // a shape is an SVG path string or { p: [x1, y1, ...], r } (polygon with rounded corners)
  function P2(sh) {
    if (typeof sh === 'string') return new Path2D(sh);
    const q = sh.p, n = q.length / 2, r = sh.r || 0, p = new Path2D();
    const pt = (i) => [q[((i + n) % n) * 2], q[((i + n) % n) * 2 + 1]];
    if (!r) { for (let i = 0; i < n; i++) (i ? p.lineTo : p.moveTo).apply(p, pt(i)); p.closePath(); return p; }
    const [ax, ay] = pt(-1), [bx, by] = pt(0);
    p.moveTo((ax + bx) / 2, (ay + by) / 2);
    for (let i = 0; i < n; i++) {
      const [cx, cy] = pt(i), [dx, dy] = pt(i + 1);
      const rr = Math.min(r, U.dist(cx, cy, dx, dy) / 2, U.dist(cx, cy, ...pt(i - 1)) / 2);
      p.arcTo(cx, cy, dx, dy, rr);
    }
    p.closePath();
    return p;
  }
  const P = {
    bounds: P2(MAP.bounds), grass: MAP.grass.map(P2), islands: MAP.islands.map(P2), buildings: MAP.buildings.map(P2),
    carve: MAP.carve.map((c) => ({ p: P2(c.d), w: c.w, e: c.edge ? P2(c.edge) : null })), dashes: MAP.dashes.map(P2), stops: MAP.stops.map(P2), hatch: [].concat(MAP.hatch).map(P2),
    bold: (MAP.bold || []).map(P2), solids: (MAP.solids || []).map(P2),
    bLines: (MAP.buildingLines || []).map(P2), rampLine: MAP.rampLine ? P2(MAP.rampLine) : null,
  };
  const COL = { grass: '#3f9b3c', edge: '#2f7d2d', road: '#6b717c', wall: '#4a4f57', bldg: '#e4e7eb', ink: '#2a2e35' };

  // ground layers. mask = true paints drivable white / blocked black (no outlines, no markings)
  function paintGround(x, mask, lw1 = 1) {
    const g = mask ? '#000' : COL.grass, r = mask ? '#fff' : COL.road, e = mask ? '#000' : COL.edge;
    const ol = Math.max(0.5 * K, lw1 * 1.6);
    x.lineJoin = 'round'; x.lineCap = 'butt';
    x.fillStyle = g; x.fillRect(-200, -200, MW + 400, MH + 400);
    x.fillStyle = r; x.fill(P.bounds);
    for (const p of P.grass) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const c of P.carve) {
      if (c.w) {
        if (!mask) { x.lineWidth = c.w + ol * 2; x.strokeStyle = e; x.stroke(c.e || c.p); }
        x.lineWidth = c.w; x.strokeStyle = r; x.lineJoin = 'miter'; x.stroke(c.p); x.lineJoin = 'round';
      } else {
        if (!mask) { x.lineWidth = ol * 2; x.strokeStyle = e; x.stroke(c.p); }
        x.fillStyle = r; x.fill(c.p);
      }
    }
    for (const p of P.islands) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const p of P.buildings) { x.fillStyle = mask ? '#000' : COL.bldg; x.fill(p); if (!mask) { x.lineWidth = Math.max(0.6 * K, lw1 * 2); x.strokeStyle = COL.ink; x.stroke(p); } }
    if (!mask) { x.lineWidth = Math.max(0.5 * K, lw1 * 1.5); x.strokeStyle = COL.ink; for (const p of P.bLines) x.stroke(p); }
    x.fillStyle = mask ? '#000' : '#17181c'; for (const [wx, wy, ww, wh] of MAP.walls || []) x.fillRect(wx, wy, ww, wh);   // barriers
    x.lineWidth = 9 * K; x.strokeStyle = mask ? '#000' : COL.wall; x.stroke(P.bounds);
    if (mask && MAP.closed) { x.fillStyle = '#000'; x.beginPath(); const c = MAP.closed; x.moveTo(c[0], c[1]); for (let i = 2; i < c.length; i += 2) x.lineTo(c[i], c[i + 1]); x.closePath(); x.fill(); }
  }

  // drivable mask (1 = road) at RES samples per map px, rasterised once from the same shapes that are drawn
  const RES = M < 0.2 ? 1 : 2;
  let MASK = null, MINI = null;
  function build() {
    const c = document.createElement('canvas'); c.width = MW * RES; c.height = MH * RES;
    const x = c.getContext('2d');
    x.scale(RES, RES);
    paintGround(x, true);
    const d = x.getImageData(0, 0, MW * RES, MH * RES).data;
    MASK = new Uint8Array(MW * RES * MH * RES);
    for (let i = 0; i < MASK.length; i++) MASK[i] = d[i * 4] > 128 ? 1 : 0;
    // minimap picture
    const [vx0, vy0, vx1, vy1] = MAP.view, ks = 400 / (vx1 - vx0);
    MINI = document.createElement('canvas'); MINI.width = 400; MINI.height = Math.round((vy1 - vy0) * ks);
    const k = MINI.getContext('2d');
    k.scale(ks, ks); k.translate(-vx0, -vy0);
    paintGround(k, false, 1 / ks);
  }
  const maskAt = (px, py) => {   // map px
    const ix = Math.floor(px * RES), iy = Math.floor(py * RES);
    if (ix < 1 || iy < 1 || ix >= MW * RES - 1 || iy >= MH * RES - 1) return false;
    return MASK[iy * MW * RES + ix] === 1;
  };
  const onRoad = (x, y) => maskAt(x / M, y / M);   // metres
  // inside the coned-off area? (metres)
  const inClosed = (x, y) => {
    const c = MAP.closed; if (!c) return false;
    const px = x / M, py = y / M; let inside = false;
    for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) {
      const xi = c[i], yi = c[i + 1], xj = c[j], yj = c[j + 1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  // how far into a barrier's stop zone (the barrier plus half a metre, so the bike stops short of it); 0 = clear. Metres in, map px out.
  const wallDepth = (x, y) => {
    const px = x / M, py = y / M, pad = 5; let d = 0;
    for (const [wx, wy, ww, wh] of MAP.walls || []) d = Math.max(d, Math.min(px - (wx - pad), wx + ww + pad - px, py - (wy - pad), wy + wh + pad - py));
    return d;
  };
  LR.circuitRoadAt = (px, py) => (MASK || init(), maskAt(px, py));   // map px; used by the marking check
  // nearest road point to a map-px position (stations snap onto the road)
  function snap(px, py) {
    for (let r = 0; r < 40 * K; r++) {
      for (let a = 0; a < 16; a++) {
        const x = px + Math.cos((a / 16) * 2 * Math.PI) * r, y = py + Math.sin((a / 16) * 2 * Math.PI) * r;
        if (maskAt(x, y)) return [m(x), m(y)];
      }
    }
    return [m(px), m(py)];
  }

  // course markers (map px before snapping)
  const STATION_PX = {                                     // owner's placements, on the roads beside each course
    handling: [1100, 545, 'BIKE HANDLING'],   // road below Figure 8, above the grass patch
    slope: [673, 520, 'SLOPE'],               // the right-hand (motorcycle) ramps; the left pair is for cars
    figure8: [1110, 441, 'FIGURE 8'],         // the entrance, on the road above the rings
    crank: [1180, 543, 'CRANK COURSE'],       // the entrance, bottom-left of the crank block
    plank: [300, 640, 'NARROW PLANK'],        // outer lane of the left road
    slalom: [300, 470, 'PYLON SLALOM'],
    ebrake: [685, 129, 'EMERGENCY BRAKE'],    // outer lane of the top road, 30 m west of its first spot (owner's request)
    bumpy: [1240, 129, 'BUMPY ROAD'],
  };
  // where the rider comes out after finishing each course (map px, heading: 0 east, 90 south; owner's placements).
  const EXIT_PX = {
    handling: [1100, 545, 180],      // Bike Handling ends where it started, facing west (owner's request)
    slope: [668, 672, 90],           // 6pm: at the bottom of the ramp, heading down it
    figure8: [1137, 548, 0],         // out of the exit lane below the right ring, facing east
    crank: [1220, 441, 180],         // 1pm: the road above the Crank block, heading west; 3 m west of its first spot (owner's request)
    plank: [300, 540, -90],          // 12pm, 10 m ahead
    slalom: [348, 270, -53],         // 12pm, 20 m ahead: middle of the outer lane, facing along the curve
    ebrake: [1185, 129, 0],          // 3pm, 50 m east along the outer lane, heading east
    bumpy: [1340, 129, 0],           // 3pm, 10 m east, heading east
  };
  const START_PX = [975, 590];   // 5 m further north than first placed (owner's request)
  let STATIONS = null, START = null, EXITS = null;
  const NEAR = 2.1;   // course hot spot radius, metres (60% of the first 3.5 m; owner's request)
  function init() {
    if (STATIONS) return;
    build();
    STATIONS = {};
    for (const [id, [x, y, label]] of Object.entries(STATION_PX)) { const [sx, sy] = snap(x, y); STATIONS[id] = { x: sx, y: sy, label }; }
    EXITS = {};
    for (const [id, e] of Object.entries(EXIT_PX)) { if (e) { const [ex, ey] = snap(e[0], e[1]); EXITS[id] = { x: ex, y: ey, h: (e[2] * Math.PI) / 180 }; } }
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
    fresh(mode) {
      init();
      C.state = { mode, x: START.x, y: START.y, h: START.h, v: 0, c: 0, lightT: Math.random() * CYC_T, dem: 0, grass: 0,
        done: {}, fail: null, finished: false, time: 0, left: false, safe: [] };
      return C.state;
    },
    // a course was finished: carry on riding from its exit
    exit(id) {
      const s = C.state; init();
      const e = EXITS[id] || STATIONS[id]; if (!s || !e) return;
      s.x = e.x; s.y = e.y; if (e.h != null) s.h = e.h; s.v = 0; s.c = 0;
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
    Object.assign(this, { brakeOn: false, pushOn: false, ptrT: null, msg: '', msgT: 0, inBox: false, arrive: 0, endT: -1, play: null, safeT: 0,
      overview: !!C.preview && this.s.mode === 'free' });
    this.s.safe = [{ x: this.s.x, y: this.s.y, h: this.s.h }];
    this.hold = this.markerAt();   // back from a course on its marker: no auto start until you ride off it
    this.resize();
    LR.input.tiltMode = true; LR.input.calibrate();
    LR.input.dragIgnore = (p) => this.onControl(p.sx, p.sy);
    LR.audio.engineStart();
  }
  C.Scene = CircuitScene;

  CircuitScene.prototype.resize = function () {
    const W = LR.W, H = LR.H;
    this.sc = Math.max(13, Math.min(22, W / 22)) * 1.05;     // screen px per metre (owner asked for 5% closer)
    const r = Math.min(52, W * 0.13);
    this.bb = { x: 18 + r, y: H - 24 - r, r };                // BRAKE (left thumb)
    this.track = { x: W - 44, y0: H - 40, y1: Math.max(LR.safeTop + 250, H - 40 - 230) };   // THROTTLE (right thumb)
    const [vx0, vy0, vx1, vy1] = MAP.view;
    this.mini = { w: Math.min(140, W * 0.36), x: 0, y: LR.safeTop + 62 };
    this.mini.h = (this.mini.w * (vy1 - vy0)) / (vx1 - vx0); this.mini.x = W - this.mini.w - 10;
    this.pb = { x: this.bb.x, y: this.bb.y - r - 34, w: 92, h: 36 };   // PUSH (walk the bike back), above BRAKE
    this.pb.x -= this.pb.w / 2;
    this.mapBtn = { x: this.mini.x, y: this.mini.y + this.mini.h + 10, w: this.mini.w, h: 34 };   // 🗺 whole map (free ride)
    // overview: fit the whole map on screen
    const ow = W - 16, oh = H - LR.safeTop - 130;
    this.ov = { k: Math.min(ow / (vx1 - vx0), oh / (vy1 - vy0)) };
    this.ov.x = (W - (vx1 - vx0) * this.ov.k) / 2 - vx0 * this.ov.k;
    this.ov.y = LR.safeTop + 70 + (oh - (vy1 - vy0) * this.ov.k) / 2 - vy0 * this.ov.k;
  };
  const inRect = (b, x, y, pad = 0) => b && x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
  CircuitScene.prototype.onControl = function (x, y) {
    const t = this.track, bb = this.bb;
    return this.overview || U.dist(x, y, bb.x, bb.y) < bb.r * 1.4 || (x > t.x - 50 && y > t.y1 - 40 && y < t.y0 + 30) || (this.play && this.inPlayBtn(x, y))
      || inRect(this.pb, x, y, 8) || (this.s.mode === 'free' && inRect(this.mapBtn, x, y, 6));
  };
  CircuitScene.prototype.inPlayBtn = function (x, y) { return inRect(this.playBtn, x, y); };
  CircuitScene.prototype.say = function (msg, t = 2.4) { this.msg = msg; this.msgT = t; };
  CircuitScene.prototype.leave = function () { LR.input.dragIgnore = null; LR.input.tiltMode = false; LR.audio.engineStop(); };

  CircuitScene.prototype.pointer = function (type, p) {
    const t = this.track, s = this.s;
    if (type === 'down' && s.mode === 'free' && inRect(this.mapBtn, p.x, p.y, 6)) { this.overview = !this.overview; LR.audio.blip && LR.audio.blip(); return; }
    if (this.overview) { if (type === 'down') this.overviewTap(p.x, p.y); return; }
    if (type === 'down' && p.x > t.x - 50 && p.y > t.y1 - 40 && p.y < t.y0 + 30) this.ptrT = p.id;
    if ((type === 'up' || type === 'cancel') && p.id === this.ptrT) this.ptrT = null;
    if (type === 'down' && this.play && this.inPlayBtn(p.x, p.y)) this.launch(this.play);
  };

  // overview: tap a marker to jump onto it (stopped, ▶ ready), or a road to jump there
  CircuitScene.prototype.overviewTap = function (x, y) {
    const s = this.s, o = this.ov;
    const mx = (x - o.x) / o.k, my = (y - o.y) / o.k;
    let best = null, bd = 26 / o.k;
    for (const id of LR.order) { const st = STATIONS[id]; const d = U.dist(mx, my, st.x / M, st.y / M); if (d < bd) { bd = d; best = st; } }
    if (best) { s.x = best.x; s.y = best.y; }
    else if (maskAt(mx, my)) { s.x = m(mx); s.y = m(my); }
    else return;
    s.v = 0; s.c = 0; s.safe = [{ x: s.x, y: s.y, h: s.h }];
    this.overview = false; this.arrive = 0; this.hold = this.markerAt();
  };

  // the current class's marker the bike is on, or null
  CircuitScene.prototype.markerAt = function () {
    const s = this.s;
    return LR.order.find((id) => STATIONS[id] && U.dist(s.x, s.y, STATIONS[id].x, STATIONS[id].y) <= NEAR) || null;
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
    if (this.overview) { LR.audio.engineSet(1100, 0.03); return; }
    if (this.crash) return this.updateCrash(dt);
    s.time += dt;

    // controls
    let brake = I.keys.has(' ');
    for (const p of I.pointers.values()) if (U.dist(p.sx, p.sy, this.bb.x, this.bb.y) < this.bb.r * 1.4 && U.dist(p.x, p.y, this.bb.x, this.bb.y) < this.bb.r * 2) brake = true;
    this.brakeOn = brake;
    let push = I.keys.has('r');
    for (const p of I.pointers.values()) if (inRect(this.pb, p.sx, p.sy, 8) && inRect(this.pb, p.x, p.y, 30)) push = true;
    this.pushOn = push;
    const t = this.track;
    // the throttle springs back like a real twist grip: let go and it eases down to zero (owner's request)
    const held = this.ptrT != null && I.pointers.has(this.ptrT), keyUp = I.keys.has('ArrowUp') || I.keys.has('w');
    if (held) s.c = U.clamp((t.y0 - I.pointers.get(this.ptrT).y) / (t.y0 - t.y1), 0, 1);
    else if (keyUp) s.c = Math.min(1, s.c + 0.8 * dt);
    else s.c = Math.max(0, s.c - THROTTLE_RETURN * dt);
    if (I.keys.has('ArrowDown') || I.keys.has('s')) s.c = Math.max(0, s.c - 1.6 * dt);

    // speed: THROTTLE sets the target speed, BRAKE slows hard, otherwise engine braking/drag
    const target = s.c * ((LR.P('circuit') || {}).vmax || VMAX * 3.6) / 3.6;   // per-class top speed in km/h (js/levels.js)
    if (push) { s.c = 0; s.v = s.v > 0.05 ? Math.max(0, s.v - BRAKE * dt) : U.approach(s.v, -PUSH_V, 2 * dt); }   // stop, then walk it back
    else if (s.v < 0) s.v = Math.min(0, s.v + 3 * dt);                                                              // let go: it stops
    else if (brake) s.v = Math.max(0, s.v - BRAKE * dt);
    else if (s.v < target) s.v = Math.min(target, s.v + ACC * (0.35 + s.c) * dt);
    else s.v = Math.max(target, s.v - DRAG * dt * (1 + s.v / 6));
    const lean = U.clamp(I.tilt / 32, -1, 1);
    this.lean = lean;
    const x0 = s.x, y0 = s.y;
    this.move(dt, lean);
    // cones: a hard stop, no demerits; push back out
    if (inClosed(s.x, s.y)) {
      s.x = x0; s.y = y0; s.v = 0; s.c = 0;
      if (!this.coneT || s.time - this.coneT > 2) { this.coneT = s.time; LR.audio.bonk(); LR.vibrate(40); LR.fx.show('CONES!', '#ff7a1a', 'Closed off · push back ◀'); }
    }
    // barriers by the slope ramps: the same hard stop
    else if (wallDepth(s.x, s.y) > 0 && wallDepth(s.x, s.y) >= wallDepth(x0, y0)) {   // moving away from it is always allowed
      s.x = x0; s.y = y0; s.v = 0; s.c = 0;
      if (!this.coneT || s.time - this.coneT > 2) { this.coneT = s.time; LR.audio.bonk(); LR.vibrate(40); LR.fx.show('BLOCKED!', '#ff7a1a', 'Barrier · push back ◀'); }
    }
    LR.audio.engineSet(1300 + Math.max(0, s.v) * 380 + s.c * 900 + (brake ? -300 : 0), 0.06);

    // grass: a hard stop at the edge, like the barriers (owner's request; it used to jump the bike back). +2 in the test, once per touch
    if (!onRoad(s.x, s.y)) {
      const hitKmh = s.v * 3.6;   // speed as it reached the grass
      if (onRoad(x0, y0)) { s.x = x0; s.y = y0; s.v = 0; s.c = 0; }
      else {   // somehow off the road already: back to where the bike last was on it
        const back = s.safe[0] || { x: START.x, y: START.y, h: START.h };
        s.x = back.x; s.y = back.y; s.h = back.h; s.v = 0; s.c = 0; s.safe = [back];
      }
      if (hitKmh > CRASH_KMH) {   // too fast: crash
        this.crash = { t: 0, kmh: Math.round(hitKmh), spin: (Math.random() < 0.5 ? -1 : 1) * 5 };
        LR.fx.clear(); LR.audio.engineStop(); LR.audio.bonk(); LR.audio.bad(); LR.vibrate([200, 80, 300]);
        return;
      }
      if (!this.grassT || s.time - this.grassT > 2) {
        s.grass++; if (s.mode === 'test') s.dem += 2;
        LR.audio.bonk(); LR.vibrate(60);
        LR.fx.show('ON THE GRASS!', '#ff9f3c', s.mode === 'test' ? '+2 demerit points · push back ◀' : 'Push back ◀');
      }
      this.grassT = s.time;
    } else {
      this.safeT += dt;
      if (this.safeT > 0.25) { this.safeT = 0; s.safe.push({ x: s.x, y: s.y, h: s.h }); if (s.safe.length > 5) s.safe.shift(); }
    }

    // the traffic light at the yellow box is for show: a red light is ignored in every mode (owner's request)
    this.inBox = inBoxAt(s.x, s.y);
    if (s.finished) return;

    // course markers
    const nxt = C.next();
    this.play = null;
    s.left = s.left || U.dist(s.x, s.y, START.x, START.y) > 12;
    let atNext = null;
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st || U.dist(s.x, s.y, st.x, st.y) > NEAR) continue;
      if (s.mode === 'free') { if (id !== this.hold) atNext = id; else if (Math.abs(s.v) < 1.2) this.play = id; }
      else if (id === nxt) atNext = id;
      else if (!s.done[id] && this.msgT <= 0) this.say(`Not yet! Next: ${nxt === 'end' ? 'back to START' : LR.games[nxt].title}`);
    }
    if (this.hold && this.hold !== this.markerAt()) this.hold = null;   // rode off the marker you were sitting on
    // riding onto a course marker starts it (test: only the next one), after a short moment on it
    this.arrive = atNext && s.v > -0.2 ? this.arrive + dt : 0;
    if (this.arrive > 0.4) return this.launch(atNext);
    if (nxt === 'end' && s.left && U.dist(s.x, s.y, START.x, START.y) < 4.5 && Math.abs(s.v) < 1.5) {
      s.finished = true; this.endT = 0; LR.audio.good(); LR.fx.show('FINISHED!', '#ffd84d', 'Back at START');
    }
  };

  // crash: the bike skids round and falls over, the screen drains to black and white, WASTED, then back to the menu with a warning
  CircuitScene.prototype.updateCrash = function (dt) {
    const c = this.crash, s = this.s;
    c.t += dt;
    if (c.t < 0.7) { s.h += c.spin * (1 - c.t / 0.7) * dt; this.lean = U.clamp((this.lean || 0) + Math.sign(c.spin) * 3 * dt, -1, 1); }
    if (c.t > 3.6 && !c.gone) {
      c.gone = true; this.leave(); LR.fx.clear();
      LR.app.menu({ warn: `You hit the grass at ${c.kmh} km/h and crashed! Don't ride so fast: slow down below ${CRASH_KMH} km/h.` });
    }
  };
  CircuitScene.prototype.drawCrash = function (ctx) {
    const W = LR.W, H = LR.H, t = this.crash.t;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 0.8);
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);   // drain the colour
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    if (t < 0.9) return;
    const a = Math.min(1, (t - 0.9) / 0.35), y = H * 0.45, k = 1 + 0.25 * (1 - a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, y - 52, W, 112);
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(k, k); ui.text(ctx, 'WASTED', 0, 0, 58, '#e0342b'); ctx.restore();   // lands with a little zoom
    ui.plain(ctx, `Too fast! Hit the grass at ${this.crash.kmh} km/h`, W / 2, y + 42, 15, '#fff', 'center', 800);
    ctx.restore();
  };

  CircuitScene.prototype.move = function (dt, lean) {
    const s = this.s;
    const yaw = U.clamp((lean * s.v) / RMIN, -MAX_YAW, MAX_YAW);
    s.h += yaw * dt;
    s.x += Math.cos(s.h) * s.v * dt; s.y += Math.sin(s.h) * s.v * dt;
  };

  /* ---------- drawing ---------- */
  CircuitScene.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s;
    if (this.overview) return this.drawOverview(ctx);
    const sc = this.sc;
    const camX = s.x + Math.cos(s.h) * 5, camY = s.y + Math.sin(s.h) * 5;
    const X = (x) => W / 2 + (x - camX) * sc, Y = (y) => H * 0.52 + (y - camY) * sc;
    ctx.fillStyle = COL.grass; ctx.fillRect(0, 0, W, H);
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
    ui.text(ctx, nxt === 'end' ? 'END' : 'START', X(START.x), Y(START.y + 4.2), 14, '#fff');

    // bike (the rider walks it backwards when pushing)
    LR.bike.top(ctx, X(s.x), Y(s.y), s.h, sc, { lean: this.lean || 0, steer: U.clamp((this.lean || 0) * 0.5, -0.4, 0.4) });

    this.drawHUD(ctx, nxt);
    if (this.crash) this.drawCrash(ctx);
  };

  // whole map fitted to the screen, markers labelled; tap one to jump there
  CircuitScene.prototype.drawOverview = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s, o = this.ov;
    ctx.fillStyle = COL.grass; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.k, o.k);
    drawWorld(ctx, s, 1 / o.k);
    ctx.restore();
    const X = (x) => o.x + (x / M) * o.k, Y = (y) => o.y + (y / M) * o.k;
    const placed = [];   // label boxes so far: a label that would overlap one goes below its marker
    for (const id of LR.order) {
      const st = STATIONS[id], px = X(st.x), py = Y(st.y);
      ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fillStyle = s.done[id] ? '#3fbf5f' : '#ffd84d'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.plain(ctx, String(LR.num(id)), px, py + 1, 12, ui.INK, 'center', 800);
      ctx.font = `800 10px ${ui.FONT}`;
      const tw = ctx.measureText(st.label).width + 10;
      const hit = (ly) => placed.some((b) => px - tw / 2 < b.x + b.w && px + tw / 2 > b.x && ly < b.y + 15 && ly + 15 > b.y);
      const ly = hit(py - 29) && !hit(py + 14) ? py + 14 : py - 29;
      placed.push({ x: px - tw / 2, y: ly, w: tw });
      ui.rr(ctx, px - tw / 2, ly, tw, 15, 5); ctx.fillStyle = 'rgba(30,42,58,0.9)'; ctx.fill();
      ui.plain(ctx, st.label, px, ly + 8, 10, '#fff', 'center', 800);
    }
    ctx.fillStyle = '#ff6fb5'; ctx.fillRect(X(START.x) - 5, Y(START.y) - 5, 10, 10);
    ui.plain(ctx, 'START', X(START.x), Y(START.y) + 14, 10, '#fff', 'center', 800);
    ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), 6, 0, 7); ctx.fillStyle = '#ff3b30'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ui.topBar(ctx, '🗺', 'Whole map', LR.lvl().name);
    ui.hint(ctx, 'Tap a course or a road to jump there', W / 2, H - 40, W - 30);
    this.drawMapBtn(ctx, '🛵 Back to riding');
  };
  CircuitScene.prototype.drawMapBtn = function (ctx, label) {
    if (this.s.mode !== 'free') return;
    const b = this.mapBtn;
    ui.rr(ctx, b.x, b.y, b.w, b.h, 17); ctx.fillStyle = '#2f6fe0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 13, '#fff', 'center', 800);
  };

  // herringbone fill for a slope ramp
  function chevrons(ctx, x, y, w, h, lw) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#d4d8de'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7c838d'; ctx.lineWidth = lw; ctx.beginPath();
    const cols = Math.max(1, Math.round(w / 24)), cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const cx = x + c * cw;
      for (let yy = y - cw; yy < y + h + cw; yy += 9 * K) { ctx.moveTo(cx, yy); ctx.lineTo(cx + cw / 2, yy + cw / 2); ctx.lineTo(cx + cw, yy); }
      ctx.moveTo(cx, y); ctx.lineTo(cx, y + h);
    }
    ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#5d636c'; ctx.lineWidth = lw * 1.4; ctx.strokeRect(x, y, w, h);
  }

  // a painted lane arrow pointing along +x, about 12 units long; local -y is the left side (keep-left traffic)
  function floorArrow(ctx, type, col) {
    const head = (x, y, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(2.4, 0); ctx.lineTo(-2, -2.6); ctx.lineTo(-2, 2.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    const straight = type.includes('S'), left = type.includes('L'), right = type.includes('R');
    ctx.beginPath();
    if (straight) { ctx.moveTo(-6, 0); ctx.lineTo(3.6, 0); }
    else ctx.moveTo(-6, 0), ctx.lineTo(type === 'LR' ? -1.5 : 0, 0);
    if (type === 'LR') {                                   // Y fork: both arms bend off the stem
      ctx.moveTo(-1.5, 0); ctx.lineTo(1.6, -2.8); ctx.moveTo(-1.5, 0); ctx.lineTo(1.6, 2.8);
    } else {
      const bx = straight ? -1.5 : 0;                      // turn arm: off the side of the shaft
      if (left) { ctx.moveTo(bx, 0); ctx.lineTo(bx, -2.6); }
      if (right) { ctx.moveTo(bx, 0); ctx.lineTo(bx, 2.6); }
    }
    ctx.stroke();
    if (straight) head(5.6, 0, 0);
    if (type === 'LR') { head(2.9, -4.2, -Math.PI / 3); head(2.9, 4.2, Math.PI / 3); }
    else {
      const bx = straight ? -1.5 : 0;
      if (left) head(bx, -4.4, -Math.PI / 2);
      if (right) head(bx, 4.4, Math.PI / 2);
    }
  }

  // the map, in map px (MAP.M metres each); lw1 = one screen px in map units
  function drawWorld(ctx, s, lw1) {
    paintGround(ctx, false, lw1);
    for (const [x, y, w, h] of MAP.ramps) chevrons(ctx, x, y, w, h, Math.max(1.2 * K, lw1));
    const white = 'rgba(255,255,255,0.92)';
    if (P.rampLine) { ctx.strokeStyle = '#2a2e35'; ctx.lineWidth = 4 * K; ctx.setLineDash([8 * K, 6 * K]); ctx.stroke(P.rampLine); ctx.setLineDash([]); }

    // hatched area: outline + diagonal stripes
    for (const h of P.hatch) {
      ctx.save(); ctx.clip(h);
      ctx.strokeStyle = white; ctx.lineWidth = 2.5 * K; ctx.beginPath();
      for (let x = 0; x < MW; x += 14 * K) { ctx.moveTo(x, 0); ctx.lineTo(x + 120 * K, MH); }
      ctx.stroke(); ctx.restore();
      ctx.lineWidth = 2.2 * K; ctx.strokeStyle = white; ctx.stroke(h);
    }
    // lane lines: thin dashed, bold dashed, thin solid; stop lines
    ctx.lineCap = 'butt'; ctx.setLineDash([18 * K, 14 * K]); ctx.lineWidth = Math.max(2 * K, lw1);
    for (const p of P.dashes) ctx.stroke(p);
    ctx.setLineDash([12 * K, 8 * K]); ctx.lineWidth = Math.max(4 * K, lw1 * 1.5);
    for (const p of P.bold) ctx.stroke(p);
    ctx.setLineDash([]); ctx.lineWidth = Math.max(2 * K, lw1);
    for (const p of P.solids) ctx.stroke(p);
    ctx.lineWidth = 4 * K;
    for (const p of P.stops) ctx.stroke(p);
    // speed humps
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 4 * K; ctx.lineCap = 'round';
    for (const [x, y, a, len] of MAP.humps || []) {
      const ux = Math.cos((a * Math.PI) / 180) * len / 2, uy = Math.sin((a * Math.PI) / 180) * len / 2;
      ctx.beginPath(); ctx.moveTo(x - ux, y - uy); ctx.lineTo(x + ux, y + uy); ctx.stroke();
    }
    ctx.lineCap = 'butt'; ctx.strokeStyle = white;
    // parking bays: right-hand strip, and the band along the slanted bottom wall
    const b = MAP.bays; ctx.lineWidth = Math.max(1.5 * K, lw1); ctx.beginPath();
    for (let y = b.y0; y <= b.y1; y += b.step) { ctx.moveTo(b.x0, y); ctx.lineTo(b.x1, y); }
    ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x0, b.y1);
    if (MAP.band) {
      const { a: [ax, ay], b: [bx, by], depth, step } = MAP.band, L = U.dist(ax, ay, bx, by), ux = (bx - ax) / L, uy = (by - ay) / L;
      for (let t = 0; t <= L; t += step) { const x = ax + ux * t, y = ay + uy * t; ctx.moveTo(x, y); ctx.lineTo(x + uy * depth, y - ux * depth); }
      ctx.moveTo(ax + uy * depth, ay - ux * depth); ctx.lineTo(bx + uy * depth, by - ux * depth);
    }
    ctx.stroke();
    // buildings sit on top of the parking-bay lines
    for (const p of P.buildings) { ctx.fillStyle = COL.bldg; ctx.fill(p); ctx.lineWidth = Math.max(0.6 * K, lw1 * 2); ctx.strokeStyle = COL.ink; ctx.stroke(p); }
    ctx.strokeStyle = white;
    // zebra crossings: stripes along the road, spread across it
    for (const [x, y, hd, half] of MAP.zebras) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.fillStyle = white;
      for (let k = -half + 3 * K; k < half - 3 * K; k += 10 * K) ctx.fillRect(-14 * K, k, 28 * K, 5 * K);
      ctx.restore();
    }
    // cones closing off part of the map
    for (const [x1, y1, x2, y2] of MAP.cones || []) {
      const L = U.dist(x1, y1, x2, y2), n = Math.max(1, Math.round(L / (12 * K)));
      for (let i = 0; i <= n; i++) {
        const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n;
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(x + 0.8 * K, y + 0.8 * K, 3.6 * K, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(x, y, 3.6 * K, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2 * K, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(x, y, 1.2 * K, 0, 7); ctx.fill();
      }
    }
    // floor arrows
    for (const [x, y, hd, type] of MAP.arrows) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.scale(ARROW * K, ARROW * K);
      floorArrow(ctx, type || 'S', white);
      ctx.restore();
    }

    // yellow box with its X
    const [x0, y0, x1, y1] = BOXPX, i = 3 * K;
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 4 * K; ctx.lineCap = 'butt';
    ctx.strokeRect(x0 + i, y0 + i, x1 - x0 - 2 * i, y1 - y0 - 2 * i);
    ctx.beginPath(); ctx.moveTo(x0 + i, y0 + i); ctx.lineTo(x1 - i, y1 - i); ctx.moveTo(x1 - i, y0 + i); ctx.lineTo(x0 + i, y1 - i); ctx.stroke();

    // traffic light heads at the box corners (north–south pair, east–west pair)
    const head = (x, y, axis, rot) => {
      const col = lightAt(s.lightT, axis);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(2.6 * K, 2.6 * K);
      ui.rr(ctx, -1.8, -4.6, 3.6, 9.2, 1); ctx.fillStyle = '#1b1d22'; ctx.fill();
      [['r', '#ff3b30', -1], ['a', '#ffb31a', 0], ['g', '#2fd35a', 1]].forEach(([k, c, i]) => { ctx.beginPath(); ctx.arc(0, i * 2.9, 1.2, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
      ctx.restore();
    };
    const o = 12 * K;
    head(x1 + o, y1 + o * 1.4, 'ns', 0); head(x0 - o, y0 - o * 1.4, 'ns', Math.PI);
    head(x1 + o * 1.4, y0 - o, 'ew', -Math.PI / 2); head(x0 - o * 1.4, y1 + o, 'ew', Math.PI / 2);

    // START / END pad: a 3.2 m square (owner's request)
    const sx = START.x / M, sy = START.y / M, pw = 1.6 / M, ph = 1.6 / M;
    ctx.fillStyle = 'rgba(255,111,181,0.45)'; ctx.fillRect(sx - pw, sy - ph, pw * 2, ph * 2);
    ctx.strokeStyle = '#ff6fb5'; ctx.lineWidth = 2.5 * K; ctx.strokeRect(sx - pw, sy - ph, pw * 2, ph * 2);
  }

  CircuitScene.prototype.drawHUD = function (ctx, nxt) {
    const W = LR.W, H = LR.H, s = this.s;
    const kmh = Math.round(Math.abs(s.v) * 3.6);
    ui.topBar(ctx, '🗺', s.mode === 'test' ? 'TP Test' : 'Self Practice', s.v < -0.05 ? 'R · pushing' : kmh + ' km/h');

    // minimap (the traced map, scaled down)
    const mm = this.mini, ms = mm.w / (MAP.view[2] - MAP.view[0]);
    const MX = (x) => mm.x + (x / M - MAP.view[0]) * ms, MY = (y) => mm.y + (y / M - MAP.view[1]) * ms;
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
    if (dj < 22 && !this.inBox) {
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

    this.drawMapBtn(ctx, '🗺 Whole map');

    // controls: PUSH (walk it back), BRAKE (left) and THROTTLE slider (right)
    const pb = this.pb;
    ui.rr(ctx, pb.x, pb.y, pb.w, pb.h, 18); ctx.fillStyle = this.pushOn ? '#5b6472' : '#8792a2'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, '◀ PUSH', pb.x + pb.w / 2, pb.y + pb.h / 2 + 1, 14, '#fff', 'center', 800);
    const bb = this.bb;
    ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, 7); ctx.fillStyle = this.brakeOn ? '#c23a22' : '#ff5a3c'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.text(ctx, 'BRAKE', bb.x, bb.y, 17, '#fff');
    const t = this.track, th = t.y0 - t.y1, ky = t.y0 - th * s.c;
    ui.rr(ctx, t.x - 13, t.y1, 26, th, 13); ctx.fillStyle = 'rgba(255,248,231,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    if (t.y0 - ky - 4 > 4) { ui.rr(ctx, t.x - 9, ky, 18, t.y0 - ky - 4, 9); ctx.fillStyle = '#3fbf5f'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(t.x, ky, 19, 0, 7); ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ui.plain(ctx, 'THROTTLE', t.x, t.y1 - 16, 13, '#fff', 'center', 800);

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
      : s.finished ? '' : s.v < -0.05 ? 'Pushing the bike back'
      : s.v < 0.2 && s.c < 0.05 && !this.play ? 'THROTTLE ▲ · tilt to steer'
      : s.mode === 'free' && !this.play && s.v > 0.5 ? 'Ride onto a marker to play' : '';
    const l = this.bb.x + this.bb.r + 6, rgt = this.track.x - 30;
    if (hint) ui.hint(ctx, hint, (l + rgt) / 2, H - 50, rgt - l);
  };
})();
