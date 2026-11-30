/* 3. Crank Course — Rear Wheel Tracking.
   Bicycle-model physics: the rear tyre cuts inside the front. Dotted lines preview where
   each tyre will go. Clear 4 right-angle corners without either tyre touching the kerb. */
(function () {
  const U = LR.util, ui = LR.ui;
  const L = 1.38, LANE = 2.3, SPEED = 1.6, MAX_STEER = U.deg(38), FOOT = 46;
  const PATH = [[0, 2.5], [0, -5], [4.2, -5], [4.2, -10], [0, -10], [0, -18]];
  const FINISH_Y = -15.5;

  LR.games.crank = {
    id: 'crank', num: 3, title: 'Crank Course', icon: '⤴️', controls: 'tilt',
    howto: [
      ['📱', '<b>Tilt</b> to steer through the tight right-angle lane.'],
      ['🟠', 'Your <b>rear tyre</b> (orange dots) cuts inside the front (white dots). Go wide before each corner!'],
      ['🚧', 'Either tyre touching the kerb is a fault. 3 touches = fail.'],
    ],
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => new Crank(),
  };

  function Crank() {
    this.rects = [];
    for (let i = 0; i < PATH.length - 1; i++) {
      const [ax, ay] = PATH[i], [bx, by] = PATH[i + 1];
      this.rects.push({ x0: Math.min(ax, bx) - LANE / 2, y0: Math.min(ay, by) - LANE / 2, x1: Math.max(ax, bx) + LANE / 2, y1: Math.max(ay, by) + LANE / 2 });
    }
    Object.assign(this, { rx: 0, ry: 1.4, th: -Math.PI / 2, d: 0, v: 0, time: 0, touches: 0, cool: 0, hitF: false, hitR: false,
      footT: 0, trailF: [], trailR: [], trailT: 0, done: null, finished: false, camY: 0 });
    this.camY = this.ry - 0.69;
    this.layout();
  }

  Crank.prototype.layout = function () { this.sc = LR.W / 7.6; };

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

  Crank.prototype.front = function () { return [this.rx + Math.cos(this.th) * L, this.ry + Math.sin(this.th) * L]; };

  Crank.prototype.update = function (dt, active) {
    const target = this.done === 'success' ? 0 : U.clamp(LR.input.tilt / 30, -1, 1) * MAX_STEER;
    if (this.done && this.done !== 'success') return;
    if (!active && !this.done) return;
    if (!this.done) this.time += dt;
    this.d = U.approach(this.d, target, 3.2 * dt);
    this.v = U.approach(this.v, SPEED, 1.5 * dt);
    this.step(dt);
    this.camY += (this.ry - 0.69 + Math.sin(this.th) * 0 - this.camY) * Math.min(1, dt * 3);
    if (this.done) return;

    // kerb checks
    const [fx, fy] = this.front();
    const dF = this.depth(fx, fy), dR = this.depth(this.rx, this.ry);
    this.cool -= dt;
    const hitF = dF > 0, hitR = dR > 0;
    if ((hitF && !this.hitF) || (hitR && !this.hitR)) {
      if (this.cool <= 0) {
        this.touches++; this.cool = 0.9;
        LR.fx.pop(hitR && !hitF ? 'Rear tyre hit kerb!' : 'Kerb!', LR.W / 2, LR.H * 0.3, '#ff5a3c', 26);
        LR.audio.bonk(); LR.vibrate(70);
      }
    }
    this.hitF = hitF; this.hitR = hitR;
    if (Math.max(dF, dR) > 0.8) return this.finish('out');
    if (this.touches >= 3) return this.finish('touches');
    if ((this.ry + fy) / 2 < FINISH_Y) return this.finish('success');

    this.footT = Math.abs(LR.input.tilt) > FOOT ? this.footT + dt : 0;
    if (this.footT > 0.35) return this.finish('foot');
    if (this.time > 45) return this.finish('timeout');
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
      fail = true; dem = 20;
      reason = { out: 'Rode over the kerb', touches: 'Touched the kerb 3 times', foot: 'Foot down', timeout: 'Ran out of time' }[kind];
      LR.fx.show({ out: 'OFF COURSE!', touches: 'KERB x3!', foot: 'FOOT DOWN!', timeout: 'TIME UP!' }[kind], '#ff5a3c');
      LR.audio.bad(); LR.vibrate([100, 50, 100]);
    }
    this.result = { stars, demerits: dem, fail, reason, stats: [['Kerb touches', String(this.touches)], ['Time', this.time.toFixed(1) + ' s']] };
  };

  Crank.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc;
    const X = (x) => W / 2 + (x - 2.1) * sc, Y = (y) => H * 0.64 + (y - this.camY) * sc;
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7cc458';
    for (let i = -((this.camY * sc) % 60) - 60; i < H; i += 60) ctx.fillRect(0, i, W, 30);

    // kerbs: stroke every rect (red/white), then fill lane over the inner halves
    ctx.lineJoin = 'miter';
    for (const pass of [0, 1]) {
      for (const r of this.rects) {
        ctx.beginPath(); ctx.rect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc);
        ctx.lineWidth = 0.5 * sc;
        if (pass === 0) { ctx.setLineDash([]); ctx.strokeStyle = '#e8473f'; }
        else { ctx.setLineDash([0.3 * sc, 0.3 * sc]); ctx.strokeStyle = '#ffffff'; }
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    for (const r of this.rects) { ctx.fillStyle = '#666d79'; ctx.fillRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc); }
    // start & finish lines
    ctx.fillStyle = '#fff'; ctx.fillRect(X(-LANE / 2), Y(0.6), LANE * sc, 5);
    for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(X(-LANE / 2) + (k * LANE * sc) / 8, Y(FINISH_Y) - 6, (LANE * sc) / 8, 12); }
    ui.text(ctx, 'FINISH', X(0), Y(FINISH_Y) - 22, 18, '#fff');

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
        ctx.fillStyle = this.inside(x, y) ? '#ff9628' : '#ff2d3d'; ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    const [fx, fy] = this.front();
    const mx = (this.rx + fx) / 2, my = (this.ry + fy) / 2;
    LR.bike.top(ctx, X(mx), Y(my), this.th, sc, { steer: this.d, lean: this.d / MAX_STEER });
    // tyre contact markers
    ctx.beginPath(); ctx.arc(X(this.rx), Y(this.ry), 5, 0, 7); ctx.fillStyle = this.hitR ? '#ff2d3d' : '#ff9628'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(fx), Y(fy), 5, 0, 7); ctx.fillStyle = this.hitF ? '#ff2d3d' : '#fff'; ctx.fill(); ctx.stroke();

    ui.topBar(ctx, 3, 'Crank Course', this.time.toFixed(1) + 's');
    ui.tiltMeter(ctx, W / 2, H - 46, LR.input.tilt, FOOT);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(W - 70 + i * 22, H - 46, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < this.touches ? '#ff5a3c' : 'rgba(255,255,255,0.7)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ui.plain(ctx, 'KERB', W - 48, H - 26, 11, ui.INK, 'center', 800);
    // legend
    ctx.save(); ui.rr(ctx, 10, H - 82, 112, 60, 12); ctx.fillStyle = 'rgba(255,248,231,0.9)'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(24, H - 64, 5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, 'Front tyre', 34, H - 64, 13, ui.INK, 'left', 800);
    ctx.beginPath(); ctx.arc(24, H - 40, 5, 0, 7); ctx.fillStyle = '#ff9628'; ctx.fill(); ctx.stroke();
    ui.plain(ctx, 'Rear tyre', 34, H - 40, 13, ui.INK, 'left', 800);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 120);
  };
})();
