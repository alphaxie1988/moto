/* Plank — Gyro Tightrope. The bike is an unstable balance (inverted pendulum) and the rider
   gets random dizzy spells (the world sways and the bike sways with it), so leaving the phone
   flat on a table WILL fall over. Tilt to counter-balance; drifting lean also steers you off
   the 30 cm plank. */
(function () {
  const U = LR.util, ui = LR.ui;
  const LEN = 15, HALF = 0.15;
  let SPEED, K_FALL, DIZZY; // set per licence class in create()
  // dynamics (check with tools/sim.js)
  const K_CTRL = 5.5, DAMP = 2.2, FALL_ANGLE = 0.45, DRIFT = 0.45;
  // dizzy spell: the rider sways one way, back, and the first way again, fading out over DIZ_DUR seconds
  const DIZ_DUR = 1.4, DIZ_KICK = 0.16, DIZ_FORCE = 2.0, DIZ_NOISE = 1.2, DIZ_ROLL = 0.05;
  const swayAt = (u) => Math.sin(u * Math.PI * 3) * (1 - u);          // u = 0..1 through the spell
  const WARN = 0.9;   // s of warning before a spell: an arrow shows which way it will push (owner's request)

  LR.games.plank = {
    id: 'plank', num: 4, title: 'Plank', icon: '🪵', controls: 'tilt',
    tip: "Tilt to stay balanced!", demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => { const p = LR.P('plank'); SPEED = p.speed; K_FALL = p.fall; DIZZY = p.dizzy; return new Plank(); },
  };

  function Plank() {
    Object.assign(this, { phi: 0, om: 0, x: 0, dist: 0, time: 0, nextDiz: 1.2, dizT: -1, dizDir: 0, nextDir: 0, sway: 0, woozy: 0, absSum: 0, n: 0,
      done: null, finished: false, wobble: 0, fallT: 0 });
  }

  Plank.prototype.layout = function () {};
  Plank.prototype.start = function () { LR.audio.engineStart(); };
  Plank.prototype.stop = function () { LR.audio.engineStop(); };

  Plank.prototype.update = function (dt, active) {
    if (this.done || !active) { this.sway *= Math.exp(-6 * dt); this.woozy *= Math.exp(-4 * dt); }   // head clears
    if (this.done === 'success') { this.dist += SPEED * dt; LR.audio.engineSet(3200, 0.07); return; }
    if (this.done) { // falling over animation
      this.fallT += dt;
      this.om += Math.sign(this.phi || 1) * 6 * dt; this.phi = U.clamp(this.phi + this.om * dt, -1.3, 1.3);
      return;
    }
    if (!active) return;
    this.time += dt;

    // random disturbances: dizzy spells + continuous wobble
    this.nextDiz -= dt;
    if (this.nextDiz <= WARN && !this.nextDir) this.nextDir = Math.random() < 0.5 ? -1 : 1;   // picked early for the warning
    if (this.nextDiz <= 0) {
      this.dizDir = this.nextDir || 1; this.nextDir = 0;
      this.dizT = 0;
      this.nextDiz = DIZ_DUR + U.rand(0.4, 1.3);
      this.om += this.dizDir * U.rand(0.7, 1.3) * DIZ_KICK * DIZZY;
      LR.audio.dizzy(this.dizDir, DIZZY);
      LR.fx.pop('Dizzy…', LR.W / 2, LR.H * 0.36, '#e3c4ff', 26);
    }
    if (this.dizT >= 0) {
      this.dizT += dt;
      const u = this.dizT / DIZ_DUR;
      if (u >= 1) { this.dizT = -1; this.sway = 0; this.woozy = 0; }
      else { this.sway = this.dizDir * swayAt(u); this.woozy = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6; }
    }

    // dynamics (sub-stepped for stability)
    const steps = 4, h = dt / steps, ctrl = U.deg(U.clamp(LR.input.tilt, -45, 45));
    for (let i = 0; i < steps; i++) {
      const acc = K_FALL * Math.sin(this.phi) + K_CTRL * ctrl - DAMP * this.om + this.sway * DIZ_FORCE * DIZZY + U.randn() * (1.1 + DIZ_NOISE * this.woozy * DIZZY);
      this.om += acc * h;
      this.phi += this.om * h;
      this.x += SPEED * Math.sin(this.phi) * DRIFT * h;
    }
    this.dist += SPEED * dt;
    // engine note strains with the wobble (rider blipping the throttle to stay up)
    LR.audio.engineSet(2100 + Math.abs(this.phi) * 4200 + this.woozy * 500 + Math.sin(this.time * 9) * 60, 0.07);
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
    const W = LR.W, H = LR.H, wz = this.woozy, roll = this.sway * DIZ_ROLL * Math.min(1.2, DIZZY + 0.2);
    // the world sways with the rider's head (rolls the way the bike is being pushed), zoomed a touch so no edge shows
    ctx.save();
    ctx.translate(W / 2, H * 0.62); ctx.rotate(roll); ctx.scale(1 + 0.09 * wz, 1 + 0.09 * wz); ctx.translate(-W / 2, -H * 0.62);
    this.drawScene(ctx, true);
    if (wz > 0.02) { // double vision
      ctx.globalAlpha = 0.3 * wz;
      ctx.translate(14 * wz * Math.sin(this.time * 6), 5 * wz * Math.cos(this.time * 4.3));
      this.drawScene(ctx, false);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (wz > 0.02) { // woozy purple haze closing in from the edges
      const v = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.2, W / 2, H * 0.55, H * 0.72);
      v.addColorStop(0, 'rgba(120,60,190,0)'); v.addColorStop(1, `rgba(120,60,190,${(0.5 * wz).toFixed(3)})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }

    // HUD
    const barB = ui.topBar(ctx, LR.num('plank'), 'Plank', this.time.toFixed(1) + 's');
    this.drawLevel(ctx, W / 2, barB + 34);
    if (this.nextDir && !this.done) this.drawWarn(ctx, this.nextDir, 1 - Math.max(0, this.nextDiz) / WARN);
    ui.tiltMeter(ctx, 62, H - 46, LR.input.tilt);   // how far the phone is tilted (Settings → Tilt guide)
    // progress strip
    const px = W - 24, py0 = barB + 70, py1 = H * 0.8;
    ui.rr(ctx, px - 7, py0, 14, py1 - py0, 7); ctx.fillStyle = 'rgba(255,248,231,0.85)'; ctx.fill();
    const pr = U.clamp(this.dist / LEN, 0, 1);
    ui.rr(ctx, px - 7, py1 - (py1 - py0) * pr, 14, (py1 - py0) * pr, 7); ctx.fillStyle = '#d99a52'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ui.rr(ctx, px - 7, py0, 14, py1 - py0, 7); ctx.stroke();
    ui.text(ctx, Math.min(LEN, this.dist).toFixed(0) + 'm', px - 4, py1 + 18, 15, '#fff', 'right');
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 120);   // above the LEAN gauge
  };

  // sky, ground, plank and bike. `main` = the real image (the double-vision ghost skips the stars)
  Plank.prototype.drawScene = function (ctx, main) {
    const W = LR.W, H = LR.H, hz = H * 0.3, nearY = H * 0.86;
    // sky + ground
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#7fd3ff'); g.addColorStop(1, '#d9f3ff');
    ctx.fillStyle = g; ctx.fillRect(-40, -60, W + 80, hz + 60);
    ctx.fillStyle = '#a9e39a'; ctx.beginPath(); ctx.moveTo(0, hz);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, hz - 18 - 12 * Math.sin(x / 50));
    ctx.lineTo(W, hz); ctx.fill();
    ctx.fillStyle = '#5f6672'; ctx.fillRect(-40, hz, W + 80, H - hz + 60);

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
      const y = yAt(d); ctx.beginPath(); ctx.moveTo(-40, y); ctx.lineTo(W + 40, y); ctx.stroke();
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
    // bike from behind
    const sc = Math.min(W * 0.38, H * 0.2);
    // the tester stands beside the plank, 5 m in, on the side the map's tester stands (owner's request).
    // Always 5 m: any closer and the tester is a giant in this view (owner's note)
    { const tr = LR.tester.rel('plank'), side = tr && tr.side < 0 ? 1.15 : -1.15, d = 5 - this.dist;
      if (d > -1.3) LR.tester.stand(ctx, xAt(d, side), yAt(d), 1.7 * sc * f(d) * 0.88, side > 0 ? -1 : 1); }   // sized from the bike's scale, not the screen width: on a wide desktop window the width made a giant (owner's note)
    LR.bike.rear(ctx, W / 2, nearY, this.phi, sc);

    // stars circling the rider's helmet while dizzy
    if (main && this.woozy > 0.02) {
      ctx.save();
      ctx.translate(W / 2, nearY); ctx.rotate(this.phi);
      ctx.globalAlpha = Math.min(1, this.woozy * 2.5);
      for (let i = 0; i < 3; i++) {
        const a = this.time * 6 + (i * Math.PI * 2) / 3;
        star(ctx, Math.cos(a) * 0.3 * sc, (-2.0 + Math.sin(a) * 0.07) * sc, (0.075 + 0.02 * Math.sin(a)) * sc, a * 0.7);
      }
      ctx.restore();
    }
  };

  function star(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = rot + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.sin(a) * rr, y - Math.cos(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeStyle = ui.INK; ctx.stroke();
  }

  // the coming dizzy spell: purple chevrons sweeping the way it will push the bike, growing stronger as it nears
  Plank.prototype.drawWarn = function (ctx, dir, u) {
    const W = LR.W, x = W / 2 + dir * Math.min(W * 0.3, 130), y = LR.H * 0.44, pulse = 0.5 + 0.5 * Math.sin(this.time * 14);
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.35 + u * 0.9);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sx = x + dir * (i - 1) * 22 + dir * ((this.time * 40) % 22) * 0.6, s = 14 + i * 3;
      ctx.beginPath(); ctx.moveTo(sx - dir * s * 0.6, y - s); ctx.lineTo(sx + dir * s * 0.5, y); ctx.lineTo(sx - dir * s * 0.6, y + s);
      ctx.lineWidth = 11; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = i === 2 ? '#f4e6ff' : '#b47ae8'; ctx.stroke();
    }
    ctx.restore();
    ui.text(ctx, dir > 0 ? 'DIZZY →' : '← DIZZY', x, y + 40 + pulse * 2, 18, '#e3c4ff', 'center');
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
