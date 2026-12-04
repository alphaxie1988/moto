/* 5. Pylon Slalom — Swipe Snake. Draw ONE continuous line from START to FINISH weaving
   around every cone, then watch the bike ride it. Touching a cone or the grass
   is an immediate fail; otherwise scored on too-tight turns and smoothness. */
(function () {
  const U = LR.util, ui = LR.ui;
  const N_CONES = 7, CONE_R = 0.15, RIDE_SPEED = 7;
  let GAP, BIKE_HALF, MIN_R; // set per licence class in create()

  LR.games.slalom = {
    id: 'slalom', num: 5, title: 'Pylon Slalom', icon: '🔶', controls: 'touch',
    tip: "Draw around every cone!", demo: 'draw',
    keys: 'Desktop: draw with the mouse',
    create: () => { const p = LR.P('slalom'); GAP = p.gap; BIKE_HALF = p.half; MIN_R = p.minR; return new Slalom(); },
  };

  function Slalom() {
    this.cones = [];
    for (let i = 0; i < N_CONES; i++) this.cones.push({ x: 0, y: -(i + 1) * GAP, hit: false, vx: 0, vy: 0, rot: 0, fly: 0 });
    Object.assign(this, { phase: 'draw', raw: [], drawId: null, path: null, s: 0, time: 0, done: null, finished: false,
      msg: '', msgT: 0, eval: null, pi: 0 });
    this.layout();
  }

  Slalom.prototype.layout = function () {
    const W = LR.W, H = LR.H, top = LR.safeTop + 64;
    this.startY = 2.0; this.finishY = -(N_CONES + 1) * GAP;
    const span = this.startY - this.finishY + 1.6;
    this.sc = Math.min((H - top - 40) / span, W / 7);
    this.ox = W / 2;
    this.oy = top + 10 + (-this.finishY + 0.8) * this.sc;
    this.rw = Math.min(W - 30, 6 * this.sc);          // road width in px (grass either side)
    this.roadHalf = this.rw / 2 / this.sc;            // road half-width in metres
  };
  Slalom.prototype.toW = function (px, py) { return [(px - this.ox) / this.sc, (py - this.oy) / this.sc]; };

  Slalom.prototype.pointer = function (type, p) {
    if (this.phase !== 'draw' || !this.active) return;
    const [wx, wy] = this.toW(p.x, p.y);
    if (type === 'down') {
      if (wy > this.startY - 1.6 && wy < this.startY + 0.9 && Math.abs(wx) < 3) {
        this.drawId = p.id; this.raw = [[wx, wy]];
      } else { this.say('Start on the green START box!'); }
    } else if (type === 'move' && p.id === this.drawId) {
      const last = this.raw[this.raw.length - 1];
      if (U.dist(last[0], last[1], wx, wy) > 0.08) this.raw.push([wx, wy]);
    } else if ((type === 'up' || type === 'cancel') && p.id === this.drawId) {
      this.drawId = null;
      if (wy < this.finishY + 0.8) this.evaluate();
      else { this.raw = []; this.say('Keep your finger down all the way to FINISH!'); LR.audio.bonk(); }
    }
  };
  Slalom.prototype.say = function (m) { this.msg = m; this.msgT = 2.2; };

  function resample(pts, step) {
    const out = [pts[0]];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = out[out.length - 1];
      const [bx, by] = pts[i];
      let d = U.dist(ax, ay, bx, by);
      while (acc + d >= step) {
        const t = (step - acc) / d;
        ax = ax + (bx - ax) * t; ay = ay + (by - ay) * t;
        out.push([ax, ay]); d = U.dist(ax, ay, bx, by); acc = 0;
      }
      acc += d;
    }
    return out;
  }

  Slalom.prototype.evaluate = function () {
    const step = 0.25;
    let pts = resample(this.raw, step);
    if (pts.length < 6) { this.raw = []; this.say('Draw a longer line!'); return; }
    // light smoothing for riding
    const sm = pts.map((p, i) => {
      if (i < 2 || i > pts.length - 3) return p;
      let x = 0, y = 0; for (let k = -2; k <= 2; k++) { x += pts[i + k][0]; y += pts[i + k][1]; } return [x / 5, y / 5];
    });
    pts = sm;
    // headings, curvature, wiggle
    const hd = [];
    for (let i = 1; i < pts.length; i++) hd.push(Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]));
    let tight = 0, inTight = false, wig = 0;
    const tightAt = [];
    const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    for (let i = 1; i < hd.length; i++) {
      const dh = wrap(hd[i] - hd[i - 1]);
      // turn radius over a 3-step (0.75 m) chord, only inside the slalom section
      const y = pts[i][1];
      if (i >= 3 && y < this.startY - 1.2 && y > this.finishY + 1.2) {
        const r = (3 * step) / Math.max(1e-4, Math.abs(wrap(hd[i] - hd[i - 3])));
        if (r < MIN_R) { if (!inTight) { tight++; tightAt.push(pts[i]); } inTight = true; } else inTight = false;
      }
      if (i > 1) wig += Math.abs(dh - wrap(hd[i - 1] - hd[i - 2]));
    }
    const smooth = Math.round(U.clamp(100 - (wig / hd.length - 0.03) * 350, 0, 100));
    // cones: side at crossing + clearance
    let missed = 0, prevSide = 0;
    for (const c of this.cones) {
      let side = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        if ((ay - c.y) * (by - c.y) <= 0 && ay !== by) { const x = ax + ((c.y - ay) / (by - ay)) * (bx - ax); side = Math.sign(x - c.x) || 1; break; }
      }
      c.side = side;
      if (!side || (prevSide && side === prevSide)) { missed++; c.missed = true; }
      prevSide = side || prevSide;
    }
    // immediate fails, whichever the bike reaches first along the line:
    // grass = the bike's side (centre ± half width) touches the grass; cone = the bike touches a cone
    let failAt = -1, failWhy = '', failCone = null;
    for (let i = 0; i < pts.length && failAt < 0; i++) {
      if (Math.abs(pts[i][0]) + BIKE_HALF > this.roadHalf) { failAt = i; failWhy = 'grass'; break; }
      if (i === 0) continue;
      for (const c of this.cones) {
        if (U.segDist(c.x, c.y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < CONE_R + BIKE_HALF) { failAt = i; failWhy = 'cone'; failCone = c; break; }
      }
    }
    this.path = pts; this.headings = hd;
    this.eval = { missed, tight, smooth, tightAt, failAt, failWhy, failCone };
    this.phase = 'ride'; this.s = 0; this.pi = 0;
    LR.audio.go(); LR.audio.engineStart();
  };

  Slalom.prototype.update = function (dt, active) {
    this.active = active;
    this.msgT -= dt;
    for (const c of this.cones) if (c.fly > 0) { c.fly += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += 12 * dt; c.vx *= 0.97; c.vy *= 0.97; }
    if (this.phase === 'draw') { if (active) this.time += dt; return; }
    if (this.phase === 'ride') {
      this.s += RIDE_SPEED * dt;
      const idx = Math.min(this.path.length - 1, Math.floor(this.s / 0.25));
      this.pi = idx;
      LR.audio.engineSet(3000 + Math.sin(this.s) * 400, 0.06);
      const [bx, by] = this.path[idx];
      const e = this.eval;
      if (e.failAt >= 0 && idx >= e.failAt) {
        this.pi = e.failAt; LR.audio.engineStop(); LR.audio.bonk(); LR.vibrate(120);
        const c = e.failCone;
        if (c) { c.fly = 0.001; c.vx = U.rand(-4, 4); c.vy = U.rand(-6, -3); }
        this.finish(e.failWhy); return;
      }
      for (const c of this.cones) {
        if (c.missed && !c.flagged && by < c.y) { c.flagged = true; LR.fx.pop('Missed!', this.ox + c.x * this.sc, this.oy + c.y * this.sc, '#ff5a3c', 24); LR.audio.bad(); }
      }
      if (idx >= this.path.length - 1) { LR.audio.engineStop(); this.finish(); }
    }
  };

  Slalom.prototype.finish = function (why) {
    this.phase = 'done'; this.finished = true; this.done = 'done';
    const e = this.eval;
    let stars, dem = e.tight, fail = false, reason = '';
    if (why === 'grass') { stars = 0; dem = 20; fail = true; reason = 'Rode onto the grass'; LR.fx.show('ON THE GRASS!', '#ff5a3c'); LR.audio.bad(); }
    else if (why === 'cone') { stars = 0; dem = 20; fail = true; reason = 'Hit a cone'; LR.fx.show('CONE HIT!', '#ff5a3c'); LR.audio.bad(); }
    else if (e.missed) { stars = 0; dem = 20; fail = true; reason = 'Skipped a cone'; LR.fx.show('MISSED CONE!', '#ff5a3c'); LR.audio.bad(); }
    else {
      const faults = e.tight * 0.5;
      stars = faults === 0 && e.smooth >= 60 ? 3 : faults <= 1 ? 2 : faults <= 3 ? 1 : 0;
      LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', 'Smoothness ' + e.smooth + '%'); LR.audio.good();
    }
    this.result = { stars, demerits: dem, fail, reason,
      stats: [['Cones cleared', N_CONES - e.missed + ' / ' + N_CONES], ['Stayed on road', why === 'grass' ? 'No' : 'Yes'], ['Hit a cone', why === 'cone' ? 'Yes' : 'No'], ['Too-tight turns', String(e.tight)], ['Smoothness', e.smooth + '%']] };
  };

  Slalom.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, sc = this.sc, X = (x) => this.ox + x * sc, Y = (y) => this.oy + y * sc;
    ctx.fillStyle = '#86cf62'; ctx.fillRect(0, 0, W, H);
    // road
    const rw = this.rw;
    ctx.fillStyle = '#666d79'; ctx.fillRect(W / 2 - rw / 2, 0, rw, H);
    ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 - rw / 2, 0, 4, H); ctx.fillRect(W / 2 + rw / 2 - 4, 0, 4, H);
    // start / finish boxes
    ui.rr(ctx, W / 2 - rw / 2 + 10, Y(this.startY - 1.6), rw - 20, 2.5 * sc, 12);
    ctx.fillStyle = 'rgba(63,191,95,0.55)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2f8f47'; ctx.stroke();
    ui.text(ctx, 'START', W / 2, Y(this.startY - 0.35), 20, '#fff');
    for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#222' : '#fff'; ctx.fillRect(W / 2 - rw / 2 + (k * rw) / 10, Y(this.finishY + 0.8) - 5, rw / 10, 10); }
    ui.text(ctx, 'FINISH', W / 2, Y(this.finishY + 0.8) - 22, 20, '#fff');

    // tight-turn markers
    if (this.eval && this.phase !== 'draw') for (const [x, y] of this.eval.tightAt) { ctx.beginPath(); ctx.arc(X(x), Y(y), 10, 0, 7); ctx.strokeStyle = '#ff9f3c'; ctx.lineWidth = 3; ctx.stroke(); }

    // grass / cone touch marker
    if (this.eval && this.eval.failAt >= 0 && this.phase === 'done') {
      const [gx, gy] = this.path[this.eval.failAt];
      ctx.beginPath(); ctx.arc(X(gx), Y(gy), 16, 0, 7); ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 4; ctx.stroke();
    }
    // drawn line
    const pts = this.path || this.raw;
    if (pts.length > 1) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
    }
    // cones
    for (const c of this.cones) {
      ctx.save(); ctx.translate(X(c.x), Y(c.y)); ctx.rotate(c.rot);
      const r = Math.max(11, 0.3 * sc);
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, r * 0.7); ctx.lineTo(-r * 0.8, r * 0.7); ctx.closePath();
      ctx.fillStyle = '#ff7a1a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-r * 0.42, -r * 0.05, r * 0.84, r * 0.22);
      ctx.restore();
    }
    // bike
    if (this.phase === 'draw') {
      LR.bike.top(ctx, X(0), Y(this.startY + 0.2), -Math.PI / 2, sc, {});
    } else {
      const i = Math.min(this.pi, this.path.length - 1), [bx, by] = this.path[i];
      const h = this.headings[Math.min(i, this.headings.length - 1)];
      const h2 = this.headings[Math.min(i + 3, this.headings.length - 1)];
      let dh = h2 - h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      LR.bike.top(ctx, X(bx), Y(by), h, sc, { lean: U.clamp(dh * 3, -1, 1), steer: U.clamp(dh, -0.4, 0.4) });
    }
    ui.topBar(ctx, LR.num('slalom'), 'Pylon Slalom', this.phase === 'draw' ? 'Draw!' : 'Riding…');
    if (this.phase === 'draw' && this.active) {
      const m = this.msgT > 0 ? this.msg : this.drawId != null ? 'Weave around every cone… stay off the grass!' : 'Touch START and draw to FINISH';
      ui.hint(ctx, m, W / 2, H - 34);
    }
  };
})();
