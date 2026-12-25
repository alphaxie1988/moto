/* 3. Crank Course — Rear Wheel Tracking.
   Bicycle-model physics: the rear tyre cuts inside the front. Dotted lines preview where
   each tyre will go. Layout follows the real test-centre crank (aerial photo from the owner):
   start on the bottom road heading east → LEFT up channel 1 → RIGHT along the middle channel →
   LEFT up channel 2 → LEFT onto the top road → finish (heading west). The start road is a wide paved apron closed
   off by cones on its south side and east end (owner's request): hitting a cone ends the run.
   It runs 50% faster than it first did, with a BRAKE button (owner's request): braking the bike below 80% of its old
   speed stalls the engine, which counts as a foot down. */
(function () {
  const U = LR.util, ui = LR.ui;
  const MAX_STEER = U.deg(38), FOOT = 46;
  let L, LANE, SPEED, BASE, SLACK; // set per licence class in create(); BASE = the class's old speed, SPEED = 50% faster
  // owner's request, every class: top speed x1.3 and the test clock runs 1.3x faster (the stall point stays at STALL x the old speed)
  const TOP_SPEED = 1.3, CLOCK = 1.3;
  // centreline in metres (x east, y south); straights ~0.28x of the photo (owner asked for half of the first version)
  const X1 = 2.5, X2 = 8, YM = -5.25, YT = -11, FINISH_X = 5.8, LIMIT = 6;
  const PATH = [[-2.5, 0], [X1, 0], [X1, YM], [X2, YM], [X2, YT], [3.5, YT]];
  // the start road and the top road are wide paved aprons (owner's request), closed off by cones: the start one along
  // its south side and east end, the top one along the old top road's north edge. Hitting a cone ends the run.
  // A stop line (paint only) crosses channel 2 just before the top road.
  const EDGE = 0.15;   // painted white edge line (m), as in the Figure 8; a tyre on it is a line touch
  const CONE_Y = 3.02, CONE_X = 5.72, CONE_GAP = 0.7, CONE_HIT = 0.34;   // rows moved 2 cm out when the cones grew 10%, so the room to ride is the same

  LR.games.crank = {
    id: 'crank', num: 3, title: 'Crank Course', icon: '⤴️', controls: 'tilt',
    tip: "Tilt! Go wide at the corners!", demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag), Space = brake',
    create: () => { const p = LR.P('crank'); L = p.L; LANE = p.lane; BASE = p.speed; SPEED = BASE * ui.FAST * TOP_SPEED; SLACK = p.slack || 1.2; return new Crank(); },
  };

  function Crank() {
    this.rects = [];
    const segs = [];
    for (let i = 1; i < PATH.length - 2; i++) segs.push([PATH[i], PATH[i + 1]]);   // the first and last legs are part of the aprons
    this.rects.push({ x0: -20, y0: -LANE / 2, x1: 20, y1: 12 });         // start apron: edge line only along its north edge (the rest is off screen)
    this.rects.push({ x0: -20, y0: YT - 30, x1: 20, y1: YT + LANE / 2 }); // top apron: edge line only along its south edge
    const topY = YT - LANE / 2 - 0.12;
    this.coneSegs = [[-14, CONE_Y, CONE_X, CONE_Y], [CONE_X, -LANE / 2 + 0.37, CONE_X, CONE_Y],
      [FINISH_X, topY, X2 + 8, topY]];   // the top row starts at the finish line (owner: no cones past it)
    this.cones = ui.coneLine(this.coneSegs, CONE_GAP);
    for (const [[ax, ay], [bx, by]] of segs) {
      this.rects.push({ x0: Math.min(ax, bx) - LANE / 2, y0: Math.min(ay, by) - LANE / 2, x1: Math.max(ax, bx) + LANE / 2, y1: Math.max(ay, by) + LANE / 2 });
    }
    // "slow motion" test clock: a clean run reads ~LIMIT/SLACK seconds
    const len = (X1 - (-1.6 + L)) + -YM + (X2 - X1) + (YM - YT) + (X2 - FINISH_X);
    this.k = LIMIT / ((len / BASE + BASE / 3) * SLACK) * CLOCK;   // the clock still reads a clean ride at the old speed as before, so the faster bike has time to spare for braking
    Object.assign(this, { rx: -1.6, ry: 0, th: 0, d: 0, v: 0, time: 0, touches: 0, cool: 0, hitF: false, hitR: false,
      footT: 0, trailF: [], trailR: [], trailT: 0, done: null, finished: false, armed: false });
    this.brk = ui.brakeBtn();
    this.camX = this.rx + 0.69 + 2; this.camY = this.ry;
    // the tester stands where the map's tester does (owner's request): the start heads east, so "ahead" is +x and "left" is -y;
    // moved onto the nearest grass if that lands on the road. With no placed tester: on the grass beside the start.
    const tr = LR.tester.rel('crank');
    this.testerAt = (tr && LR.tester.snap(tr.along, -tr.side, (x, y) => this.depth(x, y) > 0.6)) || [0.6, -LANE / 2 - 0.8];
    this.layout();
  }

  Crank.prototype.layout = function () { this.sc = Math.min(LR.W / 8.5, LR.H / 15); this.brk.layout(); };

  Crank.prototype.inside = function (x, y) {
    for (const r of this.rects) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
    return false;
  };
  Crank.prototype.depth = function (x, y) { // how far outside (approx), 0 if inside
    if (this.inside(x, y)) return 0;
    let best = 1e9;
    for (const r of this.rects) {
      const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
      best = Math.min(best, Math.hypot(dx, dy));
    }
    return best;
  };

  // touching a cone line?
  Crank.prototype.coned = function (x, y) { return this.coneSegs.some(([ax, ay, bx, by]) => U.segDist(x, y, ax, ay, bx, by) < CONE_HIT); };

  Crank.prototype.front = function () { return [this.rx + Math.cos(this.th) * L, this.ry + Math.sin(this.th) * L]; };

  Crank.prototype.start = function () { LR.audio.engineStart(); this.brk.start(); };
  Crank.prototype.stop = function () { LR.audio.engineStop(); this.brk.stop(); };

  Crank.prototype.update = function (dt, active) {
    const target = this.done === 'success' ? 0 : U.clamp(LR.input.tilt / 30, -1, 1) * MAX_STEER;
    if (this.done && this.done !== 'success') return;
    if (!active && !this.done) return;
    if (!this.done) this.time += dt;
    this.d = U.approach(this.d, target, 3.2 * dt);
    // BRAKE slows the bike; once it has got going, braking it below STALL x the old speed stalls the engine = foot down
    const brake = !this.done && this.brk.read(this.v / SPEED);
    this.v = brake ? Math.max(0, this.v - ui.BRAKE_DEC * dt) : U.approach(this.v, SPEED, 1.5 * ui.FAST * dt);
    if (this.v >= ui.STALL * BASE) this.armed = true;
    if (brake && this.armed && this.v < ui.STALL * BASE) return this.finish('stall');
    this.step(dt);
    // engine: 1st gear crawl, clutch feathered; revs rise a little with steering effort, drop off after the finish
    if (this.done === 'success') LR.audio.engineSet(1300, 0.05);
    else LR.audio.engineSet(1800 + this.v * 700 + Math.abs(this.d) * 900 + (brake ? -350 : 0) + Math.sin(this.time * 6) * 50, 0.07);
    // camera follows the bike, looking a little ahead in the riding direction
    const k = Math.min(1, dt * 2.5), [cfx, cfy] = this.front();
    this.camX += ((this.rx + cfx) / 2 + Math.cos(this.th) * 2 - this.camX) * k;
    this.camY += ((this.ry + cfy) / 2 + Math.sin(this.th) * 2 - this.camY) * k;
    if (this.done) return;

    // edge line checks
    const [fx, fy] = this.front();
    const dF = this.depth(fx, fy), dR = this.depth(this.rx, this.ry);
    this.cool -= dt;
    const hitF = dF > 0, hitR = dR > 0;
    if ((hitF && !this.hitF) || (hitR && !this.hitR)) {
      if (this.cool <= 0) {
        this.touches++; this.cool = 0.9;
        LR.fx.pop(hitR && !hitF ? 'Rear tyre on the line!' : 'On the line!', LR.W / 2, LR.H * 0.3, '#ff5a3c', 26);
        LR.audio.bonk(); LR.vibrate(70);
      }
    }
    this.hitF = hitF; this.hitR = hitR;
    if (Math.max(dF, dR) > 0.8) return this.finish('out');
    if (this.coned(fx, fy) || this.coned(this.rx, this.ry) || this.coned((fx + this.rx) / 2, (fy + this.ry) / 2)) return this.finish('cone');
    if (this.touches >= 3) return this.finish('touches');
    if ((this.rx + fx) / 2 < FINISH_X && (this.ry + fy) / 2 < YT + LANE) return this.finish('success');

    this.footT = Math.abs(LR.input.tilt) > FOOT ? this.footT + dt : 0;
    if (this.footT > 0.35) return this.finish('foot');
    if (this.time * this.k > LIMIT) return this.finish('timeout');
  };

  Crank.prototype.step = function (dt) {
    this.th += (this.v / L) * Math.tan(this.d) * dt;
    this.rx += Math.cos(this.th) * this.v * dt;
    this.ry += Math.sin(this.th) * this.v * dt;
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 0.05;
      this.trailR.push([this.rx, this.ry]); this.trailF.push(this.front());
      if (this.trailR.length > 600) { this.trailR.shift(); this.trailF.shift(); }
    }
  };

  Crank.prototype.predict = function () {
    let rx = this.rx, ry = this.ry, th = this.th;
    const F = [], Rr = [], v = Math.max(this.v, 1);
    for (let i = 1; i <= 36; i++) {
      th += (v / L) * Math.tan(this.d) * 0.05;
      rx += Math.cos(th) * v * 0.05; ry += Math.sin(th) * v * 0.05;
      if (i % 3 === 0) { Rr.push([rx, ry]); F.push([rx + Math.cos(th) * L, ry + Math.sin(th) * L]); }
    }
    return { F, R: Rr };
  };

  Crank.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    let stars = 0, dem = 0, fail = false, reason = '';
    if (kind === 'success') {
      stars = [3, 2, 1][this.touches] || 0;
      dem = this.touches * 5;
      LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], '#ffd84d'); LR.audio.good();
    } else {
      fail = true; dem = 20; LR.audio.engineStop();
      reason = { stall: 'Braked too slow: engine stalled, foot down', out: 'Rode off the course', touches: 'Touched the line 3 times', foot: 'Foot down', timeout: 'Over the ' + LIMIT + ' s time limit', cone: 'Hit the cones' }[kind];
      LR.fx.show({ stall: 'STALLED!', out: 'OFF COURSE!', cone: 'CONES!', touches: 'LINE x3!', foot: 'FOOT DOWN!', timeout: 'TIME UP!' }[kind], '#ff5a3c');
      LR.audio.bad(); LR.vibrate([100, 50, 100]);
    }
    this.result = { stars, demerits: dem, fail, reason, stats: [['Line touches', String(this.touches)], ['Time', Math.min(LIMIT, this.time * this.k).toFixed(1) + ' s (limit ' + LIMIT + ' s)']] };
  };

  // mini-map of the whole course (top-right): route, your trail, where you are
  Crank.prototype.drawMap = function (ctx, x, y, w) {
    const minX = -4, maxX = X2 + 3, minY = YT - 2, maxY = 2;
    const s = w / (maxX - minX), h = (maxY - minY) * s, M = (px, py) => [x + (px - minX) * s, y + (py - minY) * s];
    ctx.save();
    ui.rr(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fillStyle = 'rgba(255,248,231,0.9)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); PATH.forEach(([px, py], i) => { const [a, b] = M(px, py); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
    ctx.lineWidth = 5; ctx.strokeStyle = '#9aa0a8'; ctx.lineJoin = 'miter'; ctx.stroke();
    ctx.beginPath(); this.trailR.forEach(([px, py], i) => { const [a, b] = M(px, py); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffb400'; ctx.stroke();
    const [fa, fb] = M(FINISH_X, YT); ctx.fillStyle = '#ff2d3d'; ctx.fillRect(fa - 2, fb - 4, 4, 8);
    const [ba, bb] = M(this.rx, this.ry); ctx.beginPath(); ctx.arc(ba, bb, 3.5, 0, 7); ctx.fillStyle = '#ff5a3c'; ctx.fill();
    ctx.restore();
  };

  Crank.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc;
    const X = (x) => W / 2 + (x - this.camX) * sc, Y = (y) => H * 0.55 + (y - this.camY) * sc;
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7cc458';
    for (let i = -((this.camY * sc) % 60) - 60; i < H; i += 60) ctx.fillRect(0, i, W, 30);

    // painted white edge line just outside every rect, then asphalt on top, as in the Figure 8 (owner's request)
    for (const [e, color] of [[EDGE, '#e9ecef'], [0, '#9aa0a8']]) {
      ctx.fillStyle = color;
      for (const r of this.rects) ctx.fillRect(X(r.x0 - e), Y(r.y0 - e), (r.x1 - r.x0 + 2 * e) * sc, (r.y1 - r.y0 + 2 * e) * sc);
    }
    // stop line across channel 2 (paint only, no rule)
    ctx.fillStyle = '#fff'; ctx.fillRect(X(X2 - LANE / 2), Y(YT + LANE / 2 + 1.2) - 1.5, LANE * sc, 3);
    // top road lane markings, as on the circuit map (owner's request; paint only): the thin dashed line between the two
    // westbound lanes along the old top road's north edge (under the cones), and the solid centre line one 2 m lane further north
    {
      const yd = Y(YT - LANE / 2), ys = Y(YT - LANE / 2 - 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, 0.12 * sc); ctx.lineCap = 'butt';
      ctx.setLineDash([1.8 * sc, 1.4 * sc]); ctx.lineDashOffset = 0;
      ctx.beginPath(); ctx.moveTo(X(-20), yd); ctx.lineTo(X(20), yd); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X(-20), ys); ctx.lineTo(X(20), ys); ctx.stroke();
    }
    // yellow box (paint only, no rule) on the top road where channel 2 joins it, one lane wide, as on the circuit map (owner's request)
    {
      const i = 0.15, x0 = X(X2 - LANE / 2 + i), y0 = Y(YT - LANE / 2 + i), w = (LANE - 2 * i) * sc;
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = Math.max(2, 0.21 * sc); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      ctx.strokeRect(x0, y0, w, w);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0 + w); ctx.moveTo(x0 + w, y0); ctx.lineTo(x0, y0 + w); ctx.stroke();
    }
    // start & finish lines
    // start line (bottom road) and chequered finish across the top road
    ctx.fillStyle = '#fff'; ctx.fillRect(X(-0.4) - 2.5, Y(-LANE / 2), 5, LANE * sc);
    ui.text(ctx, 'START', X(-0.4), Y(LANE / 2) + 16, 16, '#fff');
    for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(X(FINISH_X) - 6, Y(YT - LANE / 2) + (k * LANE * sc) / 8, 12, (LANE * sc) / 8); }
    ui.text(ctx, 'FINISH', X(FINISH_X), Y(YT + LANE / 2) + 18, 18, '#fff');   // below the road: the cones line its top
    // cones closing off the apron (top-down: orange base, white band, orange tip), drawn after the lines so they sit on top of the finish line (owner's request)
    const cr = ui.coneR(sc);
    for (const [cx, cy] of this.cones) { const a = X(cx), b = Y(cy); if (a > -cr && a < W + cr && b > -cr && b < H + cr) ui.cone(ctx, a, b, cr); }

    // trails
    const line = (pts, color, w) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); };
    line(this.trailF, 'rgba(255,255,255,0.55)', 3);
    line(this.trailR, 'rgba(255,150,40,0.8)', 3);

    // prediction dots
    if (!this.done) {
      const pr = this.predict();
      pr.F.forEach(([x, y], i) => { ctx.globalAlpha = 1 - i / 13; ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); });
      pr.R.forEach(([x, y], i) => {
        ctx.globalAlpha = 1 - i / 13; ctx.beginPath(); ctx.arc(X(x), Y(y), 4.5, 0, 7);
        ctx.fillStyle = this.inside(x, y) && !this.coned(x, y) ? '#ff9628' : '#ff2d3d'; ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    const [fx, fy] = this.front();
    const mx = (this.rx + fx) / 2, my = (this.ry + fy) / 2;
    LR.tester.top(ctx, X(this.testerAt[0]), Y(this.testerAt[1]), sc, X(mx), Y(my));
    LR.bike.top(ctx, X(mx), Y(my), this.th, sc, { steer: this.d, lean: this.d / MAX_STEER });
    // tyre contact markers
    ctx.beginPath(); ctx.arc(X(this.rx), Y(this.ry), 5, 0, 7); ctx.fillStyle = this.hitR ? '#ff2d3d' : '#ff9628'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(fx), Y(fy), 5, 0, 7); ctx.fillStyle = this.hitF ? '#ff2d3d' : '#fff'; ctx.fill(); ctx.stroke();

    this.drawMap(ctx, W - 74, LR.safeTop + 66, 64);
    const tt = this.time * this.k;
    ui.topBar(ctx, LR.num('crank'), 'Crank Course', tt.toFixed(1) + ' / ' + LIMIT + 's');
    if (!this.done && tt > LIMIT * 0.8) ui.text(ctx, 'HURRY!', LR.W / 2, LR.safeTop + 82, 22, '#ff5a3c');
    ui.tiltMeter(ctx, W / 2, H - 46, LR.input.tilt, FOOT);
    this.brk.draw(ctx);
    if (this.brk.on && !this.done && this.v < (ui.STALL + 0.12) * BASE) ui.text(ctx, 'Too slow: let go!', W / 2, H - 210, 20, '#ff5a3c');
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(W - 70 + i * 22, H - 46, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < this.touches ? '#ff5a3c' : 'rgba(255,255,255,0.7)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ui.plain(ctx, 'TOUCHES', W - 48, H - 26, 11, ui.INK, 'center', 800);
    // legend
    ctx.save(); ui.rr(ctx, 10, H - 186, 112, 60, 12); ctx.fillStyle = 'rgba(255,248,231,0.9)'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(24, H - 168, 5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, 'Front tyre', 34, H - 168, 13, ui.INK, 'left', 800);
    ctx.beginPath(); ctx.arc(24, H - 144, 5, 0, 7); ctx.fillStyle = '#ff9628'; ctx.fill(); ctx.stroke();
    ui.plain(ctx, 'Rear tyre', 34, H - 144, 13, ui.INK, 'left', 800);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 210);
  };
})();
