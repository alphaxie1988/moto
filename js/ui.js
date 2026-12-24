/* Canvas UI helpers + juicy popups/particles (Cooking-Mama-ish outlined text) */
(function () {
  const U = LR.util;
  const FONT = "'Baloo 2', 'Arial Rounded MT Bold', system-ui, sans-serif";
  const INK = '#3a2a1a';

  const ui = (LR.ui = { FONT, INK });

  ui.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  // Outlined chunky text
  ui.text = function (ctx, str, x, y, size, color = '#fff', align = 'center', stroke = INK, weight = 800) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * 0.18);
      ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  };

  ui.plain = function (ctx, str, x, y, size, color = INK, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  };

  const MONO = '700 14px ui-monospace, SFMono-Regular, Menlo, Consolas, "Roboto Mono", monospace', roomW = {};
  // Top bar: course number/title on the left (after quit button), info on the right
  ui.topBar = function (ctx, num, title, right) {
    const y = LR.safeTop + 10, h = 44, x = ui.noQuit ? 10 : 62, w = LR.W - x - 10;   // no cross (TP Test courses): the bar takes its room (owner's request)
    ctx.save();
    ui.rr(ctx, x, y, w, h, 22);
    ctx.fillStyle = 'rgba(255,248,231,0.94)';
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 22, y + h / 2, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#ff5a3c'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ui.plain(ctx, String(num), x + 22, y + h / 2 + 1, 18, '#fff', 'center', 800);
    ui.plain(ctx, title, x + 44, y + h / 2 + 1, 19, INK, 'left', 800);
    const tw = ctx.measureText(title).width;
    // The readout on the right (seconds, cones, speed) is small and monospaced, and its room is fixed at the widest it
    // has been (counting a one-digit number as two), so a changing number can't shift the class chip or shrink it to
    // "2B" halfway through a ride (owner's request).
    let rw = 0;
    if (right) {
      right = String(right);
      ctx.font = MONO; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
      ctx.fillText(right, x + w - 16, y + h / 2 + 1);
      const key = title + '|' + Math.round(w);
      rw = roomW[key] = Math.max(roomW[key] || 0, ctx.measureText(right.replace(/^(\D*)(\d)(?!\d)/, '$10$2')).width);
    }
    // licence-class chip, e.g. "CLASS 2B" (just "2B" if space is tight); no bike model during play
    const lv = LR.lvl();
    ctx.font = `800 13px ${FONT}`;
    let label = 'CLASS ' + lv.short;
    if (ctx.measureText(label).width + 16 > w - 44 - tw - rw - 36) label = lv.short;
    const cw = ctx.measureText(label).width + 16;
    const cx = Math.min(x + 44 + tw + 8, x + w - 16 - rw - 10 - cw);
    ui.rr(ctx, cx, y + 11, cw, 22, 11);
    ctx.fillStyle = lv.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ui.plain(ctx, label, cx + cw / 2, y + h / 2 + 1, 13, '#fff', 'center', 800);
    ctx.restore();
    ui.topBarSpace = { x0: cx + cw + 10, x1: x + w - 16, y: y + h / 2 };   // free room right of the class chip (the map puts its hints there)
    return y + h;
  };

  // Speech-bubble hint
  // text fitted into [x0, x1] on one line, or two if it's long, right-aligned at x1 and centred on y
  ui.fitRight = function (ctx, str, x0, x1, y, color = INK) {
    if (!str) return;
    const mw = Math.max(20, x1 - x0);
    ctx.save();
    for (let size = 15; size >= 10; size--) {
      ctx.font = `800 ${size}px ${FONT}`;
      if (ctx.measureText(str).width <= mw) { ui.plain(ctx, str, x1, y + 1, size, color, 'right', 800); ctx.restore(); return; }
    }
    const words = str.split(' ');
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      ctx.font = `800 10px ${FONT}`;
      const wmax = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
      if (!best || wmax < best.w) best = { a, b, w: wmax };
    }
    if (!best) best = { a: str, b: '', w: ctx.measureText(str).width };
    const size = Math.max(8, Math.min(13, (10 * mw) / best.w));
    ui.plain(ctx, best.a, x1, y - size * 0.55, size, color, 'right', 800);
    ui.plain(ctx, best.b, x1, y + size * 0.6, size, color, 'right', 800);
    ctx.restore();
  };

  ui.hint = function (ctx, str, x, y, maxW) {
    if (!str) return;
    ctx.save();
    ctx.font = `800 18px ${FONT}`;
    const mw = maxW || LR.W - 40, tw = ctx.measureText(str).width;
    const size = Math.max(12, Math.min(18, (18 * (mw - 24)) / tw));   // shrink long text to fit the pill
    const w = Math.min(mw, (tw * size) / 18 + 32);
    const h = 40;
    ui.rr(ctx, x - w / 2, y - h / 2, w, h, 20);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ui.plain(ctx, str, x, y + 1, size, INK, 'center', 800);
    ctx.restore();
  };

  // Round arcade button
  ui.button = function (ctx, x, y, r, label, pressed, color = '#ff5a3c', sub) {
    ctx.save();
    const dy = pressed ? 5 : 0;
    ctx.beginPath(); ctx.arc(x, y + 6, r, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + dy, r, 0, Math.PI * 2);
    ctx.fillStyle = pressed ? shade(color, -0.18) : color; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x - r * 0.3, y + dy - r * 0.35, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ui.text(ctx, label, x, y + dy - (sub ? 8 : 0), Math.round(r * 0.36), '#fff');
    if (sub) ui.plain(ctx, sub, x, y + dy + r * 0.32, Math.round(r * 0.22), 'rgba(255,255,255,0.9)', 'center', 800);
    ctx.restore();
  };

  // BRAKE for the tilt courses (Figure 8 and Crank; owner's request), like the circuit's: hold it (or Space) to slow down.
  // The courses run 50% faster than they used to (FAST); braking the bike below STALL of its old speed stalls the engine,
  // which counts as a foot down. Drags that start on it don't tilt (no-gyro fallback).
  ui.FAST = 1.5; ui.STALL = 0.8; ui.BRAKE_DEC = 2.4;
  ui.brakeBtn = function () {
    const b = {
      on: false, x: 0, y: 0, r: 40,
      layout() { b.r = Math.min(42, LR.W * 0.11); b.x = 14 + b.r; b.y = LR.H - 34 - b.r; },
      hit(p) { return U.dist(p.sx, p.sy, b.x, b.y) < b.r * 1.35; },
      read(k = 1) {   // k 0..1: how fast the bike is going, for the brake squeal (owner's request)
        let on = LR.input.keys.has(' ');
        for (const p of LR.input.pointers.values()) if (b.hit(p) && U.dist(p.x, p.y, b.x, b.y) < b.r * 1.9) on = true;
        if (on && !b.on) { LR.vibrate(15); if (k > 0.1) LR.audio.brake(k); }
        return (b.on = on);
      },
      start() { LR.input.dragIgnore = b.hit; },
      stop() { if (LR.input.dragIgnore === b.hit) LR.input.dragIgnore = null; b.on = false; },
      draw(ctx) { ui.button(ctx, b.x, b.y, b.r, 'BRAKE', b.on, '#ff5a3c', 'hold'); },
    };
    return b;
  };

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = U.clamp(Math.round(r * (1 + amt)), 0, 255);
    g = U.clamp(Math.round(g * (1 + amt)), 0, 255);
    b = U.clamp(Math.round(b * (1 + amt)), 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  ui.shade = shade;

  // Tilt meter: little rear-view bike rotated by tilt, with danger zone
  // THE traffic cone seen from above, the same in every top view (owner's request): orange base with an ink outline, white
  // band, orange tip. r = base radius in whatever units the canvas is in; `base` recolours it (the slalom's missed cone).
  // CONE_R is its radius in metres in the courses: 10% bigger than the first cones (owner's request).
  ui.CONE_R = 0.22;
  ui.coneR = (sc) => Math.max(7.7, ui.CONE_R * sc);
  ui.cone = function (ctx, x, y, r, base = '#ff7a1a') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(x + r * 0.22, y + r * 0.22, r, 0, 7); ctx.fill();
    ctx.fillStyle = base; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = r * 0.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
    ctx.fillStyle = base; ctx.beginPath(); ctx.arc(x, y, r * 0.32, 0, 7); ctx.fill();
  };
  // cones every `gap` metres along segments [ax, ay, bx, by] (metres) → [[x, y], …]
  ui.coneLine = function (segs, gap) {
    const out = [];
    for (const [ax, ay, bx, by] of segs) {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap));
      for (let i = 0; i <= n; i++) out.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
    }
    return out;
  };

  // the LEAN gauge: how far the phone is tilted (calibrated), with the red zone. Settings → Tilt guide can hide it (owner's request).
  ui.tiltMeter = function (ctx, x, y, tilt, danger = 46, label = 'LEAN') {
    if (LR.settings.tiltGuide === false) return;
    ctx.save();
    const r = 46;
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0);
    ctx.lineTo(x + r, y + 8); ctx.lineTo(x - r, y + 8); ctx.closePath();
    ctx.fillStyle = 'rgba(255,248,231,0.92)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
    ui.leanFace(ctx, x, y, r - 8, tilt, danger, 22);
    ui.tiltSpot(x, y - r / 2, r + 4);
    const z = ui.zeroed();
    ui.plain(ctx, z ? 'ZEROED!' : label, x, y + 20, 12, z ? '#2f8f47' : INK, 'center', 800);
  };
  // the inside of a LEAN gauge: the red zones past `danger` degrees and a little bike from behind leaning with the phone
  ui.leanFace = function (ctx, x, y, r, tilt, danger, size) {
    ctx.save();
    const d = U.deg(danger);
    ctx.lineWidth = Math.max(4, r * 0.18); ctx.strokeStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI, -Math.PI / 2 - d); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2 + d, 0); ctx.stroke();
    ctx.translate(x, y + 4);
    ctx.rotate(U.deg(U.clamp(tilt, -88, 88)));
    LR.bike.rear(ctx, 0, 0, 0, size, { mini: true });
    ctx.restore();
  };
  // tap a LEAN gauge to zero the tilt where the phone is held now (owner's request): each gauge marks its spot as it draws,
  // and js/input.js checks a tap against the spot drawn this frame
  ui.tiltSpot = (x, y, r) => { ui.tiltHit = { x, y, r, t: LR.time }; };
  ui.zeroed = () => LR.time - (ui.tiltZeroT || -9) < 0.9;

  /* ---------- FX: popups, banner, particles ---------- */
  const fx = (LR.fx = { pops: [], parts: [], banner: null });

  fx.clear = () => { fx.pops.length = 0; fx.parts.length = 0; fx.banner = null; };

  fx.pop = function (text, x, y, color = '#ffd84d', size = 30) {
    fx.pops.push({ text, x, y, color, size, t: 0, life: 1.1 });
  };

  // life (s) is optional: a notice with one fades out and goes away; without one it stays (course results).
  fx.show = function (text, color = '#ffd84d', sub = '', life = 0) {
    fx.banner = { text, color, sub, t: 0, life };
  };

  fx.burst = function (x, y, colors = ['#ffd84d', '#ff5a3c', '#3fbf5f', '#5ab0ff'], n = 18, speed = 220) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, t: 0, life: 0.7 + Math.random() * 0.5, c: U.pick(colors), r: 3 + Math.random() * 4, g: 500 });
    }
  };

  fx.drop = function (x, y, vx, vy, c = '#6b3b1c') {
    fx.parts.push({ x, y, vx, vy, t: 0, life: 1.2, c, r: 3 + Math.random() * 3, g: 900 });
  };

  fx.update = function (dt) {
    for (const p of fx.pops) p.t += dt;
    fx.pops = fx.pops.filter((p) => p.t < p.life);
    for (const p of fx.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    fx.parts = fx.parts.filter((p) => p.t < p.life);
    if (fx.banner) { fx.banner.t += dt; if (fx.banner.life && fx.banner.t >= fx.banner.life) fx.banner = null; }
  };

  fx.draw = function (ctx) {
    for (const p of fx.parts) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of fx.pops) {
      const k = p.t / p.life;
      const s = k < 0.15 ? U.lerp(0.4, 1.15, k / 0.15) : k < 0.25 ? U.lerp(1.15, 1, (k - 0.15) / 0.1) : 1;
      ctx.save();
      ctx.globalAlpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      ctx.translate(p.x, p.y - k * 40);
      ctx.scale(s, s);
      ui.text(ctx, p.text, 0, 0, p.size, p.color);
      ctx.restore();
    }
    const b = fx.banner;
    if (b) {
      const k = Math.min(1, b.t / 0.35);
      const s = k < 1 ? 0.3 + Math.sin(k * Math.PI * 0.75) * 1.0 : 1;
      ctx.save();
      if (b.life) ctx.globalAlpha = Math.max(0, Math.min(1, (b.life - b.t) / 0.4));   // fade over the last 0.4 s
      ctx.translate(LR.W / 2, LR.H * 0.4);
      ctx.rotate(-0.06);
      ctx.scale(s, s);
      ctx.font = `800 64px ${FONT}`;
      const size = Math.min(64, (64 * (LR.W - 56)) / (ctx.measureText(b.text).width * 1.12));
      ui.text(ctx, b.text, 0, 0, size, b.color);
      if (b.sub) ui.text(ctx, b.sub, 0, size * 0.85, 22, '#fff');
      ctx.restore();
    }
  };

  /* The tester with a clipboard who watches every course during the TP Test (owner's request). Courses call
     `LR.tester.top` (seen from above) or `LR.tester.stand` (standing, seen from the side); both draw nothing outside the test. */
  LR.tester = {
    on: () => !!(LR.app && LR.app.mode === 'maptest'),
    // where the map's tester stands beside this course ({ along, side } in metres, see LR.circuit.testerRel), or null
    rel: (id) => (LR.app && LR.app.mode === 'maptest' && LR.circuit && LR.circuit.testerRel ? LR.circuit.testerRel(id) : null),
    // top-down courses: the nearest spot to (x, y) that `clear(x, y)` accepts, within 2.5 m; null if there is none
    snap(x, y, clear) {
      for (let r = 0; r <= 2.5; r += 0.25) for (let a = 0; a < (r ? 16 : 1); a++) {
        const px = x + Math.cos((a / 16) * 2 * Math.PI) * r, py = y + Math.sin((a / 16) * 2 * Math.PI) * r;
        if (clear(px, py)) return [px, py];
      }
      return null;
    },
    // the tester only writes on the clipboard once the course is over (owner's request: the hand was too busy)
    writing: () => !!(LR.scene && LR.scene.g && LR.scene.g.finished),
    // reactions (owner's request): the tester flinches at a mistake and waves, with a green tick, for something done well.
    // The courses' own sounds drive it: good() = well done, bonk() = a slip, bad() = a fail.
    mood: null, moodT: -9,
    react(mood) { if (this.on()) { this.mood = mood; this.moodT = LR.time; } },
    calm() { this.moodT = -9; },   // drop the reaction, e.g. when a course moves on to its next step and view
    feel() { const age = LR.time - this.moodT; return age >= 0 && age < 1.6 ? { mood: this.mood, age } : null; },
    // speech mark above the head: green tick, orange or red "!"
    bubble(ctx, x, y, r, f) {
      const k = Math.min(1, f.age / 0.12) * (f.age > 1.3 ? Math.max(0, (1.6 - f.age) / 0.3) : 1), good = f.mood === 'good';
      ctx.save(); ctx.translate(x, y - (good ? 0 : Math.abs(Math.sin(f.age * 18)) * r * 0.25 * Math.max(0, 1 - f.age))); ctx.scale(k, k);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = good ? '#3fbf5f' : f.mood === 'bad' ? '#e8222f' : '#ff9f1a'; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = r * 0.26; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      if (good) { ctx.moveTo(-r * 0.45, 0); ctx.lineTo(-r * 0.12, r * 0.36); ctx.lineTo(r * 0.48, -r * 0.34); ctx.stroke(); }
      else { ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.08); ctx.stroke(); ctx.beginPath(); ctx.arc(0, r * 0.46, r * 0.14, 0, 7); ctx.fill(); }
      ctx.restore();
    },
    // top-down: (x, y) screen px, sc = px per metre, (bx, by) = where the bike is on screen, so the tester turns to watch it
    top(ctx, x, y, sc, bx, by) {
      if (!this.on() || !LR.person) return;
      const f = this.feel(), jolt = f && f.mood !== 'good' ? Math.sin(f.age * 40) * 2.5 * Math.max(0, 1 - f.age * 1.6) : 0;   // a start at a mistake
      LR.person(ctx, x + jolt, y, sc, Math.atan2(by - y, bx - x), { top: '#f4f1e8', cap: '#27364f', clip: !f && this.writing() ? 0.6 : 0, t: LR.time * 0.6 });
      if (f) this.bubble(ctx, x, y - sc * 0.62, Math.max(8, sc * 0.2), f);
    },
    // standing: feet at (x, footY), h = height in px; dir = 1 faces screen-right, -1 screen-left
    stand(ctx, x, footY, h, dir = 1) {
      if (!this.on()) return;
      const u = h / 1.72, INK = ui.INK, t = LR.time, w = this.writing() ? 1 : 0, f = this.feel(), good = f && f.mood === 'good', oops = f && !good;
      const hop = oops ? Math.abs(Math.sin(f.age * 11)) * 0.09 * u * Math.max(0, 1 - f.age * 1.4) : 0;   // a little jump at a mistake
      if (f) this.bubble(ctx, x, footY - h - 0.2 * u, Math.max(9, 0.17 * u), f);
      ctx.save(); ctx.translate(x, footY - hop);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.34 * u, 0.07 * u, 0, 0, 7); ctx.fill();
      ctx.scale(u * dir, u); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const limb = (x0, y0, x1, y1, w, c) => { ctx.strokeStyle = INK; ctx.lineWidth = w + 0.04; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
      limb(-0.09, -0.8, -0.1, -0.06, 0.15, '#2a3550'); limb(0.09, -0.8, 0.1, -0.06, 0.15, '#2a3550');                        // legs
      ctx.fillStyle = '#17181c'; for (const sx of [-0.1, 0.1]) { ctx.beginPath(); ctx.ellipse(sx + 0.04, -0.03, 0.13, 0.055, 0, 0, 7); ctx.fill(); }   // shoes
      ctx.lineWidth = 0.025; ctx.strokeStyle = INK;
      ui.rr(ctx, -0.21, -1.4, 0.42, 0.66, 0.12); ctx.fillStyle = '#f4f1e8'; ctx.fill(); ctx.stroke();                          // shirt
      ctx.fillStyle = '#27364f'; ctx.fillRect(-0.03, -1.38, 0.06, 0.3);                                                          // tie
      // clipboard held in front, pen hand scribbling
      limb(-0.19, -1.3, 0.12, -1.0, 0.11, '#f4f1e8');
      ctx.save(); ctx.translate(0.26, -1.08); ctx.rotate(-0.25);
      ui.rr(ctx, -0.15, -0.19, 0.3, 0.38, 0.03); ctx.fillStyle = '#b98a54'; ctx.fill(); ctx.lineWidth = 0.025; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-0.11, -0.14, 0.22, 0.29);
      ctx.strokeStyle = '#9aa3b5'; ctx.lineWidth = 0.015; for (const ly of [-0.08, -0.02, 0.04]) { ctx.beginPath(); ctx.moveTo(-0.08, ly); ctx.lineTo(0.08, ly); ctx.stroke(); }
      ctx.fillStyle = '#5b606b'; ctx.fillRect(-0.05, -0.21, 0.1, 0.05);
      ctx.restore();
      // pen hand: scribbling, or raised in a wave for "well done" (a thumb read as a rude finger at this size; owner's note), or thrown up at a mistake
      const px = good ? 0.44 + Math.sin(t * 8) * 0.05 : oops ? 0.36 : 0.24 + Math.sin(t * 9) * 0.03 * w, py = good ? -1.6 : oops ? -1.66 : -1.08 + Math.cos(t * 6.5) * 0.02 * w;
      limb(0.19, -1.3, px, py, 0.11, '#f4f1e8');
      ctx.strokeStyle = INK; ctx.lineWidth = 0.025; ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(px, py, good ? 0.075 : 0.06, 0, 7); ctx.fill(); ctx.stroke();   // open hand when waving
      // head, cap with its peak forward
      ctx.beginPath(); ctx.arc(0, -1.56, 0.15, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0.09, -1.55, 0.02, 0, 7); ctx.fill();
      ctx.fillStyle = '#27364f'; ctx.beginPath(); ctx.arc(0, -1.6, 0.155, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ui.rr(ctx, 0.02, -1.63, 0.26, 0.05, 0.02); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  };

  // the courses' own sounds tell the tester how the ride is going
  for (const [k, mood] of [['good', 'good'], ['bonk', 'oops'], ['bad', 'bad']]) {
    const play = LR.audio[k];
    LR.audio[k] = function () { LR.tester.react(mood); return play.apply(this, arguments); };
  }

  // rain over the whole screen on a rainy day (LR.weather.rain): a cool tint and slanted streaks
  ui.rain = function (ctx) {
    const W = LR.W, H = LR.H, t = LR.time;
    ctx.save();
    ctx.fillStyle = 'rgba(46,66,104,0.13)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(235,245,255,0.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 64; i++) {
      const y = ((i * 53.7 + t * (640 + (i % 7) * 85)) % (H + 60)) - 30, x = ((((i * 131.9 - y * 0.25) % (W + 80)) + W + 80) % (W + 80)) - 40, len = 13 + (i % 4) * 4;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.25, y + len);
    }
    ctx.stroke(); ctx.restore();
  };

  // Sky for the side and rear views (owner's request: night shows in every course where the sky is seen). By day the
  // course's own blue gradient (c0 at the top, c1 at the horizon); at night a deep blue sky with twinkling stars and a
  // crescent moon at (mx, my), or a starless overcast one on a wet night. Returns true at night.
  ui.sky = function (ctx, x, y, w, h, c0, c1, mx, my) {
    const night = LR.weather.night, wet = LR.weather.rain;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (!night) { g.addColorStop(0, c0); g.addColorStop(1, c1); }
    else if (wet) { g.addColorStop(0, '#161b2b'); g.addColorStop(1, '#3a4257'); }
    else { g.addColorStop(0, '#0b1338'); g.addColorStop(0.7, '#25306a'); g.addColorStop(1, '#4b4f86'); }   // a floodlit glow low down
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (!night || wet) return night;
    const t = performance.now() / 1000;
    ctx.save(); ctx.fillStyle = '#fffbe0';
    for (let i = 0; i < 70; i++) {
      const fx = (Math.sin(i * 127.1) * 43758.5453) % 1, fy = (Math.sin(i * 311.7) * 24634.6345) % 1;
      const sx = x + Math.abs(fx) * w, sy = y + Math.abs(fy) ** 1.4 * h * 0.85, r = i % 9 ? 0.8 : 1.5;
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * (1.3 + (i % 5) * 0.4) + i);
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    ctx.restore();
    if (mx != null) {   // crescent moon
      ctx.save(); ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.clip();
      ctx.beginPath(); ctx.rect(mx - 30, my - 30, 60, 60); ctx.arc(mx + 12, my - 9, 23, 0, Math.PI * 2);
      ctx.fillStyle = '#fffbe0'; ctx.fill('evenodd'); ctx.restore();
    }
    return true;
  };
  ui.atNight = (day, night) => (LR.weather.night ? night : day);   // a colour that darkens at night (hills, buildings)

  // the one far-off background for every side and rear view: the E-brake's city skyline over a grass verge (owner's request: no hills anywhere).
  // gy = where the verge meets the road, scroll = px the camera has moved (parallax), k = size (smaller = further away),
  // bottom = how far down the verge is painted (for a course whose own ground is drawn over it later)
  ui.city = function (ctx, W, gy, scroll = 0, k = 1, bottom = gy) {
    const step = 140 * k, span = 8 * step, verge = 40 * k;
    for (let n = 0; n < 8; n++) for (let bx = ((n * step - scroll) % span + span) % span - step; bx < W + step; bx += span) {
      const bh = (80 + ((n * 53) % 5) * 22) * k;
      ctx.fillStyle = n % 2 ? ui.atNight('#bfe3f5', '#2a3660') : ui.atNight('#a8d6ee', '#243055'); ctx.fillRect(bx, gy - bh - verge, 90 * k, bh);
      if (LR.weather.night) {   // lit windows, some dark (fixed per building)
        for (let wy = gy - bh - 28 * k; wy < gy - 52 * k; wy += 20 * k) for (let wx = 10 * k; wx < 80 * k; wx += 22 * k) {
          const on = Math.sin(n * 7.3 + (wx / k) * 1.7 + ((wy - gy) / k) * 0.37) > -0.2;
          ctx.fillStyle = on ? 'rgba(255,214,120,0.85)' : 'rgba(10,16,40,0.5)'; ctx.fillRect(bx + wx, wy, 10 * k, 10 * k);
        }
      }
    }
    ctx.fillStyle = ui.atNight('#7cc95d', '#467a4a'); ctx.fillRect(-60, gy - verge, W + 120, bottom - gy + verge);   // past both edges, for a view that rolls (Plank)
  };

  // night over a course (LR.weather.night): dark blue, lightest round the middle where the bike is, as if lit by its lamp. Looks only.
  ui.night = function (ctx) {
    const W = LR.W, H = LR.H, g = ctx.createRadialGradient(W / 2, H * 0.56, H * 0.16, W / 2, H * 0.56, H * 0.78);
    g.addColorStop(0, 'rgba(8,14,44,0.06)'); g.addColorStop(1, 'rgba(8,14,44,0.25)');   // floodlit, so only gently dark (owner's note)
    ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  };
})();
