/* Cartoon naked-sport bike in MT-03 style (icon blue, twin LED eyes, gold USD forks).
   All three views draw in metres, scaled by `s` px/m. No logos. */
(function () {
  // Body colours + real-world proportions per model (changed by setModel). Generic styling only, no logos.
  // Relative to the MT-03 drawing (≈2,090 mm long, 1,380 mm wheelbase), from approximate spec-sheet figures:
  //   kx   length/wheelbase   GSX-S150 ≈2,020 mm / 1,300 mm · MT-07 ≈2,085 mm / 1,400 mm
  //   ky   height             GSX-S150 ≈1,040 mm · MT-07 ≈1,105 mm (taller, sits higher)
  //   bulk tank + engine size (147 cc single vs 321 cc twin vs 689 cc twin)
  //   tyre rear tyre width    130 mm / 140 mm / 180 mm
  // The rider is never scaled (same person on every bike); all bikes use 17-inch wheels.
  const MODELS = {
    'GSX-S150': { body: '#1fa3d6', dark: '#0f6c96', light: '#7ad8ff', kx: 0.95, ky: 0.94, bulk: 0.82, tyre: 0.93, lplate: true },   // only the Class 2B bike carries L plates (owner's request)
    'MT-03': { body: '#2649c7', dark: '#18308a', light: '#5a82ff', kx: 1.0, ky: 1.0, bulk: 1.0, tyre: 1.0 },
    'MT-07': { body: '#33373f', dark: '#1b1d22', light: '#3fd6e8', kx: 1.015, ky: 1.04, bulk: 1.28, tyre: 1.29 },
  };
  let BLUE, BLUE_D, BLUE_L, KX, KY, BULK, TYRE, LPLATE;
  const BLACK = '#17181c', DARK = '#2c2f36', GREY = '#5b606b', SILVER = '#c3c8d1', GOLD = '#e0a91c';
  const JACKET = '#e8473f', VEST = '#ffe03a', JEANS = '#2b3a63', SKIN = '#ffd2ac';
  const b = (LR.bike = { MODELS });
  // helmet colours the player picks by tapping the rider on the title screen (owner's request); white is the default
  b.HELMETS = ['#ffffff', '#ff8fc7', '#ff4d4d', '#ff9a2e', '#ffd84d', '#4fcf6b', '#3a8bff', '#9b6bff', '#5a606b'];   // the last one is dark grey: black hid the outline and visor (owner's request)
  const helmet = () => { const c = (LR.settings && LR.settings.helmet) || '#ffffff'; return c === '#2c2f36' ? '#5a606b' : c; };   // old black picks show dark grey
  b.helmetColour = () => helmet();
  const stripe = () => (helmet() === '#ffffff' ? BLUE : '#ffffff');
  // helmet stickers, earned for milestones (owner's request; `LR.progress.stickers` in js/levels.js says how). `LR.settings.sticker` = the one worn.
  b.STICKERS = ['star', 'bolt', 'heart', 'flame', 'crown', 'flag'];
  b.sticker = function (ctx, id, x, y, r) {   // drawn in a box of about ±r round (x, y)
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.lineJoin = 'round'; ctx.lineWidth = 0.2; ctx.strokeStyle = '#17181c';
    const path = (pts) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? ctx.lineTo(pts[i], pts[i + 1]) : ctx.moveTo(pts[i], pts[i + 1]); ctx.closePath(); };
    const ink = (fill) => { ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); };
    if (id === 'star') { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.45 : 1; p.push(Math.cos(a) * q, Math.sin(a) * q); } path(p); ink('#ffd84d'); }
    else if (id === 'bolt') { path([0.25, -1, -0.65, 0.15, -0.05, 0.15, -0.3, 1, 0.65, -0.2, 0.05, -0.2]); ink('#ffe03a'); }
    else if (id === 'heart') { ctx.beginPath(); ctx.moveTo(0, 0.9); ctx.bezierCurveTo(-1.4, -0.1, -0.6, -1.15, 0, -0.35); ctx.bezierCurveTo(0.6, -1.15, 1.4, -0.1, 0, 0.9); ctx.closePath(); ink('#ff4d6d'); }
    else if (id === 'flame') {
      ctx.beginPath(); ctx.moveTo(0.05, -1); ctx.quadraticCurveTo(0.95, -0.1, 0.6, 0.55); ctx.quadraticCurveTo(0.35, 1, 0, 1); ctx.quadraticCurveTo(-0.75, 1, -0.68, 0.3);
      ctx.quadraticCurveTo(-0.62, -0.15, -0.25, -0.3); ctx.quadraticCurveTo(-0.1, -0.7, 0.05, -1); ctx.closePath(); ink('#ff7a1a');
      ctx.beginPath(); ctx.ellipse(0, 0.5, 0.28, 0.38, 0, 0, 7); ctx.fillStyle = '#ffe03a'; ctx.fill();
    }
    else if (id === 'crown') { path([-0.95, 0.7, -0.95, -0.55, -0.45, 0.05, 0, -0.85, 0.45, 0.05, 0.95, -0.55, 0.95, 0.7]); ink('#ffc928'); }
    else if (id === 'flag') {
      ctx.beginPath(); ctx.rect(-0.85, -0.85, 1.7, 1.7); ink('#fff');
      ctx.fillStyle = '#17181c'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) ctx.fillRect(-0.85 + (i * 1.7) / 3, -0.85 + (j * 1.7) / 3, 1.7 / 3, 1.7 / 3);
    }
    ctx.restore();
  };
  const stick = (ctx, x, y, r) => { const id = LR.settings && LR.settings.sticker; if (id) b.sticker(ctx, id, x, y, r); };   // the stripe stays visible on any shell colour
  b.setModel = function (name) {
    const m = MODELS[name] || MODELS['MT-03'];
    BLUE = m.body; BLUE_D = m.dark; BLUE_L = m.light; KX = m.kx; KY = m.ky; BULK = m.bulk; TYRE = m.tyre; LPLATE = !!m.lplate; b.model = name; b.BLUE = BLUE;
  };
  b.setModel(LR.levels ? LR.lvl().bike : 'MT-03');
  // draw with a specific model without changing the current one
  b.withModel = function (name, fn) { const prev = b.model; b.setModel(name); try { fn(); } finally { b.setModel(prev); } };

  // L plate: white square with a red L, centred on (cx, cy); rot turns it (the L's top points along -y before turning)
  function lplate(ctx, cx, cy, sz, rot) {
    ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot);
    ctx.fillStyle = '#fff'; ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
    ctx.lineWidth = sz * 0.08; ctx.strokeStyle = BLACK; ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
    ctx.fillStyle = '#e8222f'; ctx.fillRect(-sz * 0.27, -sz * 0.31, sz * 0.17, sz * 0.62); ctx.fillRect(-sz * 0.27, sz * 0.14, sz * 0.56, sz * 0.17);
    ctx.restore();
  }
  function poly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function limb(ctx, x1, y1, x2, y2, w, c) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
  }
  function circ(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  // grow/shrink a part (tank, engine) around its own centre
  function bulkAt(ctx, cx, cy, fn) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(BULK, BULK); ctx.translate(-cx, -cy); fn(); ctx.restore();
  }

  function wheel(ctx, cx, cy, r, rot, front) {
    circ(ctx, cx, cy, r, BLACK);
    circ(ctx, cx, cy, r * 0.74, '#30333b');
    circ(ctx, cx, cy, r * 0.74, null, BLUE_L, 0.035);
    if (front) circ(ctx, cx, cy, r * 0.48, null, SILVER, 0.03);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-0.05, -r * 0.72); ctx.moveTo(0, 0); ctx.lineTo(0.05, -r * 0.72);
      ctx.lineWidth = 0.035; ctx.strokeStyle = BLUE_L; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    circ(ctx, cx, cy, r * 0.13, SILVER);
  }

  /* Side view facing right. (x,y)= ground point midway between tyres. */
  b.side = function (ctx, x, y, s, o = {}) {
    const pitch = o.pitch || 0, rot = o.wheelRot || 0, pose = o.rider === undefined ? 'sit' : o.rider;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(pitch); ctx.scale(s, s);
    if (o.shadow !== false) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.ellipse(0, 0, 1.05 * KX, 0.06, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    }
    const body = o.bodyDrop || 0;
    // wheels stay round (17-inch on all models); only their spacing follows the wheelbase
    wheel(ctx, -0.69 * KX, -0.3, 0.3, rot, false);
    wheel(ctx, 0.69 * KX, -0.3, 0.3, rot, true);
    ctx.save(); ctx.scale(KX, KY); // bike body in model proportions (origin = ground, so it grows upward)
    ctx.save(); ctx.translate(0, body);
    // swingarm
    poly(ctx, [-0.12, -0.5, -0.69, -0.34, -0.69, -0.26, -0.12, -0.41], DARK);
    // exhaust
    poly(ctx, [0.22, -0.36, -0.1, -0.24, -0.42, -0.27, -0.42, -0.17, -0.12, -0.16, 0.24, -0.28], '#24262b');
    circ(ctx, -0.42, -0.22, 0.05, SILVER);
    // engine
    bulkAt(ctx, 0.1, -0.57, () => {
      poly(ctx, [-0.18, -0.46, 0.3, -0.4, 0.38, -0.62, 0.12, -0.74, -0.16, -0.68], '#3c4049');
      ctx.lineWidth = 0.02; ctx.strokeStyle = GREY;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0.02 + i * 0.07, -0.47); ctx.lineTo(0.08 + i * 0.07, -0.68); ctx.stroke(); }
    });
    // frame
    limb(ctx, 0.4, -1.0, -0.12, -0.52, 0.05, BLACK);
    limb(ctx, 0.4, -0.92, 0.05, -0.45, 0.04, BLACK);
    ctx.restore();
    // fork (gold USD tubes)
    limb(ctx, 0.37, -1.02 + body, 0.69, -0.3, 0.075, BLACK);
    limb(ctx, 0.37, -1.02 + body, 0.55, -0.62, 0.065, GOLD);
    // front fender
    poly(ctx, [0.5, -0.6, 0.62, -0.66, 0.86, -0.6, 0.82, -0.56, 0.6, -0.6], BLUE);
    ctx.save(); ctx.translate(0, body);
    // rear hugger + plate
    limb(ctx, -0.72, -0.95, -0.8, -0.7, 0.03, BLACK);
    poly(ctx, [-0.86, -0.78, -0.72, -0.78, -0.72, -0.66, -0.86, -0.66], '#f2f2f2', BLACK, 0.012);
    if (LPLATE) lplate(ctx, -0.8, -0.71, 0.24);
    // tail
    poly(ctx, [-0.38, -0.95, -0.84, -1.04, -0.8, -0.96, -0.4, -0.86], BLUE);
    circ(ctx, -0.83, -1.0, 0.03, '#ff2d3d');
    // seat
    poly(ctx, [-0.02, -0.91, -0.46, -0.96, -0.5, -0.9, -0.02, -0.84], BLACK);
    // tank + shrouds
    bulkAt(ctx, 0.24, -0.86, () => {
      poly(ctx, [-0.04, -0.92, 0.18, -1.04, 0.38, -1.02, 0.5, -0.8, 0.32, -0.68, 0.0, -0.76], BLUE);
      poly(ctx, [0.18, -0.8, 0.5, -0.8, 0.32, -0.68, 0.1, -0.72], BLUE_D);
      poly(ctx, [0.05, -0.97, 0.2, -1.03, 0.34, -1.01, 0.12, -0.96], BLUE_L);
      poly(ctx, [0.24, -0.92, 0.42, -0.9, 0.34, -0.82], BLACK);
    });
    // face mask + LED eye + projector
    poly(ctx, [0.42, -1.0, 0.58, -0.94, 0.6, -0.82, 0.46, -0.78], '#1d1f25');
    ctx.save(); ctx.shadowColor = '#8ff3ff'; ctx.shadowBlur = 0.12 * s;
    limb(ctx, 0.47, -0.93, 0.57, -0.9, 0.025, '#b9fbff'); ctx.restore();
    circ(ctx, 0.55, -0.84, 0.025, '#e9fbff');
    // bars + mirror
    limb(ctx, 0.37, -1.04, 0.31, -1.12, 0.035, BLACK);
    limb(ctx, 0.33, -1.1, 0.3, -1.26, 0.015, BLACK);
    ctx.beginPath(); ctx.ellipse(0.3, -1.29, 0.06, 0.035, -0.2, 0, Math.PI * 2); ctx.fillStyle = BLACK; ctx.fill();
    ctx.restore();
    ctx.restore(); // end model proportions

    if (pose) rider(ctx, pose, body, o.riderLean || 0);
    ctx.restore();
  };

  function rider(ctx, pose, body, lean) {
    let hip, knee, foot = [0.02, -0.52], sh, head, grip = [0.32, -1.12 + body];
    if (pose === 'stand') { hip = [-0.08, -1.24]; knee = [0.2, -0.86]; sh = [0.22, -1.66]; head = [0.32, -1.86]; }
    else { hip = [-0.18, -0.98 + body]; knee = [0.2, -0.88 + body]; sh = [0.02, -1.5 + body]; head = [0.1, -1.7 + body]; }
    sh = [sh[0] + lean, sh[1]]; head = [head[0] + lean * 1.2, head[1]];
    // sit on this bike's seat/pegs/bars: shift anchors with the model's proportions (rider size unchanged)
    const P = (p) => [p[0] * KX, p[1] - (KY - 1) * (p === foot ? 0.52 : 0.95)]; // pegs/seat move with the bike's height
    [hip, knee, foot, sh, head, grip] = [hip, knee, foot, sh, head, grip].map(P);
    limb(ctx, hip[0], hip[1], knee[0], knee[1], 0.16, JEANS);
    limb(ctx, knee[0], knee[1], foot[0], foot[1], 0.13, JEANS);
    poly(ctx, [foot[0] - 0.06, foot[1] - 0.05, foot[0] + 0.14, foot[1] - 0.04, foot[0] + 0.14, foot[1] + 0.04, foot[0] - 0.08, foot[1] + 0.04], BLACK);
    limb(ctx, hip[0], hip[1], sh[0], sh[1], 0.3, JACKET);
    limb(ctx, hip[0] + 0.02, hip[1] - 0.06, sh[0] + 0.01, sh[1] + 0.06, 0.24, VEST);
    // reflective stripe
    limb(ctx, (hip[0] + sh[0]) / 2 - 0.12, (hip[1] + sh[1]) / 2 + 0.02, (hip[0] + sh[0]) / 2 + 0.12, (hip[1] + sh[1]) / 2 - 0.03, 0.04, '#d8d8d8');
    const elbow = [(sh[0] + grip[0]) / 2 + 0.02, (sh[1] + grip[1]) / 2 + 0.1];
    limb(ctx, sh[0], sh[1], elbow[0], elbow[1], 0.11, JACKET);
    limb(ctx, elbow[0], elbow[1], grip[0], grip[1], 0.1, JACKET);
    circ(ctx, grip[0], grip[1], 0.06, BLACK);
    helmetSide(ctx, head[0], head[1]);
  }
  // helmet seen from the side, facing +x, in metres: shell, dark visor, stripe and sticker
  function helmetSide(ctx, hx, hy) {
    circ(ctx, hx, hy, 0.17, helmet(), BLACK, 0.025);
    ctx.beginPath(); ctx.arc(hx, hy, 0.17, -0.5, 0.6); ctx.lineTo(hx + 0.02, hy + 0.02); ctx.closePath();
    ctx.fillStyle = '#28334f'; ctx.fill();
    limb(ctx, hx - 0.16, hy - 0.04, hx + 0.05, hy - 0.15, 0.035, stripe());
    stick(ctx, hx - 0.065, hy + 0.065, 0.062);
  }
  // the same helmet anywhere else (Bike Handling's walker; owner's request): centre (x, y) px, radius r px, face = ±1
  b.helmetSide = function (ctx, x, y, r, face = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale((face * r) / 0.17, r / 0.17); helmetSide(ctx, 0, 0); ctx.restore();
  };

  /* Top-down rider walking beside the bike (on its left), pushing it: one hand on the bar, one on the seat.
     Same frame as b.top; `walk` = metres walked, which drives the stepping feet (forwards or backwards). */
  b.walker = function (ctx, x, y, heading, s, walk) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(heading); ctx.scale(s, s);
    const sw = Math.sin(walk * 5) * 0.12;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0.1, -0.72, 0.24, 0.18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = JEANS; ctx.beginPath(); ctx.ellipse(0.1 + sw, -0.62, 0.12, 0.06, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0.1 - sw, -0.86, 0.12, 0.06, 0, 0, 7); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineWidth = 0.09; ctx.strokeStyle = JACKET;
    ctx.beginPath(); ctx.moveTo(0.12, -0.62); ctx.lineTo(0.42 * KX, -0.36); ctx.moveTo(0.12, -0.84); ctx.lineTo(0.0, -0.25); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0.1, -0.74, 0.16, 0.26, 0, 0, 7); ctx.fillStyle = VEST; ctx.fill();
    circ(ctx, 0.14, -0.74, 0.15, helmet(), BLACK, 0.025);
    limb(ctx, 0.0, -0.74, 0.28, -0.74, 0.035, stripe());
    ctx.restore();
  };

  /* Top-down view. (x,y) = midpoint between axles, heading = radians (0 = east, y down). */
  b.top = function (ctx, x, y, heading, s, o = {}) {
    const steer = o.steer || 0, lean = o.lean || 0;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(heading); ctx.scale(s, s);
    ctx.save(); ctx.scale(KX, 1); // bike length in model proportions
    ctx.save(); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(0.05, 0.12 + lean * 0.1, 1.0, 0.32 * BULK, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    // tyres (rear width follows the real tyre: 140 vs 180 mm)
    ctx.fillStyle = BLACK;
    LR.ui.rr(ctx, -0.99, -0.07 * TYRE, 0.6, 0.14 * TYRE, 0.06); ctx.fill();
    ctx.save(); ctx.translate(0.69, 0); ctx.rotate(steer);
    LR.ui.rr(ctx, -0.3, -0.06, 0.6, 0.12, 0.06); ctx.fillStyle = BLACK; ctx.fill();
    ctx.restore();
    // tail + seat + tank
    poly(ctx, [-0.86, 0, -0.45, -0.13, -0.45, 0.13], BLUE);
    circ(ctx, -0.84, 0, 0.035, '#ff2d3d');
    if (LPLATE) lplate(ctx, -1.0, 0, 0.26, Math.PI / 2);   // behind the tail, reading from behind
    LR.ui.rr(ctx, -0.52, -0.11, 0.52, 0.22, 0.1); ctx.fillStyle = BLACK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.17, 0, 0.3 * BULK, 0.18 * BULK, 0, 0, Math.PI * 2); ctx.fillStyle = BLUE; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.14, -0.06 * BULK, 0.16 * BULK, 0.05 * BULK, 0, 0, Math.PI * 2); ctx.fillStyle = BLUE_L; ctx.fill();
    poly(ctx, [0.46, -0.08, 0.6, -0.05, 0.6, 0.05, 0.46, 0.08], '#1d1f25');
    // handlebar (rotates with steer)
    ctx.save(); ctx.translate(0.4, 0); ctx.rotate(steer * 0.8);
    limb(ctx, 0, -0.36, 0, 0.36, 0.04, BLACK);
    circ(ctx, 0.08, -0.36, 0.05, BLACK); circ(ctx, 0.08, 0.36, 0.05, BLACK);
    ctx.restore();
    ctx.restore(); // end model proportions
    // rider (shifts with lean; never resized, hands follow the bars)
    if (o.rider !== false) {
      const ly = lean * 0.12, bx = 0.4 * KX;
      limb(ctx, -0.05, -0.22 + ly, bx, -0.33, 0.09, JACKET);
      limb(ctx, -0.05, 0.22 + ly, bx, 0.33, 0.09, JACKET);
      ctx.beginPath(); ctx.ellipse(-0.08, ly, 0.17, 0.27, 0, 0, Math.PI * 2); ctx.fillStyle = VEST; ctx.fill();
      ctx.lineWidth = 0.02; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
      circ(ctx, 0.04, lean * 0.2, 0.15, o.helmet || helmet(), BLACK, 0.025);   // o.helmet: another rider on the map
      limb(ctx, -0.1, lean * 0.2, 0.18, lean * 0.2, 0.04, o.helmet ? '#ffffff' : stripe());
      if (!o.helmet) stick(ctx, -0.03, lean * 0.2 + 0.075, 0.05);
    }
    ctx.restore();
  };

  /* Rear view. (x,y) = tyre contact point. lean = radians (+ = right). o.empty = no rider (seat + handlebar shown). */
  b.rear = function (ctx, x, y, lean, s, o = {}) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(lean); ctx.scale(s, s);
    if (o.mini) {
      LR.ui.rr(ctx, -0.07, -0.6, 0.14, 0.6, 0.06); ctx.fillStyle = BLACK; ctx.fill();
      poly(ctx, [-0.2, -0.95, 0.2, -0.95, 0.12, -0.75, -0.12, -0.75], BLUE);
      LR.ui.rr(ctx, -0.22, -1.45, 0.44, 0.52, 0.16); ctx.fillStyle = VEST; ctx.fill();
      circ(ctx, 0, -1.6, 0.16, helmet(), BLACK, 0.04);
      ctx.restore();
      return;
    }
    // tyre
    LR.ui.rr(ctx, -0.075 * TYRE, -0.62, 0.15 * TYRE, 0.62, 0.07); ctx.fillStyle = BLACK; ctx.fill();
    // exhaust stub (right side)
    LR.ui.rr(ctx, 0.1, -0.38, 0.14, 0.12, 0.05); ctx.fillStyle = '#26282d'; ctx.fill();
    circ(ctx, 0.2, -0.32, 0.04, SILVER);
    // plate hugger
    LR.ui.rr(ctx, -0.13, -0.78, 0.26, 0.14, 0.02); ctx.fillStyle = '#f4f4f4'; ctx.fill();
    ctx.lineWidth = 0.015; ctx.strokeStyle = BLACK; ctx.stroke();
    if (LPLATE) lplate(ctx, 0, -0.5, 0.24);
    // tail + light
    poly(ctx, [-0.22, -1.0, 0.22, -1.0, 0.12, -0.84, -0.12, -0.84], BLUE);
    ctx.save(); ctx.shadowColor = '#ff2d3d'; ctx.shadowBlur = 0.1 * s;
    LR.ui.rr(ctx, -0.12, -0.92, 0.24, 0.05, 0.02); ctx.fillStyle = '#ff3346'; ctx.fill(); ctx.restore();
    // tank sides peeking out
    const tb = BULK; // tank width
    poly(ctx, [-0.36 * tb, -1.1, -0.2, -1.2, -0.2, -0.95, -0.32 * tb, -0.92], BLUE_D);
    poly(ctx, [0.36 * tb, -1.1, 0.2, -1.2, 0.2, -0.95, 0.32 * tb, -0.92], BLUE_D);
    if (o.empty) {
      // footpegs, seat, handlebar with grips (grip ends at x = ±0.4, y = -1.2), mirrors
      limb(ctx, -0.3, -0.48, -0.16, -0.48, 0.05, GREY); limb(ctx, 0.3, -0.48, 0.16, -0.48, 0.05, GREY);
      LR.ui.rr(ctx, -0.17, -1.08, 0.34, 0.12, 0.05); ctx.fillStyle = BLACK; ctx.fill();
      limb(ctx, -0.34, -1.2, 0.34, -1.2, 0.035, DARK);
      limb(ctx, -0.42, -1.2, -0.3, -1.2, 0.07, BLACK); limb(ctx, 0.42, -1.2, 0.3, -1.2, 0.07, BLACK);
      limb(ctx, -0.32, -1.21, -0.42, -1.48, 0.02, BLACK); limb(ctx, 0.32, -1.21, 0.42, -1.48, 0.02, BLACK);
      ctx.beginPath(); ctx.ellipse(-0.44, -1.52, 0.08, 0.05, 0, 0, Math.PI * 2); ctx.fillStyle = BLACK; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.44, -1.52, 0.08, 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // legs
    limb(ctx, -0.16, -1.02, -0.24, -0.5, 0.15, JEANS);
    limb(ctx, 0.16, -1.02, 0.24, -0.5, 0.15, JEANS);
    LR.ui.rr(ctx, -0.32, -0.52, 0.14, 0.12, 0.04); ctx.fillStyle = BLACK; ctx.fill();
    LR.ui.rr(ctx, 0.18, -0.52, 0.14, 0.12, 0.04); ctx.fill();
    // mirrors
    limb(ctx, -0.36, -1.25, -0.44, -1.5, 0.02, BLACK); limb(ctx, 0.36, -1.25, 0.44, -1.5, 0.02, BLACK);
    ctx.beginPath(); ctx.ellipse(-0.46, -1.54, 0.08, 0.05, 0, 0, Math.PI * 2); ctx.fillStyle = BLACK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.46, -1.54, 0.08, 0.05, 0, 0, Math.PI * 2); ctx.fill();
    // arms + torso (vest with L)
    limb(ctx, -0.2, -1.42, -0.38, -1.2, 0.12, JACKET);
    limb(ctx, 0.2, -1.42, 0.38, -1.2, 0.12, JACKET);
    LR.ui.rr(ctx, -0.24, -1.55, 0.48, 0.6, 0.16); ctx.fillStyle = JACKET; ctx.fill();
    LR.ui.rr(ctx, -0.2, -1.5, 0.4, 0.54, 0.12); ctx.fillStyle = VEST; ctx.fill();
    LR.ui.rr(ctx, -0.2, -1.2, 0.4, 0.04, 0.01); ctx.fillStyle = '#d8d8d8'; ctx.fill();
    if (LPLATE) {   // the L on the vest goes with the L plates
      LR.ui.rr(ctx, -0.09, -1.42, 0.18, 0.18, 0.02); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.font = `800 0.16px ${LR.ui.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8222f';
      ctx.fillText('L', 0, -1.325);
    }
    // helmet
    circ(ctx, 0, -1.72, 0.18, helmet(), BLACK, 0.025);
    limb(ctx, 0, -1.89, 0, -1.56, 0.06, stripe());
    stick(ctx, 0.095, -1.71, 0.062);
    ctx.restore();
  };
})();
