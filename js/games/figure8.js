/* 2. Figure 8 — Tilt to Steer. Bike rolls at a steady speed; tilt the phone to lean/steer.
   Stay inside the painted lane for one full figure 8. Over-tilting = foot down. */
(function () {
  const U = LR.util, ui = LR.ui;
  const R = 3.2, LANE = 1.8, SPEED = 2.6, MAX_TURN = 1.6, FOOT = 46;

  LR.games.figure8 = {
    id: 'figure8', num: 2, title: 'Figure 8', icon: '♾️', controls: 'tilt',
    howto: [
      ['📱', 'Hold your phone like a handlebar. <b>Tilt</b> left/right to lean and steer.'],
      ['〰️', 'Ride one full figure 8 without touching the lines.'],
      ['🦶', 'Tilt too far and your foot goes down. That\'s a fail!'],
    ],
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => new Fig8(),
  };

  function Fig8() {
    // centreline: bottom circle (left half) -> top circle (full) -> bottom circle (right half)
    const pts = [];
    for (let a = 90; a < 270; a += 1) pts.push(onC(0, R, a));
    for (let a = 90; a > -270; a -= 1) pts.push(onC(0, -R, a));
    for (let a = 270; a <= 450; a += 1) pts.push(onC(0, R, a));
    this.pts = pts;
    Object.assign(this, { x: 0, y: 2 * R, h: Math.PI, v: 0, idx: 0, faults: 0, onLine: false, cool: 0, footT: 0,
      time: 0, trail: [], trailT: 0, finished: false, done: null, lean: 0 });
    this.layout();
  }
  function onC(cx, cy, aDeg) { const a = U.deg(aDeg); return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }; }

  Fig8.prototype.layout = function () {
    const W = LR.W, H = LR.H, top = LR.safeTop + 64;
    this.sc = Math.min((H - top - 140) / (4 * R + LANE + 0.8), (W - 20) / (2 * R + LANE + 0.6));
    this.ox = W / 2; this.oy = top + 10 + (H - top - 140) / 2;
  };

  Fig8.prototype.nearest = function (x, y, from, to) {
    let best = 1e9, bi = from;
    for (let i = from; i < to; i++) {
      const p = this.pts[i], d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < best) { best = d; bi = i; }
    }
    return { i: bi, d: Math.sqrt(best) };
  };

  Fig8.prototype.update = function (dt, active) {
    if (this.done === 'success') { this.v = U.approach(this.v, 0, 3 * dt); this.move(dt, 0); return; }
    if (!active) return;
    this.time += dt;
    const tilt = LR.input.tilt;
    this.v = U.approach(this.v, SPEED, 1.8 * dt);
    this.lean = U.clamp(tilt / 32, -1, 1);
    this.move(dt, this.lean * MAX_TURN);

    // lane check on both tyres
    const n = this.pts.length;
    const fx = this.x + Math.cos(this.h) * 0.69, fy = this.y + Math.sin(this.h) * 0.69;
    const rx = this.x - Math.cos(this.h) * 0.69, ry = this.y - Math.sin(this.h) * 0.69;
    const d = Math.max(this.nearest(fx, fy, 0, n).d, this.nearest(rx, ry, 0, n).d);
    this.cool -= dt;
    const off = d > LANE / 2;
    if (off && !this.onLine && this.cool <= 0) {
      this.faults++; this.cool = 0.8;
      LR.fx.pop('On the line!', LR.W / 2, LR.H * 0.3, '#ff5a3c', 28); LR.audio.bonk(); LR.vibrate(60);
    }
    this.onLine = off;
    if (d > LANE / 2 + 1.0) return this.finish('out');
    if (this.faults >= 4) return this.finish('faults');

    // progress
    const nr = this.nearest(this.x, this.y, this.idx, Math.min(n, this.idx + 40));
    if (nr.d < LANE) this.idx = nr.i;
    if (this.idx >= n - 4) return this.finish('success');

    // foot down
    this.footT = Math.abs(tilt) > FOOT ? this.footT + dt : 0;
    if (this.footT > 0.35) return this.finish('foot');
    if (this.time > 40) return this.finish('timeout');
  };

  Fig8.prototype.move = function (dt, turn) {
    this.h += turn * dt * (this.v / SPEED);
    this.x += Math.cos(this.h) * this.v * dt;
    this.y += Math.sin(this.h) * this.v * dt;
    this.trailT -= dt;
    if (this.trailT <= 0 && this.v > 0.1) { this.trail.push([this.x, this.y]); this.trailT = 0.06; if (this.trail.length > 400) this.trail.shift(); }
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
      fail = true; dem = 20;
      reason = { foot: 'Foot down', out: 'Rode out of the course', faults: 'Touched the lines too many times', timeout: 'Ran out of time' }[kind];
      LR.fx.show({ foot: 'FOOT DOWN!', out: 'OFF COURSE!', faults: 'TOO MANY!', timeout: 'TIME UP!' }[kind], '#ff5a3c');
      LR.audio.bad(); LR.vibrate([100, 50, 100]);
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Line touches', String(this.faults)], ['Time', this.time.toFixed(1) + ' s']] };
  };

  Fig8.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc, ox = this.ox, oy = this.oy;
    const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
    // grass with mowing stripes
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7cc458';
    for (let i = 0; i < W; i += 60) ctx.fillRect(i, 0, 30, H);
    // asphalt pad
    const pw = (2 * R + LANE + 1.2) * sc, ph = (4 * R + LANE + 1.2) * sc;
    ui.rr(ctx, ox - pw / 2, oy - ph / 2, pw, ph, 24);
    ctx.fillStyle = '#646b77'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#4b515b'; ctx.stroke();
    // lane surface
    ctx.beginPath(); this.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
    ctx.lineWidth = LANE * sc; ctx.strokeStyle = '#737b88'; ctx.stroke();
    // painted boundaries, open where the two loops cross
    ctx.lineWidth = Math.max(3, 0.1 * sc); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
    for (const [cy, oyc] of [[-R, R], [R, -R]]) {
      for (const rr of [R - LANE / 2, R + LANE / 2]) {
        ctx.beginPath(); let pen = false;
        for (let a = 0; a <= 360; a += 2) {
          const px = rr * Math.cos(U.deg(a)), py = cy + rr * Math.sin(U.deg(a));
          const dOther = Math.hypot(px, py - oyc);
          const hidden = dOther > R - LANE / 2 + 0.02 && dOther < R + LANE / 2 - 0.02;
          if (hidden) { pen = false; continue; }
          if (!pen) { ctx.moveTo(X(px), Y(py)); pen = true; } else ctx.lineTo(X(px), Y(py));
        }
        ctx.stroke();
      }
    }
    // direction chevrons
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 60; i < this.pts.length; i += 120) {
      const p = this.pts[i], q = this.pts[i + 1];
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // start/finish block
    const s0 = this.pts[0];
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 6; k++) ctx.fillRect(X(s0.x) - 3, Y(s0.y) - (LANE / 2) * sc + (k * LANE * sc) / 6, 6, (LANE * sc) / 12);
    // progress ghost (completed path)
    ctx.beginPath();
    for (let i = 0; i <= this.idx; i++) { const p = this.pts[i]; i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y)); }
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,216,77,0.7)'; ctx.stroke();
    // tyre trail
    ctx.beginPath(); this.trail.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(30,30,30,0.35)'; ctx.stroke();

    LR.bike.top(ctx, X(this.x), Y(this.y), this.h, sc, { lean: this.lean, steer: this.lean * 0.25 });
    if (this.onLine) { ctx.beginPath(); ctx.arc(X(this.x), Y(this.y), 0.9 * sc, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = '#ff5a3c'; ctx.stroke(); }

    const pct = Math.round((this.idx / (this.pts.length - 1)) * 100);
    ui.topBar(ctx, 2, 'Figure 8', pct + '%  ·  ' + this.time.toFixed(1) + 's');
    ui.tiltMeter(ctx, W / 2, H - 46, LR.input.tilt, FOOT);
    // fault pips
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(W - 70 + i * 22, H - 46, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < this.faults ? '#ff5a3c' : 'rgba(255,255,255,0.7)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ui.plain(ctx, 'TOUCHES', W - 48, H - 26, 11, ui.INK, 'center', 800);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 120);
  };
})();
