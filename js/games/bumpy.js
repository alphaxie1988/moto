/* 7. Bumpy Road — Stay Balanced. Ride standing on the pegs over a series of bumps.
   Each bump pitches the bike and throws the rider's weight forward/back (a springy body sway).
   Tilt the phone to shift your weight AGAINST the lurch (bike nose up → lean forward).
   Staying out of the safe zone drains your GRIP; at zero the rider falls off (immediate fail). */
(function () {
  const U = LR.util, ui = LR.ui;
  const L = 1.38, SPEED = 1.25, START = 2.5, N_BUMPS = 7;
  // body-sway dynamics (tuned with tools/sim.js; same feel as the old coffee version)
  const OMEGA = 3.6, ZETA = 3.4, DRAIN = 1.6, PITCH_GAIN = 3.0;
  let SAFE, KICK, BUMP; // set per licence class in create()

  LR.games.bumpy = {
    id: 'bumpy', num: 7, title: 'Bumpy Road', icon: '〰️', controls: 'tilt',
    tip: 'Tilt to keep your balance!', demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => { const p = LR.P('bumpy'); SAFE = U.deg(p.rim); KICK = p.kick; BUMP = p.bump; return new Bumpy(); },
  };

  function Bumpy() {
    this.bumps = [];
    let x = START;
    for (let i = 0; i < N_BUMPS; i++) { const w = U.rand(1.5, 2.0); this.bumps.push({ x, h: U.rand(0.17, 0.24) * BUMP, w }); x += i < N_BUMPS - 1 ? U.rand(2.6, 3.4) : w + 1; }
    this.len = x - START; // bumpy section length (end marker / finish)
    Object.assign(this, { x: -1.5, wheel: 0, pitch: 0, pv: 0, psi: 0, pw: 0, grip: 100, time: 0, done: null, finished: false,
      hitF: new Set(), hitR: new Set(), wobbling: 0, rel: 0, bob: 0, fallT: 0, warnT: 0, absSum: 0, n: 0 });
  }
  Bumpy.prototype.layout = function () {};
  Bumpy.prototype.start = function () { LR.audio.engineStart(); };
  Bumpy.prototype.stop = function () { LR.audio.engineStop(); };

  Bumpy.prototype.h = function (x) {
    for (const b of this.bumps) if (x > b.x && x < b.x + b.w) return b.h * Math.sin(((x - b.x) / b.w) * Math.PI);
    return 0;
  };

  Bumpy.prototype.update = function (dt, active) {
    if (this.done === 'fall') { this.fallT += dt; return; }
    if (!active && !this.done) return;
    const tilt = this.done ? 0 : U.deg(U.clamp(LR.input.tilt, -50, 50));
    if (!this.done) this.time += dt;
    this.x += SPEED * dt;
    this.wheel += (SPEED * dt) / 0.3;

    // bike pitch (canvas convention: nose-up = negative), through the suspension
    const xr = this.x - L / 2, xf = this.x + L / 2;
    const target = -Math.atan2(this.h(xf) - this.h(xr), L) * PITCH_GAIN;
    this.pv += (36 * (target - this.pitch) - 11 * this.pv) * dt;
    this.pitch += this.pv * dt;
    this.bob = (this.h(xf) + this.h(xr)) / 2;
    LR.audio.engineSet(2500 + Math.abs(this.pv) * 900, 0.06);

    // jolts when a tyre meets a bump throw the rider's weight
    this.bumps.forEach((b, i) => {
      if (xf > b.x && !this.hitF.has(i)) { this.hitF.add(i); this.pw += KICK * U.rand(0.7, 1.3) * (Math.random() < 0.5 ? -1 : 1); LR.vibrate(30); LR.audio.bonk(); }
      if (xr > b.x && !this.hitR.has(i)) { this.hitR.add(i); this.pw += KICK * U.rand(0.7, 1.3) * (Math.random() < 0.5 ? -1 : 1); LR.vibrate(30); }
    });

    // body sway: a damped pendulum that wants to stay upright in the world
    const steps = 3, hh = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.pw += (-OMEGA * OMEGA * this.psi - ZETA * this.pw) * hh;
      this.psi += this.pw * hh;
    }
    // weight offset over the pegs (+ = thrown forward). Tilting the phone shifts your weight the other way.
    this.rel = this.psi - this.pitch + tilt;
    this.absSum += Math.abs(this.rel) * dt; this.n += dt;
    const over = Math.abs(this.rel) - SAFE;
    this.wobbling = 0;
    if (over > 0 && !this.done && this.x > 0) {
      this.grip = Math.max(0, this.grip - over * DRAIN * 100 * dt);
      this.wobbling = Math.sign(this.rel);
      this.warnT -= dt;
      if (this.warnT <= 0) { LR.vibrate(20); this.warnT = 0.25; }
      if (this.grip <= 0) return this.finish('fall');
    }
    if (!this.done && this.x > START + this.len + 0.5) this.finish('done');
  };

  Bumpy.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    const g = Math.round(this.grip);
    let stars = 0, dem, fail = false, reason = '';
    if (kind === 'fall') {
      fail = true; dem = 20; reason = 'Lost balance and fell off';
      LR.fx.show('FELL OFF!', '#ff5a3c'); LR.audio.engineStop(); LR.audio.bad(); LR.vibrate([150, 60, 150]);
    } else {
      stars = g >= 85 ? 3 : g >= 65 ? 2 : g >= 40 ? 1 : 0;
      dem = [8, 4, 2, 0][stars];
      LR.fx.show(['WOBBLY!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', 'Grip left ' + g + '%');
      stars ? LR.audio.good() : LR.audio.bad();
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Grip left', g + '%'], ['Avg sway', ((this.absSum / Math.max(this.n, 0.01)) * 180 / Math.PI).toFixed(1) + '°'], ['Bumps', String(this.bumps.length)], ['Time', this.time.toFixed(1) + ' s']] };
  };

  Bumpy.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H;
    const sc = Math.min(W / 4.4, H / 8), gy = H * 0.72, bx = W * 0.4, X = (x) => bx + (x - this.x) * sc;
    // sky + hills
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, '#8fd8ff'); g.addColorStop(1, '#e2f6ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, gy);
    ctx.fillStyle = '#a9e39a'; ctx.beginPath(); ctx.moveTo(0, gy);
    for (let px = 0; px <= W; px += 20) ctx.lineTo(px, gy - 70 - 30 * Math.sin(px / 80 + this.x * 0.15));
    ctx.lineTo(W, gy); ctx.fill();
    ctx.fillStyle = '#7cc95d'; ctx.fillRect(0, gy - 26, W, 26);
    // the tester, on the grass by the start line: as far along as the map's tester stands (owner's request), else just before it. The bike starts 4 m back, so the tester comes into view as it rolls up
    { const tr = LR.tester.rel('bumpy'); LR.tester.stand(ctx, X(START + (tr ? U.clamp(tr.along, -1.5, 3) : -1.2)), gy - 8, 1.6 * sc, -1); }
    // bumpy road (bumps get yellow paint so you can see them coming)
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let px = 0; px <= W; px += 3) { const wx = this.x + (px - bx) / sc; ctx.lineTo(px, gy - this.h(wx) * sc); }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = '#5d6470'; ctx.fill();
    for (const b of this.bumps) {
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) { const wx = b.x + (b.w * k) / 12; ctx.lineTo(X(wx), gy - this.h(wx) * sc); }
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffd400'; ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(X(START - 0.4) - 2, gy - 4, 4, 22); ctx.fillRect(X(START + this.len) - 2, gy - 4, 4, 22);

    // bike + standing rider; the rider's upper body sways with the weight offset
    const fall = this.done === 'fall' ? Math.min(1.35, this.fallT * 2.2) * (this.wobbling || Math.sign(this.rel) || 1) : 0;
    ctx.save();
    ctx.translate(X(this.x) + 0.69 * sc * Math.sign(fall), gy - this.bob * sc); ctx.rotate(fall * 0.9); ctx.translate(-0.69 * sc * Math.sign(fall), 0);
    LR.bike.side(ctx, 0, 0, sc, { shadow: false, pitch: this.pitch, wheelRot: this.wheel, rider: 'stand', riderLean: U.clamp(this.rel, -0.6, 0.6) * 0.9 });
    ctx.restore();
    if (this.wobbling && !this.done) {
      const hx = X(this.x) + (0.3 + this.rel) * sc, hy = gy - this.bob * sc - 2.1 * sc;
      ui.text(ctx, '!', hx + 14 * Math.sin(LR.time * 30), hy, 34, '#ff5a3c');
    }

    const barB = ui.topBar(ctx, LR.num('bumpy'), 'Bumpy Road', Math.round(this.grip) + '% grip');
    this.drawBalance(ctx, W / 2, barB + 40);
    ui.tiltMeter(ctx, 62, H - 46, LR.input.tilt);   // how far the phone is tilted (Settings → Tilt guide)
    // grip bar
    const gx = 22, gby = barB + 86, gbh = H * 0.34;
    ui.rr(ctx, gx - 9, gby, 18, gbh, 9); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    const gc = this.grip > 60 ? '#3fbf5f' : this.grip > 30 ? '#ff9f1a' : '#ff4b3a';
    ui.rr(ctx, gx - 9, gby + gbh * (1 - this.grip / 100), 18, gbh * (this.grip / 100), 9); ctx.fillStyle = gc; ctx.fill();
    ui.rr(ctx, gx - 9, gby, 18, gbh, 9); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, 'GRIP', gx, gby + gbh + 14, 12, ui.INK, 'center', 800);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 120);   // above the LEAN gauge
    else if (!this.done && this.time < 4) ui.hint(ctx, 'Lean against the bumps!', W / 2, H - 40);
  };

  // balance meter: rider weight position fore/aft; green = safe zone
  Bumpy.prototype.drawBalance = function (ctx, x, y) {
    const w = Math.min(280, LR.W - 70), h = 30, range = SAFE * 1.8;
    const safeW = (SAFE / range) * w;
    ctx.save();
    ui.rr(ctx, x - w / 2, y - h / 2, w, h, 15); ctx.fillStyle = '#ffb0a0'; ctx.fill();
    ctx.fillStyle = '#c9f0c0'; ctx.fillRect(x - safeW / 2, y - h / 2, safeW, h);
    ui.rr(ctx, x - w / 2, y - h / 2, w, h, 15); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, 'BACK', x - w / 2 + 26, y + 1, 11, ui.INK, 'center', 800);
    ui.plain(ctx, 'FRONT', x + w / 2 - 28, y + 1, 11, ui.INK, 'center', 800);
    const px = x + U.clamp(this.rel / range, -1, 1) * (w / 2 - 14);
    // little rider icon as the marker
    ctx.beginPath(); ctx.arc(px, y, 12, 0, Math.PI * 2);
    ctx.fillStyle = Math.abs(this.rel) > SAFE ? '#ff5a3c' : '#ffffff'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, y - 3, 4, 0, Math.PI * 2); ctx.fillStyle = ui.INK; ctx.fill();
    ctx.fillRect(px - 1.5, y, 3, 7);
    ctx.restore();
    ui.plain(ctx, 'BALANCE', x, y + 26, 12, ui.INK, 'center', 800);
  };
})();
