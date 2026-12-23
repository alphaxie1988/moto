/* 6. Emergency Brake — stop between the YELLOW and RED lines.
   Brake only after passing the BRAKE cones. Full front+rear stops too short, so you must
   squeeze and ease to land in the zone. Uses both brakes for full marks. */
(function () {
  const U = LR.util, ui = LR.ui;
  const DEC_FRONT = 4.6, DEC_REAR = 2.6, RAMP = 0.25; // m/s^2, seconds to full squeeze
  const APPROACH = 26;
  let YELLOW, RED, VMIN, VMAX; // set per licence class in create()

  const WET = 0.86;   // braking grip on a rainy day
  LR.games.ebrake = {
    id: 'ebrake', num: 6, title: 'Emergency Brake', icon: '🛑', controls: 'touch',
    tip: "Brake! Stop in the yellow zone!", demo: 'brake',
    keys: 'Desktop: ← = rear, → = front (hold)',
    create: () => { const p = LR.P('ebrake'); YELLOW = p.yellow; RED = p.red; VMIN = p.vmin; VMAX = p.vmax; return new EBrake(); },
  };

  function EBrake() {
    this.v0 = U.rand(VMIN, VMAX) / 3.6;
    Object.assign(this, { x: -APPROACH, v: this.v0, front: 0, rear: 0, fDown: false, rDown: false, usedF: false, usedR: false,
      early: false, signalT: null, react: null, time: 0, wheel: 0, done: null, finished: false, stopT: 0, skids: [], pitch: 0 });
    this.layout();
  }

  EBrake.prototype.layout = function () {
    const W = LR.W, H = LR.H, r = Math.min(64, W * 0.17);
    this.bl = { x: 22 + r, y: H - 36 - r, r };
    this.br = { x: W - 22 - r, y: H - 36 - r, r };
  };
  EBrake.prototype.start = function () { LR.audio.engineStart(); };
  EBrake.prototype.stop = function () { LR.audio.engineStop(); };

  EBrake.prototype.update = function (dt, active) {
    const I = LR.input;
    this.wheel += (this.v * dt) / 0.3;
    if (!active || this.done) { if (this.done) this.v = U.approach(this.v, 0, 6 * dt); return; }
    this.time += dt;

    let f = I.keys.has('ArrowRight') || I.keys.has('l') || I.keys.has(' ');
    let r = I.keys.has('ArrowLeft') || I.keys.has('a') || I.keys.has(' ');
    for (const p of I.pointers.values()) {
      if (U.dist(p.sx, p.sy, this.br.x, this.br.y) < this.br.r * 1.35 || (p.sx > LR.W * 0.55 && p.sy > LR.H * 0.55)) f = true;
      if (U.dist(p.sx, p.sy, this.bl.x, this.bl.y) < this.bl.r * 1.35 || (p.sx < LR.W * 0.45 && p.sy > LR.H * 0.55)) r = true;
    }
    this.fDown = f; this.rDown = r;
    this.front = f ? Math.min(1, this.front + dt / RAMP) : 0;
    this.rear = r ? Math.min(1, this.rear + dt / RAMP) : 0;
    const braking = f || r;

    if (braking && this.x + 0.69 < 0 && !this.early) {
      this.early = true; LR.fx.pop('Too early!', LR.W / 2, LR.H * 0.32, '#ff5a3c', 26); LR.audio.bonk(); LR.vibrate(60);
    }
    if (this.x + 0.69 >= 0 && this.signalT == null) { this.signalT = this.time; LR.audio.tone(1200, 0.25, 'square', 0.2); LR.vibrate(30); }
    if (braking && this.react == null && this.signalT != null) this.react = this.time - this.signalT;
    if (f) this.usedF = true;
    if (r) this.usedR = true;

    const dec = (this.front * DEC_FRONT + this.rear * DEC_REAR) * (LR.weather.rain ? WET : 1);   // wet road: the tyres grip less, so it takes longer to stop
    this.pitch = U.lerp(this.pitch, -dec * 0.008, Math.min(1, dt * 8));
    const throttle = braking || this.signalT != null ? 0 : 0.6;
    this.v = Math.max(0, this.v - (dec + 0.25 - throttle * 0.25) * dt);
    if (this.signalT == null && !braking) this.v = U.approach(this.v, this.v0, 2 * dt);
    this.x += this.v * dt;
    if (dec > 5.5 && this.v > 1) this.skids.push(this.x);
    LR.audio.engineSet(1500 + this.v * 280, 0.06);

    if (this.signalT != null && this.react == null && this.time - this.signalT > 2.5) { this.react = 2.5; }
    if (this.v <= 0.01 && this.x > 0) {
      this.stopT += dt;
      if (this.stopT > 0.35) this.finish();
    } else this.stopT = 0;
    if (this.x > RED + 6) this.finish();
  };

  EBrake.prototype.finish = function () {
    this.done = 'done'; this.finished = true;
    LR.audio.engineStop();
    const fx = this.x + 0.69; // front tyre position relative to cones
    let stars, dem = 0, fail = false, reason = '';
    const both = this.usedF && this.usedR;
    if (fx > RED) { stars = 0; dem = 20; fail = true; reason = 'Overshot the red line'; LR.fx.show('OVERSHOT!', '#ff5a3c'); LR.audio.bad(); LR.vibrate([100, 50, 100]); }
    else if (fx < YELLOW) { stars = 1; dem = 6; reason = 'Stopped before the yellow line'; LR.fx.show('TOO SHORT!', '#ff9f3c'); LR.audio.bonk(); }
    else {
      stars = 3;
      if (!both) { stars--; dem += 3; }
      if (this.early) { stars--; dem += 3; }
      if (this.react != null && this.react > 0.8) { stars--; dem += 2; }
      stars = Math.max(1, stars);
      LR.fx.show(['', 'OK!', 'GREAT!', 'PERFECT!'][stars], '#ffd84d', 'In the zone!'); LR.audio.good();
    }
    if (!fail && fx < YELLOW) { if (!both) dem += 3; if (this.early) dem += 3; }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Entry speed', Math.round(this.v0 * 3.6) + ' km/h'], ['Stopped at', fx.toFixed(1) + ' m (zone ' + YELLOW + '–' + RED + ')'],
        ['Reaction', this.react == null ? '—' : Math.round(this.react * 1000) + ' ms'], ['Both brakes', both ? 'Yes' : 'No'], ['Braked early', this.early ? 'Yes' : 'No']] };
  };

  EBrake.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = Math.min(W / 8, H / 11);
    const gy = H * 0.6, camX = this.x;
    const X = (x) => W * 0.22 + (x - camX) * sc;
    // sky + city
    ui.sky(ctx, 0, 0, W, gy, '#7fd3ff', '#e4f7ff', W * 0.8, Math.max(LR.safeTop + 120, gy * 0.25));
    for (let i = -1; i < 8; i++) {
      const bx = ((i * 140 - camX * sc * 0.3) % (8 * 140) + 8 * 140) % (8 * 140) - 140;
      const bh = 80 + ((i * 53) % 5) * 22;
      ctx.fillStyle = i % 2 ? ui.atNight('#bfe3f5', '#2a3660') : ui.atNight('#a8d6ee', '#243055'); ctx.fillRect(bx, gy - bh - 40, 90, bh);
      if (LR.weather.night) {   // lit windows, some dark (fixed per building)
        for (let wy = gy - bh - 28; wy < gy - 52; wy += 20) for (let wx = 10; wx < 80; wx += 22) {
          const on = Math.sin(i * 7.3 + wx * 1.7 + wy * 0.37) > -0.2;
          ctx.fillStyle = on ? 'rgba(255,214,120,0.85)' : 'rgba(10,16,40,0.5)'; ctx.fillRect(bx + wx, wy, 10, 10);
        }
      }
    }
    ctx.fillStyle = ui.atNight('#7cc95d', '#467a4a'); ctx.fillRect(0, gy - 40, W, 40);
    // road
    ctx.fillStyle = '#5d6470'; ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = '#4b515b'; ctx.fillRect(0, gy, W, 6);
    // dashed centre markings
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let m = Math.floor((camX - 10) / 3) * 3; m < camX + 10; m += 3) ctx.fillRect(X(m), gy + 0.9 * sc, 1.4 * sc, 6);
    // stop zone
    ctx.fillStyle = 'rgba(255,216,77,0.25)'; ctx.fillRect(X(YELLOW), gy + 4, (RED - YELLOW) * sc, 0.7 * sc);
    ctx.fillStyle = '#ffd400'; ctx.fillRect(X(YELLOW) - 4, gy + 4, 8, 0.7 * sc);
    ctx.fillStyle = '#ff2d3d'; ctx.fillRect(X(RED) - 4, gy + 4, 8, 0.7 * sc);
    // skid marks
    ctx.fillStyle = 'rgba(20,20,20,0.45)';
    for (const sx of this.skids) ctx.fillRect(X(sx + 0.69), gy - 1, 3, 3);
    // brake cones + sign
    for (const cx of [-0.15, 0.15]) {
      const px = X(cx * 3), r = 0.22 * sc;
      ctx.beginPath(); ctx.moveTo(px, gy - r * 2.2); ctx.lineTo(px + r, gy); ctx.lineTo(px - r, gy); ctx.closePath();
      ctx.fillStyle = '#ff7a1a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ctx.fillStyle = ui.INK; ctx.fillRect(X(0) - 2, gy - 2.4 * sc, 4, 1.6 * sc);
    ui.rr(ctx, X(0) - 34, gy - 2.6 * sc - 22, 68, 30, 8);
    ctx.fillStyle = this.signalT != null && !this.done && Math.floor(LR.time * 6) % 2 ? '#ff2d3d' : '#ffd84d'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, 'BRAKE', X(0), gy - 2.6 * sc - 7, 15, ui.INK, 'center', 800);

    // the tester waits on the grass beside the stop zone; with a tester placed on the map, the same share of the way along
    // (the map's course runs 49 m from its marker to its exit; owner's request)
    { const tr = LR.tester.rel('ebrake'), stop = (YELLOW + RED) / 2;
      LR.tester.stand(ctx, X(tr ? U.clamp(-APPROACH + (stop + APPROACH) * (tr.along / 49), -APPROACH + 2, RED + 2) : stop), gy - 8, 1.7 * sc, -1); }
    LR.bike.side(ctx, X(this.x), gy + 0.35 * sc, sc, { wheelRot: this.wheel, pitch: this.pitch, riderLean: -this.pitch * 2 });

    // HUD
    const barB = ui.topBar(ctx, LR.num('ebrake'), 'E-Brake', Math.round(this.v * 3.6) + ' km/h');
    // distance strip (minimap)
    const mx0 = 30, mx1 = W - 30, my = barB + 28;
    const M = (x) => mx0 + ((x + APPROACH) / (APPROACH + RED + 3)) * (mx1 - mx0);
    ui.rr(ctx, mx0 - 6, my - 10, mx1 - mx0 + 12, 20, 10); ctx.fillStyle = 'rgba(255,248,231,0.92)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.fillStyle = '#ffd400'; ctx.fillRect(M(YELLOW), my - 7, M(RED) - M(YELLOW), 14);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(M(0) - 2, my - 9, 4, 18);
    ctx.beginPath(); ctx.arc(M(U.clamp(this.x + 0.69, -APPROACH, RED + 3)), my, 7, 0, 7); ctx.fillStyle = '#2649c7'; ctx.fill(); ctx.stroke();

    if (!this.done) {
      const hint = this.x < -6 ? 'Get ready…' : this.x < 0 ? 'Wait for the cones…' : this.v > 0.5 ? 'BRAKE! Aim for the yellow zone' : '';
      ui.hint(ctx, hint, W / 2, barB + 72);
    }
    ui.button(ctx, this.bl.x, this.bl.y, this.bl.r, 'REAR', this.rDown, '#ff9f3c', 'left thumb');
    ui.button(ctx, this.br.x, this.br.y, this.br.r, 'FRONT', this.fDown, '#ff5a3c', 'right thumb');
  };
})();
