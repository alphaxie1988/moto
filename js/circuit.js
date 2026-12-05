/* Circuit Map — unlocked after passing all 3 licence tests (owner's request).
   A top-down map of the whole test circuit, laid out after the owner's two reference images: an outer loop road,
   a cross of roads through the middle with a yellow-box junction and traffic light, inner roads in each quarter,
   and a marker on the road at each course. Tilt to steer, THROTTLE slider + BRAKE button like the Slope.
   Modes: 'free' = ride anywhere, stop on a marker and tap ▶ to play that course.
          'test' = ride the class's course order from START; each marker starts its course automatically;
                   back at START the Licence Test Result shows, with an extra "Circuit riding" row.
   Running the red light = immediate fail (test) / reset to the stop line (free). Grass = +2 and back onto the road. */
(function () {
  const U = LR.util, ui = LR.ui;
  const RW = 8;                       // road width (m)
  const VMAX = 12, ACC = 3.2, BRAKE = 7.5, DRAG = 0.7, RMIN = 2.6, MAX_YAW = 1.5;
  const J = [112, 78], BOX = 4.2, STOP = 6.8;            // junction centre, yellow box half-size, stop-line distance
  const START = { x: 112, y: 132, h: -Math.PI / 2 };       // START / END pad on the middle road, facing north

  // ---- road network: polylines (x east, y south, metres) ----
  function roundRect(x0, y0, x1, y1, r) {
    const pts = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    arc(x1 - r, y0 + r, -Math.PI / 2); arc(x1 - r, y1 - r, 0); arc(x0 + r, y1 - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI);
    pts.push(pts[0]);
    return pts;
  }
  const ROADS = [
    roundRect(15, 12, 225, 150, 16),           // outer loop
    [[15, 78], [225, 78]],                     // middle east–west
    [[112, 12], [112, 150]],                   // middle north–south
    [[15, 45], [112, 45]], [[112, 45], [225, 45]],   // top quarters
    [[62, 78], [62, 150]],                     // bottom-left (slope road)
    [[112, 112], [225, 112]],                  // bottom-right (figure 8 / crank road)
  ];
  const SEGS = [];
  for (const pl of ROADS) for (let i = 1; i < pl.length; i++) SEGS.push([pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1]]);

  // course markers (on the roads); labels follow the owner's map
  const STATIONS = {
    handling: { x: 40, y: 150, label: 'BIKE HANDLING' },
    slope: { x: 62, y: 118, label: 'SLOPE' },
    figure8: { x: 150, y: 112, label: 'FIGURE 8' },
    crank: { x: 198, y: 112, label: 'CRANK COURSE' },
    plank: { x: 15, y: 112, label: 'NARROW PLANK' },
    slalom: { x: 15, y: 58, label: 'PYLON SLALOM' },
    ebrake: { x: 150, y: 12, label: 'EMERGENCY BRAKE' },
    bumpy: { x: 196, y: 12, label: 'BUMPY ROAD' },
  };
  const NEAR = 4.5;

  function nearestRoad(x, y) {
    let best = 1e9, bx = x, by = y, ba = 0;
    for (const [ax, ay, cx, cy] of SEGS) {
      const dx = cx - ax, dy = cy - ay, l2 = dx * dx + dy * dy;
      const t = U.clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
      const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
      if (d < best) { best = d; bx = px; by = py; ba = Math.atan2(dy, dx); }
    }
    return { d: best, x: bx, y: by, a: ba };
  }

  // traffic light: two phases (north–south, east–west), amber, then an all-red gap
  const CYCLE = [['ns', 'g', 6], ['ns', 'a', 2], ['-', 'r', 1.5], ['ew', 'g', 6], ['ew', 'a', 2], ['-', 'r', 1.5]];
  const CYC_T = CYCLE.reduce((s, c) => s + c[2], 0);
  function lightAt(t, axis) {
    let k = ((t % CYC_T) + CYC_T) % CYC_T;
    for (const [ax, col, d] of CYCLE) { if (k < d) return ax === axis ? col : 'r'; k -= d; }
    return 'r';
  }

  /* ---------- state that survives trips into the courses ---------- */
  const C = (LR.circuit = {
    state: null,
    unlocked: () => LR.levelOrder.every((lv) => LR.progress.passed(lv)),
    fresh(mode) {
      C.state = { mode, x: START.x, y: START.y, h: START.h, v: 0, c: 0, lightT: Math.random() * CYC_T, dem: 0, grass: 0,
        done: {}, fail: null, finished: false, time: 0, left: false };
      return C.state;
    },
    // the course the test wants next ('end' = back to START), or null in free ride
    next() {
      const s = C.state;
      if (!s || s.mode !== 'test') return null;
      const id = LR.order.find((i) => !s.done[i]);
      return id || 'end';
    },
  });

  function CircuitScene(onCourse, onEnd) {
    this.s = C.state; this.onCourse = onCourse; this.onEnd = onEnd;
    Object.assign(this, { brakeOn: false, ptrT: null, msg: '', msgT: 0, inBox: false, arrive: 0, endT: -1, play: null, wob: 0 });
    this.resize();
    LR.input.tiltMode = true; LR.input.calibrate();
    LR.input.dragIgnore = (p) => this.onControl(p.sx, p.sy);
    LR.audio.engineStart();
  }
  C.Scene = CircuitScene;

  CircuitScene.prototype.resize = function () {
    const W = LR.W, H = LR.H;
    this.sc = Math.max(13, Math.min(22, W / 22));
    const r = Math.min(52, W * 0.13);
    this.bb = { x: 18 + r, y: H - 24 - r, r };                               // BRAKE (left thumb)
    this.track = { x: W - 44, y0: H - 40, y1: Math.max(LR.safeTop + 250, H - 40 - 230) };   // THROTTLE (right thumb)
    this.mini = { w: Math.min(128, W * 0.33), x: 0, y: LR.safeTop + 62 };
    this.mini.h = this.mini.w * 140 / 212; this.mini.x = W - this.mini.w - 10;
  };
  CircuitScene.prototype.onControl = function (x, y) {
    const t = this.track, bb = this.bb;
    return U.dist(x, y, bb.x, bb.y) < bb.r * 1.4 || (x > t.x - 50 && y > t.y1 - 40 && y < t.y0 + 30) || (this.play && this.inPlayBtn(x, y));
  };
  CircuitScene.prototype.inPlayBtn = function (x, y) { const b = this.playBtn; return b && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
  CircuitScene.prototype.say = function (m, t = 2.4) { this.msg = m; this.msgT = t; };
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
    if (s.finished) { s.v = U.approach(s.v, 0, BRAKE * dt); this.move(dt, 0); this.endT += dt; if (this.endT > 2.2 && !this.ended) { this.ended = true; this.leave(); this.onEnd(); } return; }
    s.time += dt;

    // controls
    let brake = I.keys.has(' ');
    for (const p of I.pointers.values()) if (U.dist(p.sx, p.sy, this.bb.x, this.bb.y) < this.bb.r * 1.4 && U.dist(p.x, p.y, this.bb.x, this.bb.y) < this.bb.r * 2) brake = true;
    this.brakeOn = brake;
    const t = this.track;
    if (this.ptrT != null && I.pointers.has(this.ptrT)) s.c = U.clamp((t.y0 - I.pointers.get(this.ptrT).y) / (t.y0 - t.y1), 0, 1);
    if (I.keys.has('ArrowUp') || I.keys.has('w')) s.c = Math.min(1, s.c + 0.8 * dt);
    if (I.keys.has('ArrowDown') || I.keys.has('s')) s.c = Math.max(0, s.c - 1.6 * dt);

    // speed: throttle sets the target speed, brake slows hard, otherwise engine braking/drag
    const target = s.c * VMAX;
    if (brake) s.v = Math.max(0, s.v - BRAKE * dt);
    else if (s.v < target) s.v = Math.min(target, s.v + ACC * (0.35 + s.c) * dt);
    else s.v = Math.max(target, s.v - DRAG * dt * (1 + s.v / 6));
    const lean = U.clamp(I.tilt / 32, -1, 1);
    this.lean = lean;
    this.move(dt, lean);
    LR.audio.engineSet(1300 + s.v * 380 + s.c * 900 + (brake ? -300 : 0), 0.06);

    // grass: +2 (test) and back onto the road
    const nr = nearestRoad(s.x, s.y);
    if (nr.d > RW / 2 + 0.4) {
      s.grass++; if (s.mode === 'test') s.dem += 2;
      let a = nr.a; if (Math.cos(a - s.h) < 0) a += Math.PI;
      s.x = nr.x; s.y = nr.y; s.h = a; s.v = 0; s.c = 0;
      LR.audio.bonk(); LR.vibrate(60);
      LR.fx.show('ON THE GRASS!', '#ff9f3c', s.mode === 'test' ? '+2 demerit points' : 'Back on the road');
    }

    // traffic light at the junction
    const inBox = Math.abs(s.x - J[0]) < BOX && Math.abs(s.y - J[1]) < BOX;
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
      const back = s.h + Math.PI, d = STOP + 3;
      if (axis === 'ns') { s.x = J[0]; s.y = J[1] + Math.sign(Math.sin(back)) * d; }
      else { s.y = J[1]; s.x = J[0] + Math.sign(Math.cos(back)) * d; }
      s.v = 0; s.c = 0;
      LR.fx.show('RED LIGHT!', '#ff3b30', 'Wait for green');
    }
  };

  CircuitScene.prototype.move = function (dt, lean) {
    const s = this.s;
    const yaw = U.clamp(lean * s.v / RMIN, -MAX_YAW, MAX_YAW);
    s.h += yaw * dt;
    s.x += Math.cos(s.h) * s.v * dt; s.y += Math.sin(s.h) * s.v * dt;
    this.wob += s.v * dt;
  };

  /* ---------- drawing ---------- */
  CircuitScene.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s, sc = this.sc;
    const camX = s.x + Math.cos(s.h) * 5, camY = s.y + Math.sin(s.h) * 5;
    const X = (x) => W / 2 + (x - camX) * sc, Y = (y) => H * 0.52 + (y - camY) * sc;
    ctx.fillStyle = '#79c35a'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - camX * sc, H * 0.52 - camY * sc); ctx.scale(sc, sc);
    drawWorld(ctx, s, 1 / sc);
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
      ui.rr(ctx, px - 58, py - NEAR * sc - 26, 116, 20, 6); ctx.fillStyle = '#1e2a3a'; ctx.fill();
      ui.plain(ctx, `${g.icon} ${st.label}`, px, py - NEAR * sc - 15, 11, '#fff', 'center', 800);
    }
    // START / END pad
    ui.text(ctx, nxt === 'end' ? 'END' : 'START', X(START.x), Y(START.y + 4.6), 14, '#fff');

    // bike
    LR.bike.top(ctx, X(s.x), Y(s.y), s.h, sc, { lean: this.lean || 0, steer: U.clamp((this.lean || 0) * 0.5, -0.4, 0.4) });

    this.drawHUD(ctx, nxt);
  };

  function drawWorld(ctx, s, px) {
    // roads: kerb-white edge, then asphalt, then centre dashes
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (w, col) => { ctx.lineWidth = w; ctx.strokeStyle = col; for (const pl of ROADS) { ctx.beginPath(); pl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } };
    stroke(RW + 0.7, '#eef1f4'); stroke(RW, '#666d79');
    ctx.save(); ctx.setLineDash([2.2, 2.6]); ctx.lineCap = 'butt'; stroke(0.18, 'rgba(255,255,255,0.75)'); ctx.restore();

    decor(ctx, px);

    // yellow box junction + stop lines + traffic lights
    ctx.fillStyle = '#666d79'; ctx.fillRect(J[0] - RW / 2, J[1] - RW / 2, RW, RW);
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 0.35; ctx.lineCap = 'butt';
    ctx.strokeRect(J[0] - BOX + 0.3, J[1] - BOX + 0.3, 2 * BOX - 0.6, 2 * BOX - 0.6);
    ctx.beginPath(); ctx.moveTo(J[0] - BOX + 0.3, J[1] - BOX + 0.3); ctx.lineTo(J[0] + BOX - 0.3, J[1] + BOX - 0.3);
    ctx.moveTo(J[0] + BOX - 0.3, J[1] - BOX + 0.3); ctx.lineTo(J[0] - BOX + 0.3, J[1] + BOX - 0.3); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(J[0] - RW / 2, J[1] + STOP, RW, 0.4); ctx.fillRect(J[0] - RW / 2, J[1] - STOP - 0.4, RW, 0.4);
    ctx.fillRect(J[0] + STOP, J[1] - RW / 2, 0.4, RW); ctx.fillRect(J[0] - STOP - 0.4, J[1] - RW / 2, 0.4, RW);
    const head = (x, y, axis, rot) => {
      const col = lightAt(s.lightT, axis);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ui.rr(ctx, -0.6, -1.6, 1.2, 3.2, 0.3); ctx.fillStyle = '#1b1d22'; ctx.fill();
      [['r', '#ff3b30', -1], ['a', '#ffb31a', 0], ['g', '#2fd35a', 1]].forEach(([k, c, i]) => { ctx.beginPath(); ctx.arc(0, i * 1.0, 0.42, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
      ctx.restore();
    };
    const o = RW / 2 + 1.4;
    head(J[0] + o, J[1] + STOP + 1, 'ns', 0); head(J[0] - o, J[1] - STOP - 1, 'ns', Math.PI);
    head(J[0] + STOP + 1, J[1] - o, 'ew', -Math.PI / 2); head(J[0] - STOP - 1, J[1] + o, 'ew', Math.PI / 2);

    // START / END pad
    ctx.fillStyle = 'rgba(255,111,181,0.45)'; ctx.fillRect(START.x - 2.6, START.y - 3.2, 5.2, 6.4);
    ctx.strokeStyle = '#ff6fb5'; ctx.lineWidth = 0.3; ctx.strokeRect(START.x - 2.6, START.y - 3.2, 5.2, 6.4);
  }

  // hedges, course props and buildings in the blocks between the roads (after the owner's reference maps)
  function decor(ctx) {
    const hedge = (fn) => { ctx.beginPath(); fn(); ctx.fillStyle = '#3f9b3c'; ctx.fill(); ctx.lineWidth = 0.35; ctx.strokeStyle = '#2b6e2a'; ctx.stroke(); };
    const box = (x, y, w, h) => hedge(() => ui.rr(ctx, x, y, w, h, 0.8));
    // top-left: the S-curve hedges
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#3f9b3c'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let x = 26; x <= 102; x += 1) { const y = 30 + Math.sin((x - 26) / 9.5) * 5; x === 26 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke();
    box(30, 18.5, 18, 3); box(58, 18.5, 6, 3); box(70, 18.5, 6, 3); box(82, 18.5, 18, 3);
    // middle-left: parking bays
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.25;
    ctx.fillStyle = '#7d8592'; ctx.fillRect(24, 52, 80, 19);
    for (let x = 24; x <= 104; x += 4) { ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 60); ctx.moveTo(x, 63); ctx.lineTo(x, 71); ctx.stroke(); }
    // bottom-left: E-shaped hedges + the slope ramp
    for (const y of [86, 104, 122]) { box(22, y, 4, 14); box(22, y, 14, 3); box(22, y + 11, 14, 3); }
    ctx.fillStyle = '#8a919c'; ctx.fillRect(72, 88, 32, 54);
    ctx.save(); ctx.beginPath(); ctx.rect(72, 88, 32, 54); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.5;
    for (let k = -60; k < 60; k += 3) { ctx.beginPath(); ctx.moveTo(72 + k, 88); ctx.lineTo(72 + k + 54, 142); ctx.stroke(); }
    ctx.restore();
    // top-right: the zig-zag hedges + parking
    for (let i = 0; i < 6; i++) { box(122 + i * 16, 18.5, 3, 20); box(122 + i * 16, 35.5, 12, 3); }
    ctx.fillStyle = '#7d8592'; ctx.fillRect(122, 52, 94, 19);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.25;
    for (let x = 122; x <= 216; x += 4) { ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 60); ctx.moveTo(x, 63); ctx.lineTo(x, 71); ctx.stroke(); }
    // bottom-right top half: a hedge row
    box(122, 86, 94, 3); box(122, 102, 40, 3); box(172, 102, 44, 3);
    // bottom-right: office, figure-8 islands, crank zig-zag
    ctx.fillStyle = '#d9dde3'; ctx.fillRect(120, 120, 18, 22); ctx.strokeStyle = '#8a919c'; ctx.lineWidth = 0.4; ctx.strokeRect(120, 120, 18, 22);
    ctx.fillStyle = '#b8c0ca'; ctx.fillRect(122, 122, 14, 6);
    for (const cx of [154, 170]) hedge(() => ctx.arc(cx, 131, 5.5, 0, 7));
    ctx.fillStyle = '#666d79'; ctx.beginPath(); ctx.arc(154, 131, 3.2, 0, 7); ctx.arc(170, 131, 3.2, 0, 7); ctx.fill();
    hedge(() => { ctx.moveTo(184, 120); ctx.lineTo(196, 120); ctx.lineTo(196, 130); ctx.lineTo(208, 130); ctx.lineTo(208, 142); ctx.lineTo(204, 142); ctx.lineTo(204, 134); ctx.lineTo(192, 134); ctx.lineTo(192, 124); ctx.lineTo(184, 124); ctx.closePath(); });
  }

  CircuitScene.prototype.drawHUD = function (ctx, nxt) {
    const W = LR.W, H = LR.H, s = this.s;
    const kmh = Math.round(s.v * 3.6);
    ui.topBar(ctx, '🗺', s.mode === 'test' ? 'Map Test' : 'Free Ride', kmh + ' km/h');

    // minimap
    const m = this.mini, ms = m.w / 212;
    const MX = (x) => m.x + (x - 14) * ms, MY = (y) => m.y + (y - 8) * ms;
    ui.rr(ctx, m.x - 4, m.y - 4, m.w + 8, m.h + 8, 10); ctx.fillStyle = 'rgba(30,42,58,0.85)'; ctx.fill();
    ctx.strokeStyle = '#9aa0a8'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const pl of ROADS) { ctx.beginPath(); pl.forEach(([x, y], i) => (i ? ctx.lineTo(MX(x), MY(y)) : ctx.moveTo(MX(x), MY(y)))); ctx.stroke(); }
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st) continue;
      ctx.beginPath(); ctx.arc(MX(st.x), MY(st.y), id === nxt ? 4 : 2.6, 0, 7);
      ctx.fillStyle = s.done[id] ? '#3fbf5f' : id === nxt ? '#ffd84d' : '#fff'; ctx.fill();
    }
    ctx.fillStyle = '#ff6fb5'; ctx.fillRect(MX(START.x) - 2.5, MY(START.y) - 2.5, 5, 5);
    ctx.beginPath(); ctx.arc(MX(s.x), MY(s.y), 3.6, 0, 7); ctx.fillStyle = '#ff3b30'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();

    // traffic light ahead (when near the junction)
    const dj = U.dist(s.x, s.y, J[0], J[1]);
    if (dj < 32 && !this.inBox) {
      const axis = Math.abs(Math.cos(s.h)) > Math.abs(Math.sin(s.h)) ? 'ew' : 'ns', col = lightAt(s.lightT, axis);
      const x = 12, y = LR.safeTop + (nxt ? 124 : 64);
      ui.rr(ctx, x, y, 34, 88, 10); ctx.fillStyle = '#1b1d22'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      [['r', '#ff3b30'], ['a', '#ffb31a'], ['g', '#2fd35a']].forEach(([k, c], i) => { ctx.beginPath(); ctx.arc(x + 17, y + 16 + i * 28, 10, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
    }

    // where to go (test): arrow + distance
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

    // controls: BRAKE (left) and THROTTLE slider (right)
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
