/* 1. Slope — Rollback Meter.
   Hold BRAKE (left thumb), ease CLUTCH slider up (right thumb) to the friction point,
   release brake and move off without rolling back or stalling. */
(function () {
  const U = LR.util, ui = LR.ui;
  let THETA, G, STALL_K; // set per licence class in create()
  const S_A = -14, S_B = 3.5, S_C = S_B + 3, S_D = S_C + 10; // slope start / crest (m along slope, 0 = stop line). The crest is close, so the road levels off soon after moving off (owner's request; it was 7 m).
  // Then 3 m of flat and a 10 m downhill at the same angle, then flat again (owner's request; looks only, the test is over by then)

  LR.games.slope = {
    id: 'slope', num: 1, title: 'Slope Start', icon: '⛰️', controls: 'touch',
    tip: "Hold BRAKE, ease the CLUTCH up!", demo: 'clutch',
    keys: 'Desktop: hold Space = brake, ↑/↓ = clutch',
    create: () => { const p = LR.P('slope'); THETA = U.deg(p.theta); G = 9.81 * Math.sin(THETA); STALL_K = p.stall; return new Slope(); },
  };

  function Slope() {
    Object.assign(this, { s: 0, v: 0, c: 0, braked: false, stalled: false, stall: 0, rollMin: 0, time: 0, wheel: 0,
      rpm: 1300, fric: false, buzzT: 0, done: null, finished: false, clutchPtr: null, brake: false, shake: 0 });
    this.layout();
  }

  Slope.prototype.layout = function () {
    const W = LR.W, H = LR.H;
    const r = Math.min(66, W * 0.17);
    this.bb = { x: 24 + r, y: H - 40 - r, r };
    const top = Math.max(H * 0.5, H - 60 - 320);
    this.track = { x: W - 62, y0: H - 70, y1: top };
  };

  Slope.prototype.start = function () { LR.audio.engineStart(); };
  Slope.prototype.stop = function () { LR.audio.engineStop(); };

  Slope.prototype.pointer = function (type, p) {
    const t = this.track;
    if (type === 'down' && p.x > t.x - 80 && p.y > t.y1 - 50 && p.y < t.y0 + 50) this.clutchPtr = p.id;
    if ((type === 'up' || type === 'cancel') && p.id === this.clutchPtr) this.clutchPtr = null;
  };

  Slope.prototype.update = function (dt, active) {
    const I = LR.input;
    this.wheel += (this.v * dt) / 0.3;
    if (this.done === 'success') { // ride away
      this.v = Math.min(this.v + 2.5 * dt, 4); this.s += this.v * dt;
      LR.audio.engineSet(3500 + this.v * 500, 0.08);
      return;
    }
    if (!active) return;
    this.time += dt;

    // brake: any pointer that started on the button and is still roughly on it
    const bb = this.bb;
    let brake = I.keys.has(' ');
    for (const p of I.pointers.values()) {
      if (U.dist(p.sx, p.sy, bb.x, bb.y) < bb.r * 1.35 && U.dist(p.x, p.y, bb.x, bb.y) < bb.r * 1.9) brake = true;
    }
    this.brake = brake;
    if (brake && !this.braked) { this.braked = true; LR.vibrate(20); }

    // clutch
    const t = this.track;
    if (this.clutchPtr != null && I.pointers.has(this.clutchPtr)) {
      const p = I.pointers.get(this.clutchPtr);
      this.c = U.clamp((t.y0 - p.y) / (t.y0 - t.y1), 0, 1);
    }
    if (I.keys.has('ArrowUp')) this.c = Math.min(1, this.c + 0.3 * dt);
    if (I.keys.has('ArrowDown')) this.c = Math.max(0, this.c - 1.2 * dt);

    // physics along the slope
    const drive = this.stalled ? 0 : U.smooth(0.3, 0.72, this.c) * 4.2;
    this.drive = drive;
    let a = drive - G;   // the slope pulls the bike back from GO: no brake = it rolls (owner's request)
    if (brake) {
      if (Math.abs(this.v) < 0.1 && Math.abs(a) < 8) { this.v = 0; a = 0; }
      else a -= Math.sign(this.v) * 8;
    }
    if (Math.abs(this.v) > 0.01) a -= Math.sign(this.v) * 0.1;
    this.v += a * dt;
    this.s += this.v * dt;
    this.rollMin = Math.min(this.rollMin, this.s);

    // friction point feedback
    if (!this.stalled && drive > 1.0 && this.v < 0.4) {
      this.shake = 1;
      this.buzzT -= dt;
      if (this.buzzT <= 0) { LR.vibrate(12); this.buzzT = 0.22; }
      if (!this.fric) { this.fric = true; LR.fx.pop('Friction point!', LR.W / 2, LR.H * 0.42, '#ffd84d', 28); LR.audio.tick(); }
    } else this.shake = Math.max(0, this.shake - dt * 4);

    // stall model: clutch engaged while barely moving bogs the engine
    if (!this.stalled) {
      const load = U.clamp((this.c - 0.62) / 0.38, 0, 1) * U.clamp(1 - this.v / 1.3, 0, 1);
      this.stall = Math.max(0, this.stall + (load > 0 ? load * STALL_K : -0.8) * dt);
      if (this.stall >= 1) {
        this.stalled = true;
        LR.audio.engineStop(); LR.audio.bad(); LR.vibrate([80, 60, 80]);
        return this.finish('stall');
      }
    }
    if (!this.stalled) {
      this.rpm = 1400 + 1800 * Math.min(1, this.c * 3) - drive * 260 * (1 - Math.min(1, this.v / 1.5)) + this.v * 700 - this.stall * 900;
      LR.audio.engineSet(this.rpm, 0.07);
    }

    const rb = -this.rollMin * 100;
    if (rb > 80) return this.finish('rollback');
    if (this.s >= 2.2) return this.finish('success');
    if (this.time > 25) return this.finish('timeout');
  };

  Slope.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    const rb = Math.max(0, Math.round(-this.rollMin * 100));
    let stars = 0, dem = 0, fail = false, reason = '';
    if (kind === 'stall') { dem = 20; reason = 'Engine stalled';   // 20 points (owner's request): over the pass mark on its own
      LR.fx.show('STALLED!', '#ff5a3c'); }
    else if (kind === 'rollback') { dem = 20; fail = true; reason = 'Rolled back too far'; LR.fx.show('ROLLED BACK!', '#ff5a3c'); LR.audio.bad(); }
    else if (kind === 'timeout') { dem = 10; reason = 'Took too long to move off'; LR.fx.show('TOO SLOW!', '#ff5a3c'); LR.audio.bad(); }
    else {
      stars = rb <= 2 ? 3 : rb <= 10 ? 2 : rb <= 30 ? 1 : 0;
      dem = rb <= 2 ? 0 : rb <= 10 ? 3 : rb <= 30 ? 6 : 10;
      LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', rb + ' cm rollback');
      LR.audio.good();
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Rolled back', rb + ' cm'], ['Stalled', kind === 'stall' ? 'Yes' : 'No'], ['Time', this.time.toFixed(1) + ' s']] };
  };

  // slope geometry: u (m along road) -> world (x, y up)
  function P(u) {
    const c = Math.cos(THETA), s = Math.sin(THETA);
    if (u < S_A) return { x: S_A * c + (u - S_A), y: S_A * s };
    if (u > S_D) return { x: S_B * c + (S_C - S_B) + (S_D - S_C) * c + (u - S_D), y: (S_B - (S_D - S_C)) * s };
    if (u > S_C) return { x: S_B * c + (S_C - S_B) + (u - S_C) * c, y: (S_B - (u - S_C)) * s };
    if (u > S_B) return { x: S_B * c + (u - S_B), y: S_B * s };
    return { x: u * c, y: u * s };
  }

  Slope.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = Math.min(W / 4.4, H / 7);
    const camU = Math.max(-0.4, this.s - 0.4);
    const cam = P(camU);
    const ax = W * 0.42, ay = H * 0.55;
    const X = (p) => ax + (p.x - cam.x) * sc, Y = (p) => ay - (p.y - cam.y) * sc;

    // sky
    if (ui.sky(ctx, 0, 0, W, H, '#7fd3ff', '#e4f7ff', W * 0.82, H * 0.2)) { /* night: stars and the moon instead of the sun */ }
    else if (!LR.weather.rain) {   // no sun on a wet day either
      ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.2, 34, 0, Math.PI * 2); ctx.fill();
    }
    // far hills (parallax)
    ctx.fillStyle = ui.atNight('#a9e39a', '#3f6a55');
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.5 - 40 * Math.sin(x / 90 + camU * 0.05));
    ctx.lineTo(W, H); ctx.fill();

    // ground
    const pts = [-40, S_A, S_B, S_C, S_D, 60].map(P);
    ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
    pts.forEach((p) => ctx.lineTo(X(p), Y(p)));
    ctx.lineTo(X(pts[pts.length - 1]), H + 10); ctx.lineTo(X(pts[0]), H + 10); ctx.closePath();
    ctx.fillStyle = ui.atNight('#7cc95d', '#467a4a'); ctx.fill();
    // road band
    ctx.save();
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
    ctx.lineWidth = 0.5 * sc; ctx.strokeStyle = '#5d6470'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p) - 0.25 * sc) : ctx.moveTo(X(p), Y(p) - 0.25 * sc)));
    ctx.lineWidth = 3; ctx.strokeStyle = '#7d8592'; ctx.stroke();
    ctx.restore();

    // stop line at u = 0
    const L0 = P(0);
    ctx.save(); ctx.translate(X(L0), Y(L0)); ctx.rotate(-THETA);
    ctx.fillStyle = '#ffd400'; ctx.fillRect(-0.06 * sc, -0.24 * sc, 0.12 * sc, 0.46 * sc);
    ctx.restore();
    // rollback ghost marker
    if (this.rollMin < -0.02) {
      const Pm = P(this.rollMin);
      ctx.save(); ctx.translate(X(Pm), Y(Pm)); ctx.rotate(-THETA);
      ctx.setLineDash([5, 5]); ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0.25 * sc); ctx.lineTo(0, -1.4 * sc); ctx.stroke();
      ctx.restore();
    }

    // bike (front tyre contact at s, centre 0.69 behind)
    // its pitch follows the road under its two tyres, so it levels off over the crest (owner's request: it stayed tilted on the flat)
    const Pf = P(this.s), Pr = P(this.s - 1.38), Pb = { x: (Pf.x + Pr.x) / 2, y: (Pf.y + Pr.y) / 2 }, pitch = -Math.atan2(Pf.y - Pr.y, Pf.x - Pr.x);
    const shake = this.shake * Math.sin(LR.time * 70) * 1.2;
    // the tester, on the far side of the road, as far past the stop line as the map's tester stands (owner's request); 1 m otherwise
    { const tr = LR.tester.rel('slope'), Pt = P(tr ? U.clamp(tr.along, 0.5, 2.5) : 1.0); LR.tester.stand(ctx, X(Pt), Y(Pt) - 0.2 * sc, 1.5 * sc, -1); }
    // the bike rides the near half of the road (owner's request), so it passes in front of the tester instead of through them
    LR.bike.side(ctx, X(Pb), Y(Pb) + 0.12 * sc + shake, sc, { pitch, wheelRot: this.wheel, bodyDrop: this.shake * 0.02 });

    // HUD
    const barB = ui.topBar(ctx, LR.num('slope'), 'Slope Start', this.time.toFixed(1) + 's');
    this.drawGauge(ctx, W / 2, barB + 92);

    // hint
    let hint = '';
    if (!this.done) {
      if (!this.braked) hint = this.v < -0.02 ? 'Rolling back! Hold BRAKE! 👈' : 'Hold BRAKE before GO! 👈';
      else if (this.brake && (this.drive || 0) < 1) hint = 'Slowly slide CLUTCH up ☝️';
      else if (this.brake) hint = 'Friction point! Release BRAKE';
      else if (this.v < -0.02) hint = 'Rolling back! More clutch!';
      else if (this.v > 0.05) hint = 'Nice! Keep easing out';
      else hint = 'Ease the clutch…';
    }
    ui.hint(ctx, hint, W / 2, barB + 160);

    // brake button
    ui.button(ctx, this.bb.x, this.bb.y, this.bb.r, 'BRAKE', this.brake, '#ff5a3c', 'hold');
    this.drawClutch(ctx);
  };

  Slope.prototype.drawGauge = function (ctx, x, y) {
    const r = 62, rb = Math.max(0, -this.rollMin * 100);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r + 10, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,248,231,0.95)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    const seg = [['#3fbf5f', 0, 2], ['#ffd84d', 2, 10], ['#ff9f3c', 10, 30], ['#ff5a3c', 30, 60]];
    for (const [c, a, b] of seg) {
      ctx.beginPath(); ctx.arc(x, y, r - 4, Math.PI + (a / 60) * Math.PI, Math.PI + (b / 60) * Math.PI);
      ctx.lineWidth = 10; ctx.strokeStyle = c; ctx.stroke();
    }
    const ang = Math.PI + (U.clamp(rb, 0, 60) / 60) * Math.PI;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * (r - 12), y + Math.sin(ang) * (r - 12));
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = ui.INK; ctx.fill();
    ui.text(ctx, Math.round(rb) + ' cm', x, y - 26, 22, '#fff');
    ctx.restore();
    ui.plain(ctx, 'ROLLBACK', x, y + 12, 13, ui.INK, 'center', 800);
    // rpm bar
    const w = 120, h = 8, rp = U.clamp((this.rpm || 0) / 6000, 0, 1);
    ui.rr(ctx, x - w / 2, y + 22, w, h, 4); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
    ui.rr(ctx, x - w / 2, y + 22, w * rp, h, 4); ctx.fillStyle = this.stall > 0.4 ? '#ff5a3c' : '#5ab0ff'; ctx.fill();
    ui.plain(ctx, 'RPM', x - w / 2 - 6, y + 26, 11, ui.INK, 'right', 800);
  };

  Slope.prototype.drawClutch = function (ctx) {
    const t = this.track, x = t.x, ky = U.lerp(t.y0, t.y1, this.c);
    ctx.save();
    ui.rr(ctx, x - 22, t.y1 - 22, 44, t.y0 - t.y1 + 44, 22);
    ctx.fillStyle = 'rgba(255,248,231,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.rr(ctx, x - 7, ky, 14, t.y0 - ky, 7); ctx.fillStyle = '#5ab0ff'; ctx.fill();
    ui.text(ctx, 'CLUTCH', x - 6, t.y1 - 40, 16, '#fff');
    ui.plain(ctx, '▲', x, t.y1 - 4, 14, ui.INK);
    ctx.beginPath(); ctx.arc(x, ky + 4, 26, 0, Math.PI * 2); ctx.fillStyle = ui.INK; ctx.fill();
    ctx.beginPath(); ctx.arc(x, ky, 26, 0, Math.PI * 2); ctx.fillStyle = this.clutchPtr != null ? '#3a8ee8' : '#5ab0ff'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, '≡', x, ky + 1, 22, '#fff', 'center', 800);
    ctx.restore();
  };
})();
