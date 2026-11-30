/* 7. Bumpy Road — Hold the Cup. Ride standing over the bumps with a coffee on the tank.
   Your phone is the tray: tilt to keep the coffee level as the bike pitches and the coffee sloshes. */
(function () {
  const U = LR.util, ui = LR.ui;
  const L = 1.38, SPEED = 1.25, START = 2.5, LENGTH = 15;
  const OMEGA = 3.6, ZETA = 3.4, RIM = U.deg(16), SPILL = 1.6, PITCH_GAIN = 3.0, KICK = 0.4;

  LR.games.bumpy = {
    id: 'bumpy', num: 7, title: 'Bumpy Road', icon: '☕', controls: 'tilt',
    howto: [
      ['🧍', 'Stand on the pegs and ride over the bumps. There\'s a coffee on your tank!'],
      ['📱', 'Your phone is the tray. <b>Tilt</b> to keep the coffee level.'],
      ['👀', 'Watch the bumps coming and the coffee\'s surface. Don\'t spill it!'],
    ],
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => new Bumpy(),
  };

  function Bumpy() {
    this.bumps = [];
    let x = START;
    while (x < START + LENGTH - 1) { this.bumps.push({ x, h: U.rand(0.17, 0.24), w: U.rand(1.5, 2.0) }); x += U.rand(2.6, 3.4); }
    Object.assign(this, { x: -1.5, wheel: 0, pitch: 0, pv: 0, psi: 0, pw: 0, coffee: 100, time: 0, done: null, finished: false,
      hitF: new Set(), hitR: new Set(), spilling: 0, rel: 0, bob: 0 });
  }
  Bumpy.prototype.layout = function () {};
  Bumpy.prototype.start = function () { LR.audio.engineStart(); };
  Bumpy.prototype.stop = function () { LR.audio.engineStop(); };

  Bumpy.prototype.h = function (x) {
    for (const b of this.bumps) if (x > b.x && x < b.x + b.w) return b.h * Math.sin(((x - b.x) / b.w) * Math.PI);
    return 0;
  };

  Bumpy.prototype.update = function (dt, active) {
    if (!active && !this.done) return;
    const tilt = this.done ? 0 : U.deg(U.clamp(LR.input.tilt, -50, 50));
    if (!this.done) this.time += dt;
    this.x += SPEED * dt;
    this.wheel += (SPEED * dt) / 0.3;
    LR.audio.engineSet(2600, 0.05);

    // bike pitch (canvas convention: nose-up = negative), through a springy suspension
    const xr = this.x - L / 2, xf = this.x + L / 2;
    const target = -Math.atan2(this.h(xf) - this.h(xr), L) * PITCH_GAIN;
    this.pv += (36 * (target - this.pitch) - 11 * this.pv) * dt;
    this.pitch += this.pv * dt;
    this.bob = (this.h(xf) + this.h(xr)) / 2;

    // jolts when a tyre meets a bump
    this.bumps.forEach((b, i) => {
      if (xf > b.x && !this.hitF.has(i)) { this.hitF.add(i); this.pw += KICK * U.rand(0.7, 1.3) * (Math.random() < 0.5 ? -1 : 1); LR.vibrate(25); }
      if (xr > b.x && !this.hitR.has(i)) { this.hitR.add(i); this.pw += KICK * U.rand(0.7, 1.3) * (Math.random() < 0.5 ? -1 : 1); LR.vibrate(25); }
    });

    // coffee surface (world angle) is a damped pendulum chasing level
    const steps = 3, hh = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.pw += (-OMEGA * OMEGA * this.psi - ZETA * this.pw) * hh;
      this.psi += this.pw * hh;
    }
    // cup world angle = bike pitch + phone tilt; screen shows liquid at (psi - tilt)
    const cup = this.pitch + tilt;
    this.rel = this.psi - cup;
    this.tilt = tilt;
    const over = Math.abs(this.rel) - RIM;
    this.spilling = 0;
    if (over > 0 && !this.done && this.x > 0) {
      const loss = over * SPILL * 100 * dt;
      this.coffee = Math.max(0, this.coffee - loss);
      this.spilling = Math.sign(this.rel);
      if (Math.random() < 0.6) {
        const cx = LR.W / 2 + this.spilling * 60, cy = LR.H * 0.25;
        LR.fx.drop(cx, cy, this.spilling * U.rand(60, 180), U.rand(-200, -60));
      }
    }
    if (!this.done && (this.x > START + LENGTH + 0.5 || this.coffee <= 0)) this.finish();
  };

  Bumpy.prototype.finish = function () {
    this.done = 'done'; this.finished = true;
    const c = Math.round(this.coffee);
    const stars = c >= 85 ? 3 : c >= 65 ? 2 : c >= 40 ? 1 : 0;
    const dem = [8, 4, 2, 0][stars];
    LR.fx.show(c <= 0 ? 'ALL SPILLED!' : ['SPLASH!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', c + '% coffee left');
    stars ? LR.audio.good() : LR.audio.bad();
    this.result = { stars, demerits: dem, fail: false, reason: stars ? '' : 'Spilled most of the coffee',
      stats: [['Coffee left', c + '%'], ['Bumps', String(this.bumps.length)], ['Time', this.time.toFixed(1) + ' s']] };
  };

  Bumpy.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H;
    // background
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(0, 0, W, H);
    // --- lower half: side view ride ---
    const sc = Math.min(W / 6, H / 11), gy = H * 0.84, X = (x) => W * 0.36 + (x - this.x) * sc;
    const g = ctx.createLinearGradient(0, H * 0.5, 0, gy);
    g.addColorStop(0, '#9fdcff'); g.addColorStop(1, '#e2f6ff');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.5, W, gy - H * 0.5);
    ctx.fillStyle = '#7cc95d'; ctx.fillRect(0, gy - 26, W, 26);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let px = 0; px <= W; px += 3) { const wx = this.x + (px - W * 0.36) / sc; ctx.lineTo(px, gy - this.h(wx) * sc); }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = '#5d6470'; ctx.fill();
    for (const b of this.bumps) { ctx.fillStyle = '#ffd400'; ctx.fillRect(X(b.x + b.w / 2) - 2, gy - b.h * sc - 2, 4, 4); }
    // section markers
    ctx.fillStyle = '#fff'; ctx.fillRect(X(START - 0.4) - 2, gy - 4, 4, 18); ctx.fillRect(X(START + LENGTH) - 2, gy - 4, 4, 18);
    LR.bike.side(ctx, X(this.x), gy - this.bob * sc, sc, { pitch: this.pitch, wheelRot: this.wheel, rider: 'stand' });
    // tiny cup on tank
    ctx.save(); ctx.translate(X(this.x), gy - this.bob * sc); ctx.rotate(this.pitch);
    ctx.fillStyle = '#fff'; ctx.fillRect(0.12 * sc, -1.16 * sc, 0.1 * sc, 0.12 * sc); ctx.restore();

    // --- upper half: big cup close-up (rotates with bike pitch; liquid stays world-level) ---
    const cx = W / 2, cy = H * 0.3, cw = Math.min(150, W * 0.38), ch = cw * 1.05;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, cw * 1.05, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.translate(cx, cy + ch * 0.1); ctx.rotate(this.pitch);
    // cup body path (trapezoid)
    const top = -ch / 2, bot = ch / 2, tw = cw / 2, bw = cw * 0.38;
    const cupPath = () => { ctx.beginPath(); ctx.moveTo(-tw, top); ctx.lineTo(tw, top); ctx.lineTo(bw, bot); ctx.lineTo(-bw, bot); ctx.closePath(); };
    cupPath(); ctx.fillStyle = '#ffffff'; ctx.fill();
    // liquid: clip to cup, draw a big rect rotated to the liquid's on-screen angle
    ctx.save(); cupPath(); ctx.clip();
    const level = bot - (ch * 0.85) * (this.coffee / 100);
    ctx.rotate(this.psi - (this.tilt || 0) - this.pitch);
    ctx.fillStyle = '#7a4a26'; ctx.fillRect(-cw * 2, level, cw * 4, ch * 3);
    ctx.fillStyle = '#c79664'; ctx.fillRect(-cw * 2, level, cw * 4, 6);
    ctx.restore();
    // handle + outline
    ctx.beginPath(); ctx.ellipse(tw * 0.95, 0, cw * 0.18, ch * 0.2, 0, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 9; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    cupPath(); ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.fillStyle = '#ff5a3c'; ctx.fillRect(-bw * 0.9, bot - ch * 0.32, bw * 1.8, ch * 0.08);
    // steam
    if (this.coffee > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); const sx = k * cw * 0.22;
        for (let j = 0; j < 10; j++) { const yy = top - 8 - j * 5; const xx = sx + Math.sin(LR.time * 4 + j * 0.7 + k) * 5; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
      }
    }
    ctx.restore();
    // spill warning ring
    const danger = U.clamp(Math.abs(this.rel) / RIM, 0, 1.3);
    if (danger > 0.75) {
      ctx.beginPath(); ctx.arc(cx, cy, cw * 1.05, 0, Math.PI * 2);
      ctx.lineWidth = 8; ctx.strokeStyle = this.spilling ? '#ff2d3d' : '#ff9f3c'; ctx.stroke();
    }

    const barB = ui.topBar(ctx, 7, 'Bumpy Road', Math.round(this.coffee) + '% ☕');
    // coffee bar
    const bx = 24, by = barB + 16, bh = H * 0.4;
    ui.rr(ctx, bx - 9, by, 18, bh, 9); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    ui.rr(ctx, bx - 9, by + bh * (1 - this.coffee / 100), 18, bh * (this.coffee / 100), 9); ctx.fillStyle = '#7a4a26'; ctx.fill();
    ui.rr(ctx, bx - 9, by, 18, bh, 9); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    if (this.spilling && !this.done) ui.text(ctx, 'SPILLING!', cx, cy + cw * 1.05 + 4, 24, '#ff5a3c');
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H * 0.55);
  };
})();
