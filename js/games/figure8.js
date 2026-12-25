/* 2. Figure 8 — Tilt to Steer. Bike rolls at a steady speed; tilt the phone to lean/steer.
   Layout follows the real test-centre figure 8 (aerial photo from the owner): two side-by-side
   ring lanes touching in the middle, an entry lane from the top and an exit lane at the bottom.
   Route: start in the box on the top road facing LEFT → turn LEFT down the entry lane → turn RIGHT onto the left ring → anticlockwise ¾ (left, bottom) →
   cross the middle onto the right ring → clockwise ¾ (top, right, bottom) → exit down → LEFT to finish.
   Dotted lines preview where the front (white) and rear (orange) tyres will go, as in the Crank Course.
   The top road is a wide paved apron (owner's request) closed off by cones along the old road's north edge and west
   end: hitting a cone ends the run. Below the exit road is another apron (owner's request), with a cone row along
   the exit road's south edge. Grass matches the Crank Course.
   Over-tilting = foot down. It runs 50% faster than it first did, with a BRAKE button (owner's request): braking the
   bike below 80% of its old speed stalls the engine, which counts as a foot down. */
(function () {
  const U = LR.util, ui = LR.ui;
  const R = 3.2, MAX_TURN = 1.6, FOOT = 46, AXLE = 0.69;   // AXLE = tyre contact points, metres ahead of/behind the bike's centre
  const C1 = [-R, 0], C2 = [R, 0];                       // ring centres (x east, y south, metres)
  const TOPY = -R - 4.1, START_X = -R + 3.2;             // top road + start spot (right of the entry lane)
  const TOP = [[-R - 3, TOPY], [-R + 5.5, TOPY]];          // top road (open both ways, as in the photo)
  const ENTRY = [[-R, TOPY], [-R, -R]];                    // entry lane down into the left ring
  const EXIT = [[R, R], [R, R + 3.5], [R + 5, R + 3.5]];  // bottom lane out of the right ring, then east
  const FINISH_X = R + 3.2, LIMIT = 11;   // test time limit (seconds on the scaled "test clock")
  const EDGE = 0.15;      // painted white edge line width (m) each side of the lane; beyond it is grass
  const CONE_GAP = 0.7, CONE_HIT = 0.34;   // rows moved 2 cm out when the cones grew 10%, so the room to ride is the same
  let LANE, SPEED, BASE, SLACK; // set per licence class in create(); BASE = the class's old speed, SPEED = 50% faster
  // owner's request, every class: top speed x1.1 and the test clock runs 1.3x faster (the stall point stays at STALL x the old speed)
  const TOP_SPEED = 1.1, CLOCK = 1.3;

  LR.games.figure8 = {
    id: 'figure8', num: 2, title: 'Figure 8', icon: '♾️', controls: 'tilt',
    tip: "Tilt to ride the 8!", demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag), Space = brake',
    create: () => { const p = LR.P('figure8'); LANE = p.lane; BASE = p.speed; SPEED = BASE * ui.FAST * TOP_SPEED; SLACK = p.slack || 1.2; return new Fig8(); },
  };

  function Fig8() {
    // ordered route centreline (for progress); lane area itself = both full rings + entry + exit
    const pts = [];
    line(pts, [START_X, TOPY], ENTRY[0]);
    line(pts, ENTRY[0], ENTRY[1]);
    for (let a = -90; a >= -360; a -= 1) pts.push(onC(C1, a));   // left ring: top → left → bottom → middle
    for (let a = 180; a <= 450; a += 1) pts.push(onC(C2, a));    // right ring: middle → top → right → bottom
    line(pts, EXIT[0], EXIT[1]); line(pts, EXIT[1], EXIT[2]);
    this.pts = pts;
    // The game runs in "slow motion": scale the clock so a clean line reads ~LIMIT/SLACK on the test clock.
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += U.dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    this.k = LIMIT / ((len / BASE + BASE / 3.6) * SLACK) * CLOCK;   // the clock still reads a clean ride at the old speed as before, so the faster bike has time to spare for braking
    Object.assign(this, { x: START_X, y: TOPY, h: Math.PI, v: 0, idx: 0, faults: 0, onLine: false, cool: 0,
      footT: 0, time: 0, trailF: [], trailR: [], trailT: 0, hitF: false, hitR: false, finished: false, done: null, lean: 0, armed: false });
    this.brk = ui.brakeBtn();
    this.camX = this.x - 2; this.camY = this.y + 1;
    const cy = TOPY - LANE / 2 - 0.12, cx = TOP[0][0] - 0.12;
    const by = EXIT[1][1] + LANE / 2 + 0.32;   // under the exit road
    this.coneSegs = [[cx, cy, TOP[1][0], cy], [cx, cy, cx, TOPY + LANE / 2], [R - 4.3, by, FINISH_X, by]];   // the exit row stops at the finish line (owner: no cones past it)
    this.cones = ui.coneLine(this.coneSegs, CONE_GAP);
    // the tester stands where the map's tester does (owner's request): the start faces west, so "ahead" is -x and "left" is +y;
    // moved onto the nearest grass if that lands on the road. With no placed tester: on the apron behind the cones.
    const tr = LR.tester.rel('figure8');
    this.testerAt = (tr && LR.tester.snap(START_X - tr.along, TOPY + tr.side, (x, y) => laneDist(x, y) > LANE / 2 + 0.6)) || [START_X + 1.6, TOPY - LANE / 2 - 1.1];
    this.layout();
  }
  function onC(c, aDeg) { const a = U.deg(aDeg); return { x: c[0] + R * Math.cos(a), y: c[1] + R * Math.sin(a) }; }
  function line(out, a, b) {
    const n = Math.max(1, Math.round(U.dist(a[0], a[1], b[0], b[1]) / 0.1));
    for (let i = 0; i < n; i++) out.push({ x: a[0] + ((b[0] - a[0]) * i) / n, y: a[1] + ((b[1] - a[1]) * i) / n });
  }

  // distance from the painted lane's centreline (rings + entry + exit)
  function laneDist(x, y) {
    let d = Math.min(Math.abs(Math.hypot(x - C1[0], y - C1[1]) - R), Math.abs(Math.hypot(x - C2[0], y - C2[1]) - R));
    d = Math.min(d, Math.max(0, y - TOPY));   // top apron: everything north of the top road's south edge is road
    d = Math.min(d, Math.max(0, EXIT[1][1] - y));   // bottom apron: everything south of the exit road's north edge is road
    d = Math.min(d, U.segDist(x, y, ENTRY[0][0], ENTRY[0][1], ENTRY[1][0], ENTRY[1][1]));
    d = Math.min(d, U.segDist(x, y, EXIT[0][0], EXIT[0][1], EXIT[1][0], EXIT[1][1]));
    d = Math.min(d, U.segDist(x, y, EXIT[1][0], EXIT[1][1], EXIT[2][0] + 3, EXIT[2][1]));
    return d;
  }

  Fig8.prototype.layout = function () { this.sc = Math.min(LR.W / 10, LR.H / 17); this.brk.layout(); };

  Fig8.prototype.nearest = function (x, y, from, to) {
    let best = 1e9, bi = from;
    for (let i = from; i < to; i++) {
      const p = this.pts[i], d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < best) { best = d; bi = i; }
    }
    return { i: bi, d: Math.sqrt(best) };
  };

  Fig8.prototype.coned = function (x, y) { return this.coneSegs.some(([ax, ay, bx, by]) => U.segDist(x, y, ax, ay, bx, by) < CONE_HIT); };

  Fig8.prototype.start = function () { LR.audio.engineStart(); this.brk.start(); };
  Fig8.prototype.stop = function () { LR.audio.engineStop(); this.brk.stop(); };

  Fig8.prototype.update = function (dt, active) {
    if (this.done === 'success') { this.v = U.approach(this.v, 0, 3 * dt); this.move(dt, 0); LR.audio.engineSet(1400 + this.v * 400, 0.05); return; }
    if (!active) return;
    this.time += dt;
    const tilt = LR.input.tilt;
    // BRAKE slows the bike; once it has got going, braking it below STALL x the old speed stalls the engine = foot down
    const brake = this.brk.read(this.v / SPEED);
    this.v = brake ? Math.max(0, this.v - ui.BRAKE_DEC * dt) : U.approach(this.v, SPEED, 1.8 * ui.FAST * dt);
    if (this.v >= ui.STALL * BASE) this.armed = true;
    if (brake && this.armed && this.v < ui.STALL * BASE) return this.finish('stall');
    this.lean = U.clamp(tilt / 32, -1, 1);
    this.move(dt, this.lean * MAX_TURN);
    // engine: 2nd gear, revs follow speed; a touch of throttle held through the lean
    LR.audio.engineSet(1900 + this.v * 520 + Math.abs(this.lean) * 450 + (brake ? -350 : 0) + Math.sin(this.time * 7) * 40, 0.07);

    // lane check on both tyres
    const [fx, fy, rx, ry] = tyres(this.x, this.y, this.h);
    const dF = laneDist(fx, fy), dR = laneDist(rx, ry), d = Math.max(dF, dR);
    this.hitF = dF > LANE / 2; this.hitR = dR > LANE / 2;
    this.cool -= dt;
    const off = d > LANE / 2;
    if (off && !this.onLine && this.cool <= 0) {
      this.faults++; this.cool = 0.8;
      LR.fx.pop('On the line!', LR.W / 2, LR.H * 0.3, '#ff5a3c', 28); LR.audio.bonk(); LR.vibrate(60);
    }
    this.onLine = off;
    if (this.coned(fx, fy) || this.coned(rx, ry) || this.coned(this.x, this.y)) return this.finish('cone');
    if (d > LANE / 2 + EDGE) return this.finish('grass');   // a tyre past the white edge line = on the grass: immediate fail (owner's request)
    if (this.faults >= 4) return this.finish('faults');

    // progress along the route (only moves forward; can't skip a loop)
    const n = this.pts.length;
    const nr = this.nearest(this.x, this.y, this.idx, Math.min(n, this.idx + 40));
    if (nr.d < LANE) this.idx = nr.i;
    if (this.idx >= n - 60 && this.x > FINISH_X) return this.finish('success');

    this.footT = Math.abs(tilt) > FOOT ? this.footT + dt : 0;
    if (this.footT > 0.35) return this.finish('foot');
    if (this.time * this.k > LIMIT) return this.finish('timeout');
  };

  Fig8.prototype.move = function (dt, turn) {
    this.h += turn * dt * (this.v / BASE);   // the same lean draws the same circle as before, only faster
    this.x += Math.cos(this.h) * this.v * dt;
    this.y += Math.sin(this.h) * this.v * dt;
    const k = Math.min(1, dt * 2.5);
    this.camX += (this.x + Math.cos(this.h) * 2 - this.camX) * k;
    this.camY += (this.y + Math.sin(this.h) * 2 - this.camY) * k;
    this.trailT -= dt;
    if (this.trailT <= 0 && this.v > 0.1) {
      const [fx, fy, rx, ry] = tyres(this.x, this.y, this.h);
      this.trailF.push([fx, fy]); this.trailR.push([rx, ry]); this.trailT = 0.06;
      if (this.trailF.length > 600) { this.trailF.shift(); this.trailR.shift(); }
    }
  };

  function tyres(x, y, h) { const c = Math.cos(h) * AXLE, s = Math.sin(h) * AXLE; return [x + c, y + s, x - c, y - s]; }

  // where both tyres go over the next ~1.2 s if the phone stays at this tilt
  Fig8.prototype.predict = function () {
    let x = this.x, y = this.y, h = this.h;
    const F = [], Rr = [], v = Math.max(this.v, 1), turn = this.lean * MAX_TURN;
    for (let i = 1; i <= 24; i++) {
      h += turn * 0.05 * (v / BASE);
      x += Math.cos(h) * v * 0.05; y += Math.sin(h) * v * 0.05;
      if (i % 3 === 0) { const t = tyres(x, y, h); F.push([t[0], t[1]]); Rr.push([t[2], t[3]]); }
    }
    return { F, R: Rr };
  };

  Fig8.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    let stars = 0, dem = 0, fail = false, reason = '';
    if (kind === 'success') {
      stars = [3, 2, 1, 0][Math.min(3, this.faults)];
      dem = this.faults * 4;
      LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c');
      LR.audio.good();
    } else {
      fail = true; dem = 20; LR.audio.engineStop();
      reason = { stall: 'Braked too slow: engine stalled, foot down', foot: 'Foot down', grass: 'Touched the grass', faults: 'Touched the lines too many times', timeout: 'Over the ' + LIMIT + ' s time limit', cone: 'Hit the cones' }[kind];
      LR.fx.show({ stall: 'STALLED!', cone: 'CONES!', foot: 'FOOT DOWN!', grass: 'ON THE GRASS!', faults: 'TOO MANY!', timeout: 'TIME UP!' }[kind], '#ff5a3c');
      LR.audio.bad(); LR.vibrate([100, 50, 100]);
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Line touches', String(this.faults)], ['Time', Math.min(LIMIT, this.time * this.k).toFixed(1) + ' s (limit ' + LIMIT + ' s)']] };
  };

  Fig8.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc;
    const X = (x) => W / 2 + (x - this.camX) * sc, Y = (y) => H * 0.52 + (y - this.camY) * sc;
    // grass with mowing stripes, as in the Crank Course
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7cc458';
    for (let i = -((this.camY * sc) % 60) - 60; i < H; i += 60) ctx.fillRect(0, i, W, 30);

    // lanes: white edge strokes first, then asphalt on top, so junctions merge cleanly
    const lanes = (w, color) => {
      ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      for (const c of [C1, C2]) { ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), R * sc, 0, Math.PI * 2); ctx.stroke(); }
      // top apron: road from the top road's south edge (plus its white line) northwards
      const ey = Y(TOPY + LANE / 2) + (color === '#e9ecef' ? EDGE * sc : 0);
      if (ey > 0) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, ey); }
      // bottom apron: road from the exit road's north edge (plus its white line) southwards
      const by = Y(EXIT[1][1] - LANE / 2) - (color === '#e9ecef' ? EDGE * sc : 0);
      if (by < H) { ctx.fillStyle = color; ctx.fillRect(0, by, W, H - by); }
      ctx.beginPath(); ctx.moveTo(X(ENTRY[0][0]), Y(ENTRY[0][1])); ctx.lineTo(X(ENTRY[1][0]), Y(ENTRY[1][1] + 0.3)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(EXIT[0][0]), Y(EXIT[0][1] - 0.3)); ctx.lineTo(X(EXIT[1][0]), Y(EXIT[1][1])); ctx.lineTo(X(EXIT[2][0] + 6), Y(EXIT[2][1])); ctx.stroke();
    };
    lanes((LANE + 2 * EDGE) * sc, '#e9ecef');
    lanes(LANE * sc, '#9aa0a8');

    // top road lane markings, as on the circuit map by the Figure 8's entrance (owner's request; paint only, as in the Crank):
    // the thin dashed line between the two westbound lanes along the old top road's north edge (under the cones), and the
    // solid centre line one 2 m lane further north
    {
      const yd = Y(TOPY - LANE / 2), ys = Y(TOPY - LANE / 2 - 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, 0.12 * sc); ctx.lineCap = 'butt';
      ctx.setLineDash([1.8 * sc, 1.4 * sc]); ctx.lineDashOffset = 0;
      ctx.beginPath(); ctx.moveTo(X(-30), yd); ctx.lineTo(X(30), yd); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X(-30), ys); ctx.lineTo(X(30), ys); ctx.stroke();
    }
    // direction chevrons along the route
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 70; i < this.pts.length - 5; i += 110) {
      const p = this.pts[i], q = this.pts[i + 1];
      ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // start line just under the front of the bike, as in the Crank (owner's request), and chequered finish (bottom right)
    const sx = X(START_X - 0.55);
    ctx.fillStyle = '#fff'; ctx.fillRect(sx - 2.5, Y(TOPY - LANE / 2), 5, LANE * sc);
    ui.text(ctx, 'START', sx, Y(TOPY + LANE / 2) + 16, 16, '#fff');   // below the road: the cones line its top
    for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(X(FINISH_X) - 6, Y(EXIT[2][1] - LANE / 2) + (k * LANE * sc) / 8, 12, (LANE * sc) / 8); }
    ui.text(ctx, 'FINISH', X(FINISH_X), Y(EXIT[2][1] - LANE / 2) - 16, 16, '#fff');   // above the road: the cones line its bottom
    // cones after the lines, so they sit on top of the start and finish lines (owner's request, as in the Crank)
    const cr = ui.coneR(sc);
    for (const [cx, cy] of this.cones) { const a = X(cx), b = Y(cy); if (a > -cr && a < W + cr && b > -cr && b < H + cr) ui.cone(ctx, a, b, cr); }
    // completed route highlight
    ctx.beginPath();
    for (let i = 0; i <= this.idx; i++) { const p = this.pts[i]; i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y)); }
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,216,77,0.75)'; ctx.lineCap = 'round'; ctx.stroke();
    // tyre trails: front white, rear orange
    const trail = (pts, color) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke(); };
    trail(this.trailF, 'rgba(255,255,255,0.55)');
    trail(this.trailR, 'rgba(255,150,40,0.8)');

    // prediction dots (a dot turns red where that tyre would cross the line)
    if (!this.done) {
      const pr = this.predict(), n = pr.F.length + 1;
      const dots = (pts, r, color) => pts.forEach(([x, y], i) => {
        ctx.globalAlpha = 1 - i / n; ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, 7);
        ctx.fillStyle = laneDist(x, y) > LANE / 2 || this.coned(x, y) ? '#ff2d3d' : color; ctx.fill();
      });
      dots(pr.F, 4, '#fff'); dots(pr.R, 4.5, '#ff9628');
      ctx.globalAlpha = 1;
    }

    LR.tester.top(ctx, X(this.testerAt[0]), Y(this.testerAt[1]), sc, X(this.x), Y(this.y));
    LR.bike.top(ctx, X(this.x), Y(this.y), this.h, sc, { lean: this.lean, steer: this.lean * 0.25 });
    // tyre contact markers
    const [tfx, tfy, trx, try_] = tyres(this.x, this.y, this.h);
    ctx.beginPath(); ctx.arc(X(trx), Y(try_), 5, 0, 7); ctx.fillStyle = this.hitR ? '#ff2d3d' : '#ff9628'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(tfx), Y(tfy), 5, 0, 7); ctx.fillStyle = this.hitF ? '#ff2d3d' : '#fff'; ctx.fill(); ctx.stroke();
    if (this.onLine) { ctx.beginPath(); ctx.arc(X(this.x), Y(this.y), 0.9 * sc, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = '#ff5a3c'; ctx.stroke(); }

    // mini-map of the whole 8 (top-right) so you can see where you are
    this.drawMap(ctx, W - 78, LR.safeTop + 66, 68);

    const tt = this.time * this.k;
    ui.topBar(ctx, LR.num('figure8'), 'Figure 8', tt.toFixed(1) + ' / ' + LIMIT + 's');
    if (!this.done && tt > LIMIT * 0.8) ui.text(ctx, 'HURRY!', LR.W / 2, LR.safeTop + 82, 22, '#ff5a3c');
    ui.tiltMeter(ctx, W / 2, H - 46, LR.input.tilt, FOOT);
    this.brk.draw(ctx);
    if (this.brk.on && !this.done && this.v < (ui.STALL + 0.12) * BASE) ui.text(ctx, 'Too slow: let go!', W / 2, H - 150, 20, '#ff5a3c');
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(W - 70 + i * 22, H - 46, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < this.faults ? '#ff5a3c' : 'rgba(255,255,255,0.7)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ui.plain(ctx, 'TOUCHES', W - 48, H - 26, 11, ui.INK, 'center', 800);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 150);
  };

  Fig8.prototype.drawMap = function (ctx, x, y, w) {
    const s = w / (4 * R + 4), h = (2 * R + 10) * s, ox = x + w / 2, oy = y + (R + 5.2) * s;
    ctx.save();
    ui.rr(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fillStyle = 'rgba(255,248,231,0.9)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); this.pts.forEach((p, i) => (i ? ctx.lineTo(ox + p.x * s, oy + p.y * s) : ctx.moveTo(ox + p.x * s, oy + p.y * s)));
    ctx.lineWidth = 3; ctx.strokeStyle = '#9aa0a8'; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= this.idx; i++) { const p = this.pts[i]; i ? ctx.lineTo(ox + p.x * s, oy + p.y * s) : ctx.moveTo(ox + p.x * s, oy + p.y * s); }
    ctx.strokeStyle = '#ffb400'; ctx.stroke();
    ctx.beginPath(); ctx.arc(ox + this.x * s, oy + this.y * s, 4, 0, 7); ctx.fillStyle = '#ff5a3c'; ctx.fill();
    ctx.restore();
  };
})();
