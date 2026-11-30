/* Cartoon naked-sport bike in MT-03 style (icon blue, twin LED eyes, gold USD forks).
   All three views draw in metres, scaled by `s` px/m. No logos. */
(function () {
  // Body colours + size per model (changed by setModel). Generic styling only, no logos.
  const MODELS = {
    'MT-15': { body: '#1fa3d6', dark: '#0f6c96', light: '#7ad8ff', k: 0.93 },
    'MT-03': { body: '#2649c7', dark: '#18308a', light: '#5a82ff', k: 1.0 },
    'MT-07': { body: '#33373f', dark: '#1b1d22', light: '#3fd6e8', k: 1.08 },
  };
  let BLUE, BLUE_D, BLUE_L, K;
  const BLACK = '#17181c', DARK = '#2c2f36', GREY = '#5b606b', SILVER = '#c3c8d1', GOLD = '#e0a91c';
  const JACKET = '#e8473f', VEST = '#ffe03a', JEANS = '#2b3a63', SKIN = '#ffd2ac';
  const b = (LR.bike = { MODELS });
  b.setModel = function (name) {
    const m = MODELS[name] || MODELS['MT-03'];
    BLUE = m.body; BLUE_D = m.dark; BLUE_L = m.light; K = m.k; b.model = name; b.BLUE = BLUE;
  };
  b.setModel(LR.levels ? LR.lvl().bike : 'MT-03');
  // draw with a specific model without changing the current one
  b.withModel = function (name, fn) { const prev = b.model; b.setModel(name); try { fn(); } finally { b.setModel(prev); } };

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
    ctx.translate(x, y); ctx.rotate(pitch); ctx.scale(s * K, s * K);
    if (o.shadow !== false) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.ellipse(0, 0, 1.05, 0.06, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    }
    const body = o.bodyDrop || 0;
    // wheels
    wheel(ctx, -0.69, -0.3, 0.3, rot, false);
    wheel(ctx, 0.69, -0.3, 0.3, rot, true);
    ctx.save(); ctx.translate(0, body);
    // swingarm
    poly(ctx, [-0.12, -0.5, -0.69, -0.34, -0.69, -0.26, -0.12, -0.41], DARK);
    // exhaust
    poly(ctx, [0.22, -0.36, -0.1, -0.24, -0.42, -0.27, -0.42, -0.17, -0.12, -0.16, 0.24, -0.28], '#24262b');
    circ(ctx, -0.42, -0.22, 0.05, SILVER);
    // engine
    poly(ctx, [-0.18, -0.46, 0.3, -0.4, 0.38, -0.62, 0.12, -0.74, -0.16, -0.68], '#3c4049');
    ctx.lineWidth = 0.02; ctx.strokeStyle = GREY;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0.02 + i * 0.07, -0.47); ctx.lineTo(0.08 + i * 0.07, -0.68); ctx.stroke(); }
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
    // tail
    poly(ctx, [-0.38, -0.95, -0.84, -1.04, -0.8, -0.96, -0.4, -0.86], BLUE);
    circ(ctx, -0.83, -1.0, 0.03, '#ff2d3d');
    // seat
    poly(ctx, [-0.02, -0.91, -0.46, -0.96, -0.5, -0.9, -0.02, -0.84], BLACK);
    // tank + shrouds
    poly(ctx, [-0.04, -0.92, 0.18, -1.04, 0.38, -1.02, 0.5, -0.8, 0.32, -0.68, 0.0, -0.76], BLUE);
    poly(ctx, [0.18, -0.8, 0.5, -0.8, 0.32, -0.68, 0.1, -0.72], BLUE_D);
    poly(ctx, [0.05, -0.97, 0.2, -1.03, 0.34, -1.01, 0.12, -0.96], BLUE_L);
    poly(ctx, [0.24, -0.92, 0.42, -0.9, 0.34, -0.82], BLACK);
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

    if (pose) rider(ctx, pose, body, o.riderLean || 0);
    ctx.restore();
  };

  function rider(ctx, pose, body, lean) {
    let hip, knee, foot = [0.02, -0.52], sh, head, grip = [0.32, -1.12 + body];
    if (pose === 'stand') { hip = [-0.08, -1.24]; knee = [0.2, -0.86]; sh = [0.22, -1.66]; head = [0.32, -1.86]; }
    else { hip = [-0.18, -0.98 + body]; knee = [0.2, -0.88 + body]; sh = [0.02, -1.5 + body]; head = [0.1, -1.7 + body]; }
    sh = [sh[0] + lean, sh[1]]; head = [head[0] + lean * 1.2, head[1]];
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
    // helmet
    circ(ctx, head[0], head[1], 0.17, '#ffffff', BLACK, 0.025);
    ctx.beginPath(); ctx.arc(head[0], head[1], 0.17, -0.5, 0.6); ctx.lineTo(head[0] + 0.02, head[1] + 0.02); ctx.closePath();
    ctx.fillStyle = '#28334f'; ctx.fill();
    limb(ctx, head[0] - 0.16, head[1] - 0.04, head[0] + 0.05, head[1] - 0.15, 0.035, BLUE);
  }

  /* Top-down view. (x,y) = midpoint between axles, heading = radians (0 = east, y down). */
  b.top = function (ctx, x, y, heading, s, o = {}) {
    const steer = o.steer || 0, lean = o.lean || 0;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(heading); ctx.scale(s * K, s * K);
    ctx.save(); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.ellipse(0.05, 0.12 + lean * 0.1, 1.0, 0.32, 0, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    // tyres
    ctx.fillStyle = BLACK;
    LR.ui.rr(ctx, -0.99, -0.07, 0.6, 0.14, 0.06); ctx.fill();
    ctx.save(); ctx.translate(0.69, 0); ctx.rotate(steer);
    LR.ui.rr(ctx, -0.3, -0.06, 0.6, 0.12, 0.06); ctx.fillStyle = BLACK; ctx.fill();
    ctx.restore();
    // tail + seat + tank
    poly(ctx, [-0.86, 0, -0.45, -0.13, -0.45, 0.13], BLUE);
    circ(ctx, -0.84, 0, 0.035, '#ff2d3d');
    LR.ui.rr(ctx, -0.52, -0.11, 0.52, 0.22, 0.1); ctx.fillStyle = BLACK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.17, 0, 0.3, 0.18, 0, 0, Math.PI * 2); ctx.fillStyle = BLUE; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.14, -0.06, 0.16, 0.05, 0, 0, Math.PI * 2); ctx.fillStyle = BLUE_L; ctx.fill();
    poly(ctx, [0.46, -0.08, 0.6, -0.05, 0.6, 0.05, 0.46, 0.08], '#1d1f25');
    // handlebar (rotates with steer)
    ctx.save(); ctx.translate(0.4, 0); ctx.rotate(steer * 0.8);
    limb(ctx, 0, -0.36, 0, 0.36, 0.04, BLACK);
    circ(ctx, 0.08, -0.36, 0.05, BLACK); circ(ctx, 0.08, 0.36, 0.05, BLACK);
    ctx.restore();
    // rider (shifts with lean)
    if (o.rider !== false) {
      const ly = lean * 0.12;
      limb(ctx, -0.05, -0.22 + ly, 0.4, -0.33, 0.09, JACKET);
      limb(ctx, -0.05, 0.22 + ly, 0.4, 0.33, 0.09, JACKET);
      ctx.beginPath(); ctx.ellipse(-0.08, ly, 0.17, 0.27, 0, 0, Math.PI * 2); ctx.fillStyle = VEST; ctx.fill();
      ctx.lineWidth = 0.02; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
      circ(ctx, 0.04, lean * 0.2, 0.15, '#ffffff', BLACK, 0.025);
      limb(ctx, -0.1, lean * 0.2, 0.18, lean * 0.2, 0.04, BLUE);
    }
    ctx.restore();
  };

  /* Rear view. (x,y) = tyre contact point. lean = radians (+ = right). */
  b.rear = function (ctx, x, y, lean, s, o = {}) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(lean); ctx.scale(o.mini ? s : s * K, o.mini ? s : s * K);
    if (o.mini) {
      LR.ui.rr(ctx, -0.07, -0.6, 0.14, 0.6, 0.06); ctx.fillStyle = BLACK; ctx.fill();
      poly(ctx, [-0.2, -0.95, 0.2, -0.95, 0.12, -0.75, -0.12, -0.75], BLUE);
      LR.ui.rr(ctx, -0.22, -1.45, 0.44, 0.52, 0.16); ctx.fillStyle = VEST; ctx.fill();
      circ(ctx, 0, -1.6, 0.16, '#fff', BLACK, 0.04);
      ctx.restore();
      return;
    }
    // tyre
    LR.ui.rr(ctx, -0.075, -0.62, 0.15, 0.62, 0.07); ctx.fillStyle = BLACK; ctx.fill();
    // exhaust stub (right side)
    LR.ui.rr(ctx, 0.1, -0.38, 0.14, 0.12, 0.05); ctx.fillStyle = '#26282d'; ctx.fill();
    circ(ctx, 0.2, -0.32, 0.04, SILVER);
    // plate hugger
    LR.ui.rr(ctx, -0.13, -0.78, 0.26, 0.14, 0.02); ctx.fillStyle = '#f4f4f4'; ctx.fill();
    ctx.lineWidth = 0.015; ctx.strokeStyle = BLACK; ctx.stroke();
    // tail + light
    poly(ctx, [-0.22, -1.0, 0.22, -1.0, 0.12, -0.84, -0.12, -0.84], BLUE);
    ctx.save(); ctx.shadowColor = '#ff2d3d'; ctx.shadowBlur = 0.1 * s;
    LR.ui.rr(ctx, -0.12, -0.92, 0.24, 0.05, 0.02); ctx.fillStyle = '#ff3346'; ctx.fill(); ctx.restore();
    // tank sides peeking out
    poly(ctx, [-0.36, -1.1, -0.2, -1.2, -0.2, -0.95, -0.32, -0.92], BLUE_D);
    poly(ctx, [0.36, -1.1, 0.2, -1.2, 0.2, -0.95, 0.32, -0.92], BLUE_D);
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
    LR.ui.rr(ctx, -0.09, -1.42, 0.18, 0.18, 0.02); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.font = `800 0.16px ${LR.ui.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8222f';
    ctx.fillText('L', 0, -1.325);
    // helmet
    circ(ctx, 0, -1.72, 0.18, '#ffffff', BLACK, 0.025);
    limb(ctx, 0, -1.89, 0, -1.56, 0.06, BLUE);
    ctx.restore();
  };
})();
