/* 4. Plank — Gyro Tightrope. The bike is an unstable balance (inverted pendulum) hit by
   random gusts and wobbles, so leaving the phone flat on a table WILL fall over.
   Tilt to counter-balance; drifting lean also steers you off the 30 cm plank. */
(function () {
  const U = LR.util, ui = LR.ui;
  const LEN = 15, HALF = 0.15;
  let SPEED, K_FALL, GUST; // set per licence class in create()
  // dynamics (tuned in tools/sim-plank.js)
  const K_CTRL = 5.5, DAMP = 2.2, FALL_ANGLE = 0.45, DRIFT = 0.45;

  LR.games.plank = {
    id: 'plank', num: 4, title: 'Plank', icon: '🪵', controls: 'tilt',
    tip: "Tilt to stay balanced!", demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => { const p = LR.P('plank'); SPEED = p.speed; K_FALL = p.fall; GUST = p.gust; return new Plank(); },
  };

  function Plank() {
    Object.assign(this, { phi: 0, om: 0, x: 0, dist: 0, time: 0, gustT: 1.2, gust: 0, gustDir: 0, absSum: 0, n: 0,
      done: null, finished: false, wobble: 0, streaks: [], fallT: 0 });
  }

  Plank.prototype.layout = function () {};
  Plank.prototype.start = function () { LR.audio.engineStart(); };
  Plank.prototype.stop = function () { LR.audio.engineStop(); };

  Plank.prototype.update = function (dt, active) {
    // wind streak particles
    for (const s of this.streaks) { s.x += s.vx * dt; s.t += dt; }
    this.streaks = this.streaks.filter((s) => s.t < 0.8);

    if (this.done === 'success') { this.dist += SPEED * dt; LR.audio.engineSet(3200, 0.07); return; }
    if (this.done) { // falling over animation
      this.fallT += dt;
      this.om += Math.sign(this.phi || 1) * 6 * dt; this.phi = U.clamp(this.phi + this.om * dt, -1.3, 1.3);
      return;
    }
    if (!active) return;
    this.time += dt;

    // random disturbances: gusts + continuous wobble
    this.gustT -= dt;
    if (this.gustT <= 0) {
      this.gustDir = Math.random() < 0.5 ? -1 : 1;
      this.gust = 0.45;
      this.gustT = U.rand(1.1, 2.3);
      this.om += this.gustDir * U.rand(0.22, 0.42) * GUST;
      LR.audio.wind(this.gustDir, GUST);
      LR.fx.pop(this.gustDir > 0 ? 'Gust →' : '← Gust', LR.W / 2 + this.gustDir * 60, LR.H * 0.36, '#ffffff', 22);
      for (let i = 0; i < 6; i++) this.streaks.push({ x: this.gustDir > 0 ? -40 : LR.W + 40, y: U.rand(LR.H * 0.3, LR.H * 0.75), vx: this.gustDir * U.rand(600, 900), t: 0 });
    }
    this.gust = Math.max(0, this.gust - dt);

    // dynamics (sub-stepped for stability)
    const steps = 4, h = dt / steps, ctrl = U.deg(U.clamp(LR.input.tilt, -45, 45));
    for (let i = 0; i < steps; i++) {
      const acc = K_FALL * Math.sin(this.phi) + K_CTRL * ctrl - DAMP * this.om + this.gustDir * this.gust * 1.6 * GUST + U.randn() * 1.1;
      this.om += acc * h;
      this.phi += this.om * h;
      this.x += SPEED * Math.sin(this.phi) * DRIFT * h;
    }
    this.dist += SPEED * dt;
    // engine note strains with the wobble (rider blipping the throttle to stay up)
    LR.audio.engineSet(2100 + Math.abs(this.phi) * 4200 + this.gust * 900 + Math.sin(this.time * 9) * 60, 0.07);
    this.absSum += Math.abs(this.phi) * dt; this.n += dt;
    this.wobble = Math.abs(this.phi);

    if (Math.abs(this.phi) > FALL_ANGLE) return this.finish('fall');
    if (Math.abs(this.x) > HALF) return this.finish('off');
    if (this.dist >= LEN) return this.finish('success');
  };

  Plank.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    const avg = this.n ? this.absSum / this.n : 0;
    const avgDeg = (avg * 180) / Math.PI;
    let stars = 0, dem = 0, fail = false, reason = '';
    if (kind === 'success') {
      stars = avgDeg < 4 ? 3 : avgDeg < 8 ? 2 : 1;
      dem = [0, 4, 2, 0][stars];
      LR.fx.show(['', 'OK!', 'GREAT!', 'PERFECT!'][stars], '#ffd84d', this.time.toFixed(1) + ' s on the plank'); LR.audio.good();
    } else {
      fail = true; dem = 20;
      LR.audio.engineStop(); LR.audio.bonk();
      reason = kind === 'fall' ? 'Foot down on the plank' : 'Rode off the plank';
      LR.fx.show(kind === 'fall' ? 'FOOT DOWN!' : 'OFF THE PLANK!', '#ff5a3c'); LR.audio.bad(); LR.vibrate([120, 60, 120]);
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Distance', Math.min(LEN, this.dist).toFixed(1) + ' / 15 m'], ['Time on plank', this.time.toFixed(1) + ' s'], ['Avg lean', avgDeg.toFixed(1) + '°']] };
  };

  Plank.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, hz = H * 0.3, nearY = H * 0.86;
    // sky + ground
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#7fd3ff'); g.addColorStop(1, '#d9f3ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz);
    ctx.fillStyle = '#a9e39a'; ctx.beginPath(); ctx.moveTo(0, hz);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, hz - 18 - 12 * Math.sin(x / 50));
    ctx.lineTo(W, hz); ctx.fill();
    ctx.fillStyle = '#5f6672'; ctx.fillRect(0, hz, W, H - hz);

    // perspective helper: d metres ahead -> scale factor
    const Z0 = 2.2;
    const f = (d) => Z0 / (Z0 + Math.max(d, -1.5));
    const yAt = (d) => hz + (nearY - hz) * f(d);
    const pxm = W * 0.9; // px per metre at d=0
    const xAt = (d, lat) => W / 2 + (lat - this.x) * pxm * f(d) * 0.55;

    // ground stripes for speed sense
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (let k = 0; k < 30; k++) {
      const d = k * 1.0 - (this.dist % 1.0);
      const y = yAt(d); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // plank: from d = -dist (start) to d = LEN - dist (end)
    const d0 = Math.max(-1.4, -this.dist), d1 = LEN - this.dist;
    if (d1 > -1.4) {
      const side = 0.1; // plank height illusion
      ctx.beginPath();
      ctx.moveTo(xAt(d0, -HALF), yAt(d0)); ctx.lineTo(xAt(d1, -HALF), yAt(d1));
      ctx.lineTo(xAt(d1, HALF), yAt(d1)); ctx.lineTo(xAt(d0, HALF), yAt(d0)); ctx.closePath();
      ctx.fillStyle = '#d99a52'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(xAt(d0, HALF), yAt(d0)); ctx.lineTo(xAt(d1, HALF), yAt(d1));
      ctx.lineTo(xAt(d1, HALF), yAt(d1) + side * pxm * f(d1) * 0.5); ctx.lineTo(xAt(d0, HALF), yAt(d0) + side * pxm * f(d0) * 0.5); ctx.closePath();
      ctx.fillStyle = '#a86b2d'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(xAt(d0, -HALF), yAt(d0)); ctx.lineTo(xAt(d1, -HALF), yAt(d1));
      ctx.lineTo(xAt(d1, -HALF), yAt(d1) + side * pxm * f(d1) * 0.5); ctx.lineTo(xAt(d0, -HALF), yAt(d0) + side * pxm * f(d0) * 0.5); ctx.closePath();
      ctx.fill();
      // wood grain lines
      ctx.strokeStyle = 'rgba(120,70,20,0.35)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 16; k++) {
        const d = k - (this.dist % 1);
        if (d < d0 || d > d1) continue;
        ctx.beginPath(); ctx.moveTo(xAt(d, -HALF), yAt(d)); ctx.lineTo(xAt(d, HALF), yAt(d)); ctx.stroke();
      }
      // end flag line
      if (d1 < 14) { ctx.fillStyle = '#fff'; ctx.fillRect(xAt(d1, -HALF), yAt(d1) - 2, xAt(d1, HALF) - xAt(d1, -HALF), 4); }
    }
    // wind streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const s of this.streaks) { ctx.globalAlpha = 1 - s.t / 0.8; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - Math.sign(s.vx) * 60, s.y); ctx.stroke(); }
    ctx.globalAlpha = 1;

    // bike from behind
    LR.bike.rear(ctx, W / 2, nearY, this.phi, Math.min(W * 0.38, H * 0.2));

    // HUD
    const barB = ui.topBar(ctx, LR.num('plank'), 'Plank', this.time.toFixed(1) + 's');
    this.drawLevel(ctx, W / 2, barB + 34);
    // progress strip
    const px = W - 24, py0 = barB + 70, py1 = H * 0.8;
    ui.rr(ctx, px - 7, py0, 14, py1 - py0, 7); ctx.fillStyle = 'rgba(255,248,231,0.85)'; ctx.fill();
    const pr = U.clamp(this.dist / LEN, 0, 1);
    ui.rr(ctx, px - 7, py1 - (py1 - py0) * pr, 14, (py1 - py0) * pr, 7); ctx.fillStyle = '#d99a52'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ui.rr(ctx, px - 7, py0, 14, py1 - py0, 7); ctx.stroke();
    ui.text(ctx, Math.min(LEN, this.dist).toFixed(0) + 'm', px - 4, py1 + 18, 15, '#fff', 'right');
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 40);
  };

  Plank.prototype.drawLevel = function (ctx, x, y) {
    const w = Math.min(260, LR.W - 80), h = 30;
    ctx.save();
    ui.rr(ctx, x - w / 2, y - h / 2, w, h, 15); ctx.fillStyle = '#c9f0c0'; ctx.fill();
    // danger ends
    ctx.save(); ui.rr(ctx, x - w / 2, y - h / 2, w, h, 15); ctx.clip();
    ctx.fillStyle = '#ffb0a0'; ctx.fillRect(x - w / 2, y - h / 2, w * 0.15, h); ctx.fillRect(x + w / 2 - w * 0.15, y - h / 2, w * 0.15, h);
    ctx.restore();
    ui.rr(ctx, x - w / 2, y - h / 2, w, h, 15); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 16, y - h / 2); ctx.lineTo(x - 16, y + h / 2); ctx.moveTo(x + 16, y - h / 2); ctx.lineTo(x + 16, y + h / 2);
    ctx.lineWidth = 2; ctx.stroke();
    const bx = x + U.clamp(this.phi / FALL_ANGLE, -1, 1) * (w / 2 - 14);
    ctx.beginPath(); ctx.arc(bx, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = Math.abs(this.phi) > FALL_ANGLE * 0.7 ? '#ff5a3c' : '#ffffff'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    ui.plain(ctx, 'BALANCE', x, y + 26, 12, ui.INK, 'center', 800);
  };
})();
