/* 0. Bike Handling (Class 2 only, before the Slope). Three stations with the engine off:
   1. Lay it down + lift it up (rear view): hold the grip and drag. The bike is heavy: gravity pulls harder the
      further it leans and your strength is capped (GRIP). Lower it gently; slamming it down or letting go = dropped
      (immediate fail). Lifting past upright topples it over the other side (immediate fail).
   2. Push it round a full figure 8 (top view), shaped like an infinity sign (owner's request): start on the far left
      facing south, round the left lobe anticlockwise, across the middle X, round the right lobe clockwise, back across
      and over the top of the left lobe into the START box. Drag ahead of the bike to walk it; a finger behind rolls it
      back. It's done on the road: white lines mark the lane and a cone stands in the middle of each loop (owner's request);
      a wheel past a line = demerits.
   3. Main stand (side view): tap when the power needle is in the green. Too weak / too hard = demerits, 3 misses = fail. */
(function () {
  const U = LR.util, ui = LR.ui;
  const JACKET = '#e8473f', VEST = '#ffe03a', JEANS = '#2b3a63', INK = '#17181c';
  // rear-view physics (radians, rad/s)
  const G = 8, K = 30, D = 7, A_DOWN = 1.25, TOPPLE = -0.5, GRIP_R = 0.42, GRIP_Y = -1.2;
  // push course (metres; x east, y south)
  // infinity-sign 8: two round lobes (centres ±C, radius RL) joined by an X through the middle
  const C = 2.7, RL = 2.1, AXLE = 0.69, VMAX = 1.5, BACK = 0.5, MINR = 1.0;
  const START = [-C - RL, 0];   // far left of the left lobe; the bike starts here facing south and finishes here
  let GRIP, SAFE, LANEH, ZONE; // set per licence class in create()

  LR.games.handling = {
    id: 'handling', num: 0, title: 'Bike Handling', icon: '💪', controls: 'touch',
    tip: 'Ease it down, lift it up, push the 8, centre stand!', demo: 'lift',
    keys: 'Desktop: drag with the mouse, click to stand',
    create: () => {
      const p = LR.P('handling') || {};
      GRIP = p.grip || 8.6; SAFE = p.safe || 1.3; LANEH = p.lane || 0.75; ZONE = p.zone || 0.14;
      PATH = PATH || route();
      return new Handling();
    },
  };

  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  function Handling() {
    Object.assign(this, {
      phase: 'down', time: 0, dem: 0, finished: false, msg: '', msgT: 0,
      // rear view
      a: 0, w: 0, hold: null, restT: 0, softness: '', settle: 0, wobbled: false,
      // push
      x: START[0], y: START[1], h: Math.PI / 2, v: 0, steer: 0, target: null, prog: 0,
      out: false, offs: 0, walk: 0,
      // stand
      needle: 0, nt: 0, tries: 0, standT: -1, rock: 0,
    });
    this.layout();
  }

  // the 8's centreline, in riding order (~0.1 m apart). Screen coords: y south, so on a circle a decreasing angle is
  // anticlockwise. Tangent points of the X lines through the origin sit at ±AL from each lobe centre's +x/-x side.
  function route() {
    const pts = [], AL = Math.acos(RL / C), st = 0.1 / RL;
    const arc = (cx, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) / st); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + RL * Math.cos(a), RL * Math.sin(a)]); } };
    const seg = (a, b) => { const n = Math.ceil(U.dist(a[0], a[1], b[0], b[1]) / 0.1); for (let i = 0; i < n; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
    const kx = RL * Math.cos(AL), ky = RL * Math.sin(AL);
    arc(-C, Math.PI, AL);                                   // left lobe: far left → bottom → lower right (anticlockwise)
    seg([-C + kx, ky], [C - kx, -ky]);                        // up across the middle
    arc(C, Math.PI + AL, 3 * Math.PI - AL);                   // right lobe: top → far right → bottom (clockwise)
    seg([C - kx, ky], [-C + kx, -ky]);                        // up across the middle again
    arc(-C, 2 * Math.PI - AL, Math.PI);                       // left lobe: top → back to the far left
    pts.push([START[0], START[1]]);
    return pts;
  }
  let PATH = null;
  function laneDist(x, y) {
    let d = 1e9;
    for (let i = 1; i < PATH.length; i += 1) d = Math.min(d, U.segDist(x, y, PATH[i - 1][0], PATH[i - 1][1], PATH[i][0], PATH[i][1]));
    return d;
  }

  Handling.prototype.layout = function () {
    const W = LR.W, H = LR.H, top = LR.safeTop + 64;
    // rear view
    this.sR = Math.min(W / 3.4, (H - top - 230) / 2.1);
    this.cx = W * 0.36; this.gy = top + 40 + 1.95 * this.sR;
    // push view: the whole 8 (x ±(C+RL+lane), y ±(RL+lane)) centred in the space under the top bar
    const hw = C + RL + LANEH + 0.4, hh = RL + LANEH + 0.6;
    this.sP = Math.min(W / (2 * hw), (H - top - 120) / (2 * hh));
    this.ox = W / 2; this.oy = top + 40 + (H - top - 120) / 2;
    // side view
    this.sS = Math.min(W / 3.1, (H - top) / 4);
    this.sx = W * 0.52; this.sy = top + 40 + 2.2 * this.sS;
  };

  // grip point (handlebar end on the right) in screen px for bike angle a
  Handling.prototype.gripAt = function (a) {
    const lx = GRIP_R, ly = GRIP_Y, s = this.sR;
    return [this.cx + (lx * Math.cos(a) - ly * Math.sin(a)) * s, this.gy + (lx * Math.sin(a) + ly * Math.cos(a)) * s];
  };
  Handling.prototype.say = function (m) { this.msg = m; this.msgT = 2.2; };
  Handling.prototype.toW = function (p) { return [(p.x - this.ox) / this.sP, (p.y - this.oy) / this.sP]; };

  Handling.prototype.pointer = function (type, p) {
    if (!this.active || this.finished) return;
    const ph = this.phase;
    if (ph === 'down' || ph === 'up') {
      if (type === 'down') {
        const [gx, gy] = this.gripAt(this.a);
        if (U.dist(p.x, p.y, gx, gy) < 70) { this.hold = { id: p.id, x: p.x, y: p.y }; LR.vibrate(15); }
        else this.say('Grab the handlebar grip!');
      } else if (this.hold && p.id === this.hold.id) {
        if (type === 'move') { this.hold.x = p.x; this.hold.y = p.y; } else this.hold = null;
      }
    } else if (ph === 'push') {
      if (type === 'down' || (type === 'move' && this.target && p.id === this.target.id)) { const [wx, wy] = this.toW(p); this.target = { id: p.id, x: wx, y: wy }; }
      else if ((type === 'up' || type === 'cancel') && this.target && p.id === this.target.id) this.target = null;
    } else if (ph === 'stand' && type === 'down' && this.standT < 0 && this.rock <= 0) this.heave();
  };

  Handling.prototype.update = function (dt, active) {
    this.active = active;
    this.msgT -= dt;
    if (this.finished) { if (this.standT >= 0) this.standT += dt; return; }
    if (!active) return;
    this.time += dt;
    if (this.phase === 'down' || this.phase === 'up' || this.phase === 'downOK') this.updRear(dt);
    else if (this.phase === 'push') this.updPush(dt);
    else if (this.phase === 'stand') this.updStand(dt);
  };

  /* ---------- 1. lay down / lift up ---------- */
  Handling.prototype.updRear = function (dt) {
    if (this.phase === 'downOK') { this.restT += dt; if (this.restT > 1.0) { this.phase = 'up'; this.hold = null; } return; }
    // balanced upright on the side stand until you grab it to lay it down
    if (this.phase === 'down' && !this.hold && Math.abs(this.a) < 0.02 && Math.abs(this.w) < 0.01) return;
    let acc = G * Math.sin(this.a) - 0.3 * this.w;
    if (this.hold) {
      const f = U.clamp(Math.atan2(this.hold.x - this.cx, this.gy - this.hold.y) - Math.atan2(GRIP_R, -GRIP_Y), -0.7, A_DOWN + 0.2);
      acc += U.clamp(K * (f - this.a) - D * this.w, -GRIP, GRIP);
    }
    this.w += acc * dt; this.a += this.w * dt;
    if (this.a >= A_DOWN) {               // hits the ground (resting on bar end + peg)
      const hit = this.w; this.a = A_DOWN; this.w = 0;
      if (hit > SAFE) return this.fail('Dropped the bike', 'DROPPED!');
      if (this.phase === 'down' && this.a === A_DOWN) {
        if (hit > SAFE * 0.65) { this.dem += 2; this.softness = 'A bit hard'; this.say('A bit hard! +2'); LR.audio.bonk(); }
        else { this.softness = 'Gentle'; LR.audio.good(); }
        LR.fx.pop(this.softness === 'Gentle' ? 'Gently down!' : 'Thud!', LR.W / 2, this.gy - 2.2 * this.sR, this.softness === 'Gentle' ? '#3fbf5f' : '#ff9f3c', 34);
        LR.vibrate(40); this.phase = 'downOK'; this.restT = 0; this.hold = null;
      }
    }
    if (this.a < -0.2 && !this.wobbled) { this.wobbled = true; this.dem += 2; this.say('Whoa, too far! +2'); LR.audio.bonk(); LR.vibrate(30); }
    if (this.a < TOPPLE) return this.fail('Pushed the bike over the other side', 'TOPPLED!');
    if (this.phase === 'up' && this.hold && Math.abs(this.a) < 0.06 && Math.abs(this.w) < 0.4) {
      this.settle += dt;
      if (this.settle > 0.5) {
        LR.fx.pop('Upright!', LR.W / 2, this.gy - 2.2 * this.sR, '#3fbf5f', 38); LR.audio.good(); LR.vibrate(40);
        this.phase = 'push'; this.hold = null; this.a = 0; this.w = 0; LR.tester.calm();   // new step, new view: no leftover reaction
      }
    } else this.settle = 0;
  };

  /* ---------- 2. push the figure 8 ---------- */
  Handling.prototype.updPush = function (dt) {
    let vT = 0, turn = 0;
    if (this.target) {
      // walk toward the finger: further ahead = faster (up to walking pace). A finger behind the bike rolls it back slowly.
      const dx = this.target.x - this.x, dy = this.target.y - this.y, dist = Math.hypot(dx, dy);
      const dh = wrap(Math.atan2(dy, dx) - this.h);
      const k = U.clamp((dist - 0.4) / 1.0, 0, 1);
      if (Math.abs(dh) < 2.0) { vT = k * VMAX * (1 - Math.abs(dh) / 3.2); turn = dh; }
      else { vT = -k * BACK; turn = wrap(dh + Math.PI); }
    }
    this.v = U.approach(this.v, vT, (vT > this.v ? 2.2 : 3.5) * dt);
    const maxTurn = Math.abs(this.v) / MINR;
    this.steer = U.clamp(turn * 2.5, -maxTurn, maxTurn);   // turns about the centre, so reversing swings the rear toward the finger
    this.h += this.steer * dt;
    this.x += Math.cos(this.h) * this.v * dt; this.y += Math.sin(this.h) * this.v * dt;
    this.walk += Math.abs(this.v) * dt;

    // lane: both tyres must stay inside the white lines
    const tyres = [[this.x + Math.cos(this.h) * AXLE, this.y + Math.sin(this.h) * AXLE], [this.x - Math.cos(this.h) * AXLE, this.y - Math.sin(this.h) * AXLE]];
    const off = tyres.some(([tx, ty]) => laneDist(tx, ty) > LANEH);
    if (off && !this.out) {
      this.offs++; this.dem += 2; LR.audio.bonk(); LR.vibrate(40);
      LR.fx.pop('Over the line! +2', this.ox + this.x * this.sP, this.oy + this.y * this.sP - 30, '#ff5a3c', 24);
    }
    this.out = off;

    // progress along the 8, in order: only look a little behind/ahead of the furthest point so the X crossing can't skip a lobe
    const n = PATH.length;
    let bi = this.prog, bd = 1e9;
    for (let i = Math.max(0, this.prog - 10); i < Math.min(n, this.prog + 25); i++) {
      const d = U.dist(PATH[i][0], PATH[i][1], this.x, this.y);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bd < LANEH + 0.6 && bi > this.prog) this.prog = bi;

    const loops = this.prog >= n - 12;
    if (loops && !this.loopsSaid) { this.loopsSaid = true; LR.audio.good(); this.say('Full 8! Stop in the START box'); }
    const inBox = Math.abs(this.x - START[0]) < 0.75 && Math.abs(this.y - START[1]) < 1.2;
    if (loops && inBox && Math.abs(this.v) < 0.15 && !this.target) {
      LR.fx.pop('Parked!', LR.W / 2, LR.H * 0.4, '#3fbf5f', 40); LR.audio.good();
      this.phase = 'stand'; this.nt = 0; LR.tester.calm();
    }
  };

  /* ---------- 3. main stand ---------- */
  Handling.prototype.updStand = function (dt) {
    if (this.rock > 0) { this.rock -= dt; return; }
    if (this.standT >= 0) { this.standT += dt; if (this.standT > 0.9) this.finish(); return; }
    this.nt += dt;
    this.needle = 0.5 - 0.5 * Math.cos(this.nt * 4.2);   // 0..1 power
  };
  Handling.prototype.zone = function () { return [0.72 - ZONE / 2, 0.72 + ZONE / 2]; };
  Handling.prototype.heave = function () {
    const [z0, z1] = this.zone(), n = this.needle;
    if (n >= z0 && n <= z1) { this.standT = 0; LR.audio.good(); LR.vibrate([30, 40, 60]); LR.fx.pop('On the stand!', LR.W / 2, LR.H * 0.3, '#3fbf5f', 38); return; }
    this.tries++; this.dem += 2; this.rock = 0.9; this.rockDir = n < z0 ? -1 : 1; LR.audio.bonk(); LR.vibrate(50);
    LR.fx.pop(n < z0 ? 'Too weak! +2' : 'Too hard! +2', LR.W / 2, LR.H * 0.3, '#ff5a3c', 30);
    if (this.tries >= 3) this.fail('Could not put it on the main stand', 'NO STAND!');
  };

  /* ---------- result ---------- */
  Handling.prototype.fail = function (reason, banner) {
    this.finished = true; this.hold = null; this.target = null;
    LR.fx.show(banner, '#ff5a3c'); LR.audio.bad(); LR.vibrate([80, 40, 120]);
    this.result = { stars: 0, demerits: 20, fail: true, reason, stats: this.stats() };
  };
  Handling.prototype.finish = function () {
    this.finished = true;
    const d = this.dem, stars = d === 0 ? 3 : d <= 3 ? 2 : d <= 6 ? 1 : 0;
    LR.fx.show(['OOPS!', 'OK!', 'GREAT!', 'PERFECT!'][stars], stars ? '#ffd84d' : '#ff5a3c', d + ' demerit pts');
    this.result = { stars, demerits: d, fail: false, reason: '', stats: this.stats() };
  };
  Handling.prototype.stats = function () {
    return [['Laid down', this.softness || '-'], ['Line touches', String(this.offs)],
      ['Stand tries', String(this.tries + (this.standT >= 0 ? 1 : 0))], ['Time', this.time.toFixed(1) + ' s']];
  };

  /* ---------- drawing ---------- */
  // standing/squatting person seen from the side: feet at (fx, gy), hands at (hx, hy). px units, s = px per metre.
  function person(ctx, fx, gy, hands, s, face = -1) {
    const hy = Math.min(...hands.map((h) => h[1]));
    const hip = Math.min(gy - 0.5 * s, Math.max(gy - 0.92 * s, hy + 0.15 * s));   // squats when the hands go low
    const sq = U.clamp((hip - (gy - 0.92 * s)) / (0.42 * s), 0, 1);
    const knee = [fx + face * sq * 0.32 * s, (gy + hip) / 2 - sq * 0.05 * s];   // knees bend forward, towards the bike (owner asked for it mirrored)
    const shx = fx + face * (0.08 + sq * 0.2) * s, shy = hip - (0.6 - sq * 0.12) * s;
    const L = (x1, y1, x2, y2, w, c) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
    L(fx, gy - 0.05 * s, knee[0], knee[1], 0.15 * s, JEANS); L(knee[0], knee[1], fx, hip, 0.16 * s, JEANS);
    ui.rr(ctx, fx - 0.1 * s + face * 0.06 * s, gy - 0.1 * s, 0.2 * s, 0.1 * s, 0.04 * s); ctx.fillStyle = INK; ctx.fill();
    L(fx, hip, shx, shy, 0.34 * s, JACKET); L(fx, hip - 0.04 * s, shx, shy + 0.02 * s, 0.24 * s, VEST);
    for (const [hx, hy2] of hands) { L(shx, shy, hx, hy2, 0.1 * s, JACKET); ctx.beginPath(); ctx.arc(hx, hy2, 0.055 * s, 0, 7); ctx.fillStyle = INK; ctx.fill(); }
    LR.bike.helmetSide(ctx, shx + face * 0.04 * s, shy - 0.22 * s, 0.16 * s, face);   // with its visor down, as on the bike (owner's request)
  }

  Handling.prototype.draw = function (ctx) {
    const ph = this.phase;
    if (ph === 'down' || ph === 'up' || ph === 'downOK') this.drawRear(ctx);
    else if (ph === 'push') this.drawPush(ctx);
    else this.drawStand(ctx);
    const step = { down: '1/4 Lay it down', downOK: '1/4 Lay it down', up: '2/4 Lift it up', push: '3/4 Push the 8', stand: '4/4 Main stand' }[ph];
    ui.topBar(ctx, LR.num('handling'), 'Handling', step.split(' ')[0]);
    if (this.active && !this.finished) {
      const m = this.msgT > 0 ? this.msg : {
        down: this.hold ? 'Ease it down… slowly!' : 'Hold the grip ● and lay the bike down',
        downOK: 'Good! Now lift it back up',
        up: this.hold ? 'Lift… stop when it\'s upright!' : 'Hold the grip ● and lift the bike',
        push: this.prog >= PATH.length - 12 ? 'Stop in the START box, then let go' : 'Drag ahead of the bike to push it',
        stand: 'Tap when the needle is in the green!',
      }[ph];
      ui.hint(ctx, m, LR.W / 2, LR.H - 34);
    }
  };

  Handling.prototype.drawRear = function (ctx) {
    const W = LR.W, H = LR.H, s = this.sR;
    ui.sky(ctx, 0, 0, W, this.gy, '#8fd3ff', '#8fd3ff', W * 0.5, LR.safeTop + 100);
    ui.city(ctx, W, this.gy, 0, 0.8);   // the same skyline as every side view
    ctx.fillStyle = '#666d79'; ctx.fillRect(0, this.gy, W, H - this.gy);
    ctx.fillStyle = '#7d8592'; ctx.fillRect(0, this.gy, W, 6);
    // path of the grip (dotted arc) + bike + person
    if (!this.finished) {
      const r = Math.hypot(GRIP_R, GRIP_Y) * s, a0 = Math.atan2(GRIP_Y, GRIP_R);
      ctx.save(); ctx.setLineDash([4, 8]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(this.cx, this.gy, r, a0, a0 + A_DOWN); ctx.stroke(); ctx.restore();
    }
    LR.tester.stand(ctx, W * 0.1, this.gy + 5, 1.45 * s);
    LR.bike.rear(ctx, this.cx, this.gy, this.a, s, { empty: true });
    const [gx, gy] = this.gripAt(this.a);
    const fx = Math.max(this.cx + 1.55 * s, gx + 0.45 * s);
    person(ctx, Math.min(fx, W - 22), this.gy, [[gx, gy]], s * 0.92, -1);
    if (!this.hold && !this.finished && (this.phase === 'down' || this.phase === 'up')) {
      const k = 0.5 + 0.5 * Math.sin(LR.time * 6);
      ctx.beginPath(); ctx.arc(gx, gy, 16 + k * 8, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
    }
    // speed gauge while laying it down
    if (this.phase === 'down' && !this.finished) {
      const x = W - 34, y0 = LR.safeTop + 90, hh = Math.min(170, this.gy - y0 - 30), f = U.clamp(Math.max(0, this.w) / (SAFE * 1.3), 0, 1);
      ui.rr(ctx, x, y0, 20, hh, 10); ctx.fillStyle = 'rgba(255,248,231,0.9)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,90,60,0.35)'; ctx.fillRect(x + 3, y0 + 3, 14, hh * (1 - 1 / 1.3) - 3);
      ctx.fillStyle = f > 1 / 1.3 ? '#ff5a3c' : f > 0.65 / 1.3 ? '#ff9f3c' : '#3fbf5f';
      ctx.fillRect(x + 3, y0 + hh - 3 - (hh - 6) * f, 14, (hh - 6) * f);
      ui.plain(ctx, 'SPEED', x + 10, y0 - 12, 12, ui.INK, 'center', 800);
    }
  };

  Handling.prototype.drawPush = function (ctx) {
    const W = LR.W, H = LR.H, s = this.sP, X = (x) => this.ox + x * s, Y = (y) => this.oy + y * s;
    // done on the road (owner's request): plain asphalt, white lines along both edges of the lane, a cone in the middle of each loop
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 61) % H, 3, 3);   // a little grit
    const eight = () => { ctx.beginPath(); PATH.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    eight(); ctx.lineWidth = 2 * LANEH * s + 6; ctx.strokeStyle = '#fff'; ctx.stroke();        // white edge lines (3 px each side)...
    eight(); ctx.lineWidth = 2 * LANEH * s - 6; ctx.strokeStyle = '#9aa0a8'; ctx.stroke();     // ...with road between them
    for (const cx of [-C, C]) ui.cone(ctx, X(cx), Y(0), ui.coneR(s));
    // start box on the far left (the bike starts and finishes here)
    ui.rr(ctx, X(START[0] - 0.7), Y(START[1] - 1.15), 1.4 * s, 2.3 * s, 6);
    ctx.fillStyle = 'rgba(255,111,181,0.5)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff6fb5'; ctx.stroke();
    ui.text(ctx, 'START', X(START[0]), Y(START[1] - 1.5) - 4, 14, '#fff');
    // progress along the dotted line
    ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(63,191,95,0.9)'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= this.prog; i++) i ? ctx.lineTo(X(PATH[i][0]), Y(PATH[i][1])) : ctx.moveTo(X(PATH[0][0]), Y(PATH[0][1]));
    ctx.stroke(); ctx.restore();
    // guide
    ctx.save(); ctx.setLineDash([3, 7]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,216,77,0.85)'; ctx.beginPath();
    PATH.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke(); ctx.restore();
    // direction arrow at the start
    if (this.prog < 15) { ctx.save(); ctx.translate(X(START[0]) - 0.95 * s, Y(START[1])); ui.text(ctx, '↓', 0, 0, 26, '#ffd84d'); ctx.restore(); }
    // finger target
    if (this.target) { ctx.beginPath(); ctx.arc(X(this.target.x), Y(this.target.y), 14, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); }
    LR.tester.top(ctx, X(0), Y(-C * 1.15), s, X(this.x), Y(this.y));
    // bike + walker on its left
    LR.bike.top(ctx, X(this.x), Y(this.y), this.h, s, { rider: false, steer: U.clamp(this.steer * 0.4, -0.5, 0.5) });
    LR.bike.walker(ctx, X(this.x), Y(this.y), this.h, s, this.walk);
    ui.hint(ctx, `Figure 8: ${Math.min(100, Math.round((this.prog / (PATH.length - 12)) * 100))}%`, W / 2, LR.safeTop + 82);
  };

  Handling.prototype.drawStand = function (ctx) {
    const W = LR.W, H = LR.H, s = this.sS, up = this.standT >= 0 ? U.clamp(this.standT / 0.45, 0, 1) : 0;
    ui.sky(ctx, 0, 0, W, this.sy, '#8fd3ff', '#8fd3ff', W * 0.5, LR.safeTop + 100);
    ui.city(ctx, W, this.sy, 0, 0.8);   // the same skyline as every side view
    ctx.fillStyle = '#666d79'; ctx.fillRect(0, this.sy, W, H - this.sy);
    ctx.fillStyle = '#ff6fb5'; ctx.fillRect(this.sx - 1.2 * s, this.sy, 2.4 * s, 5);
    const rock = this.rock > 0 ? Math.sin((0.9 - this.rock) * 14) * 0.03 * this.rock * (this.rockDir || 1) : 0;
    const lift = up * 0.07, pitch = -up * 0.035 + rock;
    // main stand under the middle: folded up, or down on the ground when up
    const px = this.sx - 0.05 * s, py = this.sy - 0.32 * s - lift * s;
    ctx.lineCap = 'round'; ctx.lineWidth = 0.05 * s; ctx.strokeStyle = '#2c2f36'; ctx.beginPath();
    if (up > 0) { ctx.moveTo(px, py); ctx.lineTo(px - 0.06 * s, this.sy); ctx.moveTo(px, py); ctx.lineTo(px + 0.06 * s, this.sy); }
    else { ctx.moveTo(px, py); ctx.lineTo(px - 0.28 * s, py + 0.06 * s); }
    ctx.stroke();
    LR.tester.stand(ctx, W * 0.92, this.sy + 3, 1.25 * s, -1);
    // rider on the far side of the bike (drawn first so the bike stays visible): hands on the grip and grab rail
    person(ctx, this.sx - 0.3 * s, this.sy - 0.04 * s, [[this.sx + 0.5 * s, this.sy - 1.0 * s - lift * s], [this.sx - 0.62 * s, this.sy - 0.86 * s - lift * s]], s * 0.95, 1);
    LR.bike.side(ctx, this.sx, this.sy - lift * s, s, { rider: null, pitch, wheelRot: 0.4 });
    // power meter
    if (!this.finished) {
      const mw = Math.min(W - 60, 300), mx = (W - mw) / 2, my = this.sy + 0.7 * s, [z0, z1] = this.zone();
      ui.rr(ctx, mx, my, mw, 30, 15); ctx.fillStyle = '#fff8e7'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.fillStyle = '#3fbf5f'; ctx.fillRect(mx + mw * z0, my + 3, mw * (z1 - z0), 24);
      ctx.fillStyle = 'rgba(255,90,60,0.35)'; ctx.fillRect(mx + mw * z1, my + 3, mw * (1 - z1) - 4, 24);
      const nx = mx + mw * this.needle;
      ctx.beginPath(); ctx.moveTo(nx, my - 10); ctx.lineTo(nx - 8, my - 22); ctx.lineTo(nx + 8, my - 22); ctx.closePath(); ctx.fillStyle = ui.INK; ctx.fill();
      ctx.fillRect(nx - 2, my - 8, 4, 44);
      ui.plain(ctx, 'weak', mx + 6, my + 46, 13, ui.INK, 'left', 800); ui.plain(ctx, 'too hard', mx + mw - 6, my + 46, 13, ui.INK, 'right', 800);
      ui.plain(ctx, `Tries left: ${3 - this.tries}`, W / 2, my + 70, 15, ui.INK, 'center', 800);
    }
  };
})();
