/* 5. Pylon Slalom — Tilt to Weave. The bike rolls up the lane at a steady speed; tilt the phone to steer
   (same handling as the Figure 8; owner's request), passing the cones on alternate sides.
   Dotted lines preview where the front (white) and rear (orange) tyres will go, as in the Figure 8.
   Touching a cone or the grass, or skipping a cone, is an immediate fail (owner's request). Both checks use the
   bike's width (BIKE_HALF). Otherwise stars come from too-sharp turns (leaning near the limit) and smoothness.
   Over-tilting = foot down. */
(function () {
  const U = LR.util, ui = LR.ui;
  const N_CONES = 7, CONE_R = 0.165, ROAD_HALF = 3, AXLE = 0.69;   // AXLE = tyre contact points ahead of/behind the bike's centre (m)
  const MAX_TURN = 2.2, FOOT = 46, SHARP = 30, LIMIT_T = 40;      // SHARP = tilt (deg) that counts as a too-sharp turn
  let GAP, BIKE_HALF, SPEED; // set per licence class in create()

  LR.games.slalom = {
    id: 'slalom', num: 5, title: 'Pylon Slalom', icon: '🔶', controls: 'tilt',
    tip: 'Tilt to weave round the cones!', demo: 'tilt',
    keys: 'Desktop: ← / → to tilt (or drag)',
    create: () => { const p = LR.P('slalom'); GAP = p.gap; BIKE_HALF = p.half; SPEED = p.speed; return new Slalom(); },
  };

  function Slalom() {
    this.cones = [];
    for (let i = 0; i < N_CONES; i++) this.cones.push({ x: 0, y: -(i + 1) * GAP, side: 0, vx: 0, vy: 0, rot: 0, fly: 0 });
    this.startY = 5.0; this.finishY = -(N_CONES + 1) * GAP + 0.8;
    Object.assign(this, { x: 0, y: this.startY, h: -Math.PI / 2, v: 0, lean: 0, time: 0, done: null, finished: false,
      sharp: 0, sharpT: 0, sharpAt: [], wig: 0, wigN: 0, prevLean: 0, prevDL: 0, cleared: 0, failAt: null, footT: 0,
      trailF: [], trailR: [], trailT: 0, hitF: false, hitR: false });
    this.camY = this.y - 2.5;
    this.layout();
  }

  Slalom.prototype.layout = function () { this.sc = Math.min(LR.W / 7.4, LR.H / 13); };
  Slalom.prototype.start = function () { LR.audio.engineStart(); };
  Slalom.prototype.stop = function () { LR.audio.engineStop(); };

  function tyres(x, y, h) { const c = Math.cos(h) * AXLE, s = Math.sin(h) * AXLE; return [x + c, y + s, x - c, y - s]; }
  // what the bike body (rear tyre → front tyre, ± BIKE_HALF) touches here: 'grass', a cone, or null
  Slalom.prototype.touch = function (x, y, h) {
    const [fx, fy, rx, ry] = tyres(x, y, h);
    if (Math.max(Math.abs(fx), Math.abs(rx)) + BIKE_HALF > ROAD_HALF) return 'grass';
    for (const c of this.cones) if (!c.fly && U.segDist(c.x, c.y, rx, ry, fx, fy) < CONE_R + BIKE_HALF) return c;
    return null;
  };

  Slalom.prototype.update = function (dt, active) {
    for (const c of this.cones) if (c.fly > 0) { c.fly += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += 12 * dt; c.vx *= 0.97; c.vy *= 0.97; }
    if (this.done) { if (this.done === 'success') { this.v = U.approach(this.v, 0, 3 * dt); this.move(dt, 0); } return; }
    if (!active) return;
    this.time += dt;
    const tilt = LR.input.tilt;
    this.v = U.approach(this.v, SPEED, 1.8 * dt);
    this.lean = U.clamp(tilt / 32, -1, 1);
    const py = this.y;
    this.move(dt, this.lean * MAX_TURN);
    LR.audio.engineSet(1900 + this.v * 520 + Math.abs(this.lean) * 450 + Math.sin(this.time * 7) * 40, 0.07);

    // smoothness: how jerky the steering is (change of the lean rate)
    const dl = (this.lean - this.prevLean) / dt;
    this.wig += Math.abs(dl - this.prevDL) * dt; this.wigN += dt; this.prevLean = this.lean; this.prevDL = dl;
    // too-sharp turn: leaning near the limit for a moment
    this.sharpT = Math.abs(tilt) >= SHARP ? this.sharpT + dt : 0;
    if (this.sharpT > 0.2 && this.sharpT - dt <= 0.2) {
      this.sharp++; this.sharpAt.push([this.x, this.y]);
      LR.fx.pop('Too sharp!', LR.W / 2, LR.H * 0.3, '#ff9f3c', 26); LR.audio.bonk();
    }

    // passing a cone: must be on the other side from the last one
    for (const c of this.cones) {
      if (c.side || !((py - c.y) * (this.y - c.y) <= 0)) continue;
      c.side = Math.sign(this.x - c.x) || 1;
      const prev = this.cones[this.cones.indexOf(c) - 1];
      if (prev && prev.side === c.side) { c.missed = true; return this.finish('missed'); }
      this.cleared++; LR.audio.blip && LR.audio.blip();
    }
    // touching a cone or the grass = immediate fail
    const [fx, fy, rx, ry] = tyres(this.x, this.y, this.h);
    this.hitF = Math.abs(fx) + BIKE_HALF > ROAD_HALF; this.hitR = Math.abs(rx) + BIKE_HALF > ROAD_HALF;
    const t = this.touch(this.x, this.y, this.h);
    if (t === 'grass') { this.failAt = [this.x, this.y]; return this.finish('grass'); }
    if (t) { this.failAt = [t.x, t.y]; t.fly = 0.001; t.vx = U.rand(-4, 4); t.vy = U.rand(-6, -3); LR.vibrate(120); return this.finish('cone'); }

    if (this.y < this.finishY) return this.finish('success');
    this.footT = Math.abs(tilt) > FOOT ? this.footT + dt : 0;
    if (this.footT > 0.35) return this.finish('foot');
    if (this.time > LIMIT_T || this.y > this.startY + 3) return this.finish('lost');
  };

  Slalom.prototype.move = function (dt, turn) {
    this.h += turn * dt * (this.v / SPEED);
    this.x += Math.cos(this.h) * this.v * dt;
    this.y += Math.sin(this.h) * this.v * dt;
    this.camY += (this.y - 2.5 - this.camY) * Math.min(1, dt * 2.5);
    this.trailT -= dt;
    if (this.trailT <= 0 && this.v > 0.1) {
      const [fx, fy, rx, ry] = tyres(this.x, this.y, this.h);
      this.trailF.push([fx, fy]); this.trailR.push([rx, ry]); this.trailT = 0.06;
      if (this.trailF.length > 600) { this.trailF.shift(); this.trailR.shift(); }
    }
  };

  // where both tyres go over the next ~1.2 s if the phone stays at this tilt
  Slalom.prototype.predict = function () {
    let x = this.x, y = this.y, h = this.h;
    const F = [], Rr = [], v = Math.max(this.v, 1), turn = this.lean * MAX_TURN;
    for (let i = 1; i <= 24; i++) {
      h += turn * 0.05 * (v / SPEED);
      x += Math.cos(h) * v * 0.05; y += Math.sin(h) * v * 0.05;
      if (i % 3 === 0) { const t = tyres(x, y, h); F.push([t[0], t[1], x, y, h]); Rr.push([t[2], t[3], x, y, h]); }
    }
    return { F, R: Rr };
  };

  Slalom.prototype.finish = function (kind) {
    this.done = kind; this.finished = true;
    const smooth = Math.round(U.clamp(100 - (this.wig / Math.max(1, this.wigN) - 2) * 6, 0, 100));
    let stars = 0, dem = 0, fail = false, reason = '';
    if (kind === 'success') {
      stars = this.sharp === 0 && smooth >= 60 ? 3 : this.sharp <= 1 ? 2 : this.sharp <= 3 ? 1 : 0;
      dem = this.sharp;
      LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', 'Smoothness ' + smooth + '%'); LR.audio.good();
    } else {
      fail = true; dem = 20; LR.audio.engineStop(); LR.audio.bad(); LR.vibrate([100, 50, 100]);
      reason = { grass: 'Rode onto the grass', cone: 'Hit a cone', missed: 'Skipped a cone', foot: 'Foot down', lost: 'Lost the course' }[kind];
      LR.fx.show({ grass: 'ON THE GRASS!', cone: 'CONE HIT!', missed: 'MISSED CONE!', foot: 'FOOT DOWN!', lost: 'LOST!' }[kind], '#ff5a3c');
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Cones cleared', this.cleared + ' / ' + N_CONES], ['Stayed on road', kind === 'grass' ? 'No' : 'Yes'], ['Hit a cone', kind === 'cone' ? 'Yes' : 'No'],
        ['Too-sharp turns', String(this.sharp)], ['Smoothness', smooth + '%']] };
  };

  Slalom.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc, X = (x) => W / 2 + x * sc, Y = (y) => H * 0.55 + (y - this.camY) * sc;
    // grass with mowing stripes, road and white edge lines, as in the Figure 8 and Crank (owner's request)
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7cc458';
    for (let i = -((this.camY * sc) % 60) - 60; i < H; i += 60) ctx.fillRect(0, i, W, 30);
    const rw = 2 * ROAD_HALF * sc, ew = 0.15 * sc;   // edge line sits just inside the road's edge, so the grass rule is unchanged
    ctx.fillStyle = '#e9ecef'; ctx.fillRect(W / 2 - rw / 2, 0, rw, H);
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(W / 2 - rw / 2 + ew, 0, rw - 2 * ew, H);
    // start line just under the front of the bike, as in the Crank (owner's request), and chequered finish
    const sy = Y(this.startY - 0.55);
    ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 - rw / 2 + ew, sy - 2.5, rw - 2 * ew, 5);
    ui.text(ctx, 'START', X(-1.8), sy + 16, 16, '#fff');
    for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(W / 2 - rw / 2 + (k * rw) / 10, Y(this.finishY) - 5, rw / 10, 10); }
    ui.text(ctx, 'FINISH', W / 2, Y(this.finishY) - 22, 20, '#fff');

    // too-sharp markers and the fail spot
    for (const [x, y] of this.sharpAt) { ctx.beginPath(); ctx.arc(X(x), Y(y), 10, 0, 7); ctx.strokeStyle = '#ff9f3c'; ctx.lineWidth = 3; ctx.stroke(); }
    if (this.failAt) { ctx.beginPath(); ctx.arc(X(this.failAt[0]), Y(this.failAt[1]), 16, 0, 7); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 4; ctx.stroke(); }
    // tyre trails: front white, rear orange
    const trail = (pts, color) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke(); };
    trail(this.trailF, 'rgba(255,255,255,0.55)');
    trail(this.trailR, 'rgba(255,150,40,0.8)');
    // cones (green ring once passed on the right side)
    for (const c of this.cones) {
      ctx.save(); ctx.translate(X(c.x), Y(c.y)); ctx.rotate(c.rot);
      const r = ui.coneR(sc);   // the same top-view cone as every other course (owner's request)
      if (c.side && !c.missed && !c.fly) { ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 7); ctx.strokeStyle = 'rgba(63,191,95,0.8)'; ctx.lineWidth = 3; ctx.stroke(); }
      ui.cone(ctx, 0, 0, r, c.missed ? '#ff3b30' : '#ff7a1a');
      ctx.restore();
    }
    // prediction dots (red where the bike would touch a cone or the grass)
    if (!this.done) {
      const pr = this.predict(), n = pr.F.length + 1;
      const dots = (pts, r, color) => pts.forEach(([x, y, bx, by, bh], i) => {
        ctx.globalAlpha = 1 - i / n; ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, 7);
        ctx.fillStyle = this.touch(bx, by, bh) ? '#ff2d3d' : color; ctx.fill();
      });
      dots(pr.F, 4, '#fff'); dots(pr.R, 4.5, '#ff9628');
      ctx.globalAlpha = 1;
    }
    // on the grass verge, on the side and as far along as the map's tester stands (owner's request); 3 m in on the left otherwise
    { const tr = LR.tester.rel('slalom'), side = tr && tr.side < 0 ? 1 : -1, along = tr ? U.clamp(tr.along, 0.5, this.startY - this.finishY - 1) : 3;
      LR.tester.top(ctx, X(side * (ROAD_HALF + 0.42)), Y(this.startY - along), sc * 0.8, X(this.x), Y(this.y)); }
    LR.bike.top(ctx, X(this.x), Y(this.y), this.h, sc, { lean: this.lean, steer: this.lean * 0.25 });
    // tyre contact markers
    const [tfx, tfy, trx, try_] = tyres(this.x, this.y, this.h);
    ctx.beginPath(); ctx.arc(X(trx), Y(try_), 5, 0, 7); ctx.fillStyle = this.hitR ? '#ff2d3d' : '#ff9628'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(tfx), Y(tfy), 5, 0, 7); ctx.fillStyle = this.hitF ? '#ff2d3d' : '#fff'; ctx.fill(); ctx.stroke();

    ui.topBar(ctx, LR.num('slalom'), 'Pylon Slalom', `Cones ${this.cleared}/${N_CONES}`);
    ui.tiltMeter(ctx, W / 2, H - 46, LR.input.tilt, FOOT);
    if (!LR.input.hasGyro && this.time < 3) ui.hint(ctx, 'No gyro: drag left/right or use ← →', W / 2, H - 120);
  };
})();
