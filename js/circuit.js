/* Circuit Map: open from the start. Its TP Test (Full Circuit) is the licence test, and Self Practice is the other mode (owner's request).
   The layout follows the owner's high-resolution plan of the test circuit, hand-built from clean shapes in
   js/circuit-map.js (plan pixels, MAP.M metres each). Plank, Pylon Slalom, E-brake and Bumpy are placed where the
   owner's first reference map shows them. The yellow-box junction in the middle has a traffic light.
   Tilt to steer, THROTTLE slider + BRAKE button like the Slope, and hold PUSH to walk the bike backwards (owner's request).
   Modes: 'free' = ride anywhere; riding onto a marker starts that course (owner's request). A finished course puts
                   you at its exit (EXIT_PX); after a whole-map jump onto a marker you sit on it: tap ▶ to play or ride off. The 🗺 button shows the whole map;
                   tap a marker or a road there to jump to it. ?mapview opens this straight from the URL, for testing.
          'test' = ride the class's course order from START; each marker starts its course automatically;
                   back at START the Licence Test Result shows, with an extra "Circuit riding" row.
   Riding into the yellow box on a red light costs 20 demerit points in the TP Test (a notice only in Self Practice). Grass = +2 and back onto the road. */
(function () {
  const U = LR.util, ui = LR.ui;
  const MAP = LR.circuitMap, M = MAP.M;                      // metres per map pixel
  const MW = MAP.w, MH = MAP.h;
  const CRASH_KMH = 25;   // hitting the grass faster than this is a crash: black-and-white WASTED screen, then back to the menu (owner's request)
  const NOTE = 2.5;   // seconds a circuit notice (RED LIGHT!, ON THE GRASS! ...) stays up before it fades away
  const VMAX = 10,   // fallback top speed (m/s) if a class has no circuit.vmax
    ACC = 3.2, BRAKE = 7.5, DRAG = 0.7, RMIN = 2.6, MAX_YAW = 1.5;
  const THROTTLE_RETURN = 0.7;                                 // released throttle eases back to zero: fraction of full per second
  const WET_BRAKE = 0.65;                                      // BRAKE strength on a rainy day
  const PUSH_V = 0.9;                                          // walking the bike backwards, m/s
  const K = 0.1 / M;                                           // drawing sizes below are in px at 0.1 m/px
  const ARROW = 1.5;                                           // floor arrow size: the largest that fits the 2 m zig-zag gaps
  const m = (px) => px * M;

  // yellow box junction (map px) and its half sizes in metres
  const BOXPX = MAP.box;
  const J = [m((BOXPX[0] + BOXPX[2]) / 2), m((BOXPX[1] + BOXPX[3]) / 2)];
  const BHX = m((BOXPX[2] - BOXPX[0]) / 2), BHY = m((BOXPX[3] - BOXPX[1]) / 2);

  // ---- map shapes → Path2D (map px) ----
  // a shape is an SVG path string or { p: [x1, y1, ...], r } (polygon with rounded corners)
  function P2(sh) {
    if (typeof sh === 'string') return new Path2D(sh);
    const q = sh.p, n = q.length / 2, r = sh.r || 0, p = new Path2D();
    const pt = (i) => [q[((i + n) % n) * 2], q[((i + n) % n) * 2 + 1]];
    if (!r) { for (let i = 0; i < n; i++) (i ? p.lineTo : p.moveTo).apply(p, pt(i)); p.closePath(); return p; }
    const [ax, ay] = pt(-1), [bx, by] = pt(0);
    p.moveTo((ax + bx) / 2, (ay + by) / 2);
    for (let i = 0; i < n; i++) {
      const [cx, cy] = pt(i), [dx, dy] = pt(i + 1);
      const rr = Math.min(r, U.dist(cx, cy, dx, dy) / 2, U.dist(cx, cy, ...pt(i - 1)) / 2);
      p.arcTo(cx, cy, dx, dy, rr);
    }
    p.closePath();
    return p;
  }
  const P = {
    bounds: P2(MAP.bounds), grass: MAP.grass.map(P2), islands: MAP.islands.map(P2), buildings: MAP.buildings.map(P2), sheds: (MAP.sheds || []).map(P2),
    carve: MAP.carve.map((c) => ({ p: P2(c.d), w: c.w, e: c.edge ? P2(c.edge) : null })), dashes: MAP.dashes.map(P2), stops: MAP.stops.map(P2), hatch: [].concat(MAP.hatch).map(P2),
    bold: (MAP.bold || []).map(P2), solids: (MAP.solids || []).map(P2),
    bLines: (MAP.buildingLines || []).map(P2), rampLine: MAP.rampLine ? P2(MAP.rampLine) : null,
  };
  const COL = { grass: '#3f9b3c', edge: '#2f7d2d', road: '#6b717c', wall: '#4a4f57', bldg: '#e4e7eb', ink: '#2a2e35' };

  // ground layers. mask = true paints drivable white / blocked black (no outlines, no markings)
  function paintGround(x, mask, lw1 = 1) {
    const g = mask ? '#000' : COL.grass, r = mask ? '#fff' : COL.road, e = mask ? '#000' : COL.edge;
    const ol = Math.max(0.5 * K, lw1 * 1.6);
    x.lineJoin = 'round'; x.lineCap = 'butt';
    x.fillStyle = g; x.fillRect(-200, -200, MW + 400, MH + 400);
    x.fillStyle = r; x.fill(P.bounds);
    for (const p of P.grass) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const c of P.carve) {
      if (c.w) {
        if (!mask) { x.lineWidth = c.w + ol * 2; x.strokeStyle = e; x.stroke(c.e || c.p); }
        x.lineWidth = c.w; x.strokeStyle = r; x.lineJoin = 'miter'; x.stroke(c.p); x.lineJoin = 'round';
      } else {
        if (!mask) { x.lineWidth = ol * 2; x.strokeStyle = e; x.stroke(c.p); }
        x.fillStyle = r; x.fill(c.p);
      }
    }
    for (const p of P.islands) { x.fillStyle = g; x.fill(p); if (!mask) { x.lineWidth = ol; x.strokeStyle = e; x.stroke(p); } }
    for (const p of P.buildings) { x.fillStyle = mask ? '#000' : COL.bldg; x.fill(p); if (!mask) { x.lineWidth = Math.max(0.6 * K, lw1 * 2); x.strokeStyle = COL.ink; x.stroke(p); } }
    if (mask) { x.fillStyle = '#000'; for (const p of P.sheds) x.fill(p); } else drawRoofs(x, lw1);
    if (!mask) { x.lineWidth = Math.max(0.5 * K, lw1 * 1.5); x.strokeStyle = COL.ink; for (const p of P.bLines) x.stroke(p); }
    x.fillStyle = mask ? '#000' : '#17181c'; for (const [wx, wy, ww, wh] of MAP.walls || []) x.fillRect(wx, wy, ww, wh);   // barriers
    x.lineWidth = 9 * K; x.strokeStyle = mask ? '#000' : COL.wall; x.stroke(P.bounds);
    if (mask && MAP.closed) { x.fillStyle = '#000'; x.beginPath(); const c = MAP.closed; x.moveTo(c[0], c[1]); for (let i = 2; i < c.length; i += 2) x.lineTo(c[i], c[i + 1]); x.closePath(); x.fill(); }
  }

  // drivable mask (1 = road) at RES samples per map px, rasterised once from the same shapes that are drawn
  const RES = M < 0.2 ? 1 : 2;
  // roofs (owner's request): solar panels on the main building, and the training shed's ribbed metal roof with a shadow
  let ROOF = null;
  function roofParts() {
    if (ROOF) return ROOF;
    const t = document.createElement('canvas').getContext('2d'), panels = new Path2D(), cells = new Path2D();
    for (const bi of MAP.solar || []) {
      const b = MAP.buildings[bi], pts = b.p, path = P.buildings[bi];
      // panel rows run along the building's long side (its first edge): pairs of rows with a walkway between
      const a = Math.atan2(pts[3] - pts[1], pts[2] - pts[0]), ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
      const PW = 10 * K, PH = 17 * K, GAP = 1 * K, WALK = 6 * K, EDGE = 7 * K;   // a panel is 1.0 m x 1.7 m
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (let i = 0; i < pts.length; i += 2) { const u = pts[i] * ux + pts[i + 1] * uy, v = pts[i] * vx + pts[i + 1] * vy; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const at = (u, v) => [u * ux + v * vx, u * uy + v * vy];
      const fits = (u, v, w, h) => [[-EDGE, -EDGE], [w + EDGE, -EDGE], [w + EDGE, h + EDGE], [-EDGE, h + EDGE]].every(([du, dv]) => t.isPointInPath(path, ...at(u + du, v + dv)));
      for (let v = v0, row = 0; v + PH < v1; v += PH + (row % 2 ? WALK : GAP), row++) {
        for (let u = u0; u + PW < u1; u += PW + GAP) {
          if (!fits(u, v, PW, PH)) continue;
          const c = [at(u, v), at(u + PW, v), at(u + PW, v + PH), at(u, v + PH)];
          panels.moveTo(...c[0]); for (const q of c.slice(1)) panels.lineTo(...q); panels.closePath();
          for (const f of [1 / 3, 2 / 3]) { cells.moveTo(...at(u + PW * f, v)); cells.lineTo(...at(u + PW * f, v + PH)); }   // the cell grid
          for (const f of [0.25, 0.5, 0.75]) { cells.moveTo(...at(u, v + PH * f)); cells.lineTo(...at(u + PW, v + PH * f)); }
        }
      }
    }
    // shed roof: ribs running down from the ridge (the long side along the road) to the far edges
    const ribs = new Path2D(), ridges = new Path2D();
    for (const sh of MAP.sheds || []) {
      const pts = sh.p, b2 = Math.atan2(pts[5] - pts[3], pts[4] - pts[2]);
      const dx = Math.cos(b2), dy = Math.sin(b2), nx = -dy, ny = dx;   // along the road edge, and across it
      let lo = 1e9, hi = -1e9, a0 = 1e9, a1 = -1e9;
      for (let i = 0; i < pts.length; i += 2) { const along = pts[i] * dx + pts[i + 1] * dy, across = pts[i] * nx + pts[i + 1] * ny; lo = Math.min(lo, along); hi = Math.max(hi, along); a0 = Math.min(a0, across); a1 = Math.max(a1, across); }
      for (let q = lo + 4 * K; q < hi; q += 4 * K) { ribs.moveTo(q * dx + a0 * nx, q * dy + a0 * ny); ribs.lineTo(q * dx + a1 * nx, q * dy + a1 * ny); }
      const mid = (a0 + a1) / 2; ridges.moveTo(lo * dx + mid * nx, lo * dy + mid * ny); ridges.lineTo(hi * dx + mid * nx, hi * dy + mid * ny);
    }
    return (ROOF = { panels, cells, ribs, ridges });
  }
  function drawRoofs(x, lw1) {
    const R = roofParts();
    x.save();
    x.fillStyle = '#1f3b6e'; x.fill(R.panels);
    x.lineWidth = Math.max(0.25 * K, lw1 * 0.6); x.strokeStyle = 'rgba(140,175,225,0.55)'; x.stroke(R.cells);
    x.lineWidth = Math.max(0.35 * K, lw1 * 0.8); x.strokeStyle = '#c9d3de'; x.stroke(R.panels);   // aluminium frames
    for (const p of P.sheds) {
      x.save(); x.translate(3 * K, 3 * K); x.fillStyle = 'rgba(0,0,0,0.22)'; x.fill(p); x.restore();   // shadow: the roof stands on posts
      x.fillStyle = '#b9c7d6'; x.fill(p);
      x.save(); x.clip(p);
      x.lineWidth = Math.max(0.4 * K, lw1 * 0.8); x.strokeStyle = 'rgba(90,110,135,0.45)'; x.stroke(R.ribs);
      x.lineWidth = Math.max(1.2 * K, lw1 * 2); x.strokeStyle = '#8d9db0'; x.stroke(R.ridges);
      x.restore();
      x.lineWidth = Math.max(0.6 * K, lw1 * 2); x.strokeStyle = COL.ink; x.stroke(p);
    }
    x.restore();
  }
  /* ---------- a lived-in look (owner's request): wear on the asphalt, chipped paint on the markings, bushes on the grass.
     Made once from a fixed seed, so the map looks the same every visit. Looks only: none of it changes the riding. ---------- */
  function seeded(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const CELL = 128;   // map px: the wear is collected per square while it is made
  const NCX = Math.ceil(MW / CELL), NCY = Math.ceil(MH / CELL);
  let WEAR = null, BUSHES = null;
  function cellOf(store, x, y) {
    const cx = U.clamp(Math.floor(x / CELL), 0, NCX - 1), cy = U.clamp(Math.floor(y / CELL), 0, NCY - 1), k = cy * NCX + cx;
    return store[k] || (store[k] = {});
  }
  const pathIn = (c, name) => c[name] || (c[name] = new Path2D());
  function blob(p, x, y, r, rnd, n = 6) {   // a small irregular polygon
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, rr = r * (0.55 + rnd() * 0.6);
      i ? p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    p.closePath();
  }
  function wearParts() {
    if (WEAR || !MASK) return WEAR;
    const rnd = seeded(20261224), cells = {};
    const road = (x, y, r = 0) => maskAt(x, y) && (!r || (maskAt(x + r, y) && maskAt(x - r, y) && maskAt(x, y + r) && maskAt(x, y - r)));
    const pick = (r) => { for (let i = 0; i < 40; i++) { const x = rnd() * MW, y = rnd() * MH; if (road(x, y, r)) return [x, y]; } return null; };
    // grain: light and dark specks all over the asphalt
    for (let i = 0; i < 9000; i++) {
      const q = pick(0); if (!q) continue;
      const c = cellOf(cells, q[0], q[1]), sz = (0.5 + rnd() * 0.9) * K;
      pathIn(c, rnd() < 0.5 ? 'specL' : 'specD').rect(q[0], q[1], sz, sz);
    }
    // oil and rubber stains: a few overlapping blobs each
    for (let i = 0; i < 170; i++) {
      const r = (3 + rnd() * 7) * K, q = pick(r); if (!q) continue;
      const p = pathIn(cellOf(cells, q[0], q[1]), rnd() < 0.4 ? 'stainD' : 'stainL');
      for (let j = 0, n = 2 + Math.floor(rnd() * 3); j < n; j++) blob(p, q[0] + (rnd() - 0.5) * r, q[1] + (rnd() - 0.5) * r, r * (0.5 + rnd() * 0.5), rnd, 8);
    }
    // patched asphalt: square-cut repairs, a shade different, with a dark seam
    for (let i = 0; i < 45; i++) {
      const w = (12 + rnd() * 24) * K, h = (10 + rnd() * 16) * K, a = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4][Math.floor(rnd() * 4)] + (rnd() - 0.5) * 0.08;
      const q = pick(Math.max(w, h) / 2); if (!q) continue;
      const ca = Math.cos(a), sa = Math.sin(a), pts = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [q[0] + (u * ca - v * sa) / 2, q[1] + (u * sa + v * ca) / 2]);
      if (!pts.every(([x, y]) => road(x, y))) continue;
      const p = pathIn(cellOf(cells, q[0], q[1]), rnd() < 0.5 ? 'patchL' : 'patchD');
      pts.forEach(([x, y], j) => (j ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath();
    }
    // tyre skid marks along the lanes the learners ride
    for (let i = 0; i < 60; i++) {
      let d = rnd() * LAP.len; const len = 2.5 + rnd() * 4, off = (rnd() - 0.5) * 2.6, wob = (rnd() - 0.5) * 0.5;
      const p0 = lapAt(d); if (!road(p0.x / M, p0.y / M, 4 * K)) continue;
      const p = pathIn(cellOf(cells, p0.x / M, p0.y / M), 'skid');
      for (let t = 0; t <= len; t += 0.4) {
        const q = lapAt(d + t), o = off + wob * Math.sin((t / len) * Math.PI), x = (q.x - Math.sin(q.h) * o) / M, y = (q.y + Math.cos(q.h) * o) / M;
        t ? p.lineTo(x, y) : p.moveTo(x, y);
      }
    }
    // cracks: thin jagged lines, sometimes with a branch
    for (let i = 0; i < 120; i++) {
      const q = pick(3 * K); if (!q) continue;
      const p = pathIn(cellOf(cells, q[0], q[1]), 'crack');
      const walk = (x, y, a, n) => { p.moveTo(x, y); for (let j = 0; j < n; j++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * (1.5 + rnd() * 2.5) * K; y += Math.sin(a) * (1.5 + rnd() * 2.5) * K; if (!road(x, y)) break; p.lineTo(x, y); } return [x, y, a]; };
      const [bx, by, ba] = walk(q[0], q[1], rnd() * 7, 3 + Math.floor(rnd() * 5));
      walk(q[0], q[1], rnd() * 7, 3 + Math.floor(rnd() * 5));
      if (rnd() < 0.4) walk(bx, by, ba + (rnd() < 0.5 ? 1 : -1), 2 + Math.floor(rnd() * 3));
    }
    // chipped and faded paint: draw the markings alone once, then knock road-coloured chips out of them
    const oc = document.createElement('canvas'); oc.width = MW; oc.height = MH;
    const ox = oc.getContext('2d');
    drawWorld(ox, { lightT: 0 }, 1, true);
    const img = ox.getImageData(0, 0, MW, MH).data;
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      const i = (y * MW + x) * 4;
      if (img[i] < 215 || img[i + 1] < 215 || img[i + 2] < 215 || !maskAt(x + 0.5, y + 0.5)) continue;
      const r = rnd();
      if (r < 0.055) blob(pathIn(cellOf(cells, x, y), 'chip'), x + rnd(), y + rnd(), (0.35 + rnd() * 0.75) * K, rnd, 5);
      else if (r < 0.07) blob(pathIn(cellOf(cells, x, y), 'fade'), x + rnd(), y + rnd(), (0.9 + rnd() * 1.6) * K, rnd, 6);
    }
    return (WEAR = cells);
  }
  // The wear is painted once into two map-sized pictures, softened with a blur (owner's request: crisp scuffs looked fake),
  // then each frame draws them as one image: the scuffs at 50% under the markings, the chips over them.
  let WEAR_TEX = null, CHIP_TEX = null;
  function wearTextures() {
    if (WEAR_TEX) return true;
    const W = wearParts(); if (!W) return false;
    // paint sharp, then blur the finished picture in one pass: a filter set while painting would blur every one of the
    // hundreds of fills over the whole canvas, which took seconds on the first frame of the map
    const mk = (blur, paint) => {
      const raw = document.createElement('canvas'); raw.width = MW; raw.height = MH;
      const x = raw.getContext('2d');
      for (const k in W) paint(x, W[k]);
      const c = document.createElement('canvas'); c.width = MW; c.height = MH;
      const y = c.getContext('2d');
      if ('filter' in y) y.filter = `blur(${blur}px)`;   // where canvas filters are missing, scaling the picture up still softens it
      y.drawImage(raw, 0, 0);
      return c;
    };
    WEAR_TEX = mk(1.1, (x, c) => {
      if (c.specL) { x.fillStyle = 'rgba(255,255,255,0.07)'; x.fill(c.specL); }
      if (c.specD) { x.fillStyle = 'rgba(0,0,0,0.09)'; x.fill(c.specD); }
      if (c.patchL) { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fill(c.patchL); }
      if (c.patchD) { x.fillStyle = 'rgba(0,0,0,0.07)'; x.fill(c.patchD); }
      x.lineWidth = 0.7 * K; x.strokeStyle = 'rgba(20,22,28,0.22)'; if (c.patchL) x.stroke(c.patchL); if (c.patchD) x.stroke(c.patchD);
      if (c.stainL) { x.fillStyle = 'rgba(25,27,33,0.09)'; x.fill(c.stainL); }
      if (c.stainD) { x.fillStyle = 'rgba(20,20,26,0.17)'; x.fill(c.stainD); }
      x.lineCap = 'round'; x.lineJoin = 'round';
      if (c.skid) { x.lineWidth = 1.4 * K; x.strokeStyle = 'rgba(18,18,22,0.2)'; x.stroke(c.skid); }
      if (c.crack) { x.lineWidth = 0.6 * K; x.strokeStyle = 'rgba(25,26,32,0.38)'; x.stroke(c.crack); }
    });
    CHIP_TEX = mk(0.5, (x, c) => {
      if (c.fade) { x.fillStyle = 'rgba(107,113,124,0.4)'; x.fill(c.fade); }
      if (c.chip) { x.fillStyle = 'rgba(107,113,124,0.92)'; x.fill(c.chip); }
    });
    return true;
  }
  function drawWear(ctx) {   // under the markings, 50% see-through
    if (!wearTextures()) return;
    ctx.save(); ctx.globalAlpha = 0.5; ctx.imageSmoothingEnabled = true; ctx.drawImage(WEAR_TEX, 0, 0, MW, MH); ctx.restore();
  }
  function drawChips(ctx) {   // over the markings
    if (!wearTextures()) return;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(CHIP_TEX, 0, 0, MW, MH); ctx.restore();
  }
  // bushes on the grass: clumps of round leaves, kept off the road, buildings, the closed-off area and where people stand
  // where the traffic light heads stand (map px): each on the rider's own (left) side of the road it controls, right at
  // that road's edge, so nobody has to look across the junction (owner's requests). Found once by walking from the corner
  // towards the road. Bushes keep clear of them.
  let HEADS = null;
  function headSpots() {
    if (HEADS) return HEADS;
    const [x0, y0, x1, y1] = BOXPX, o = 12 * K, a = 20 * K;
    return (HEADS = [[x0 - o, y1 + a, 1, 0, 'ns', 0], [x1 + o, y0 - a, -1, 0, 'ns', Math.PI],                 // northbound (south-west corner), southbound (north-east)
      [x0 - a, y0 - o, 0, 1, 'ew', Math.PI / 2], [x1 + a, y1 + o, 0, -1, 'ew', -Math.PI / 2, 7 * K]].map(([x, y, dx, dy, axis, rot, nudge = 0]) => {   // eastbound (north-west), westbound (south-east)
      let n = 0; while (n < 60 * K && !onRoad(m(x + dx * n), m(y + dy * n))) n++;
      n = Math.max(0, n - 6.5 * K) + nudge;   // head centre 0.65 m back from the road edge; the east arm's light sits 0.7 m nearer still (owner's request)
      return [x + dx * n, y + dy * n, axis, rot];
    }));
  }
  function bushList() {
    if (BUSHES || !MASK) return BUSHES;
    if (!LIFE_CTX) LIFE_CTX = document.createElement('canvas').getContext('2d');
    const rnd = seeded(7071), t = LIFE_CTX, out = []; let outside = 0;
    const people = [LIFE.coach, LIFE.cat, ...QUEUE, START_TESTER, ...Object.values(MAP.testers || {}).flat(), ...TOWERS, ...Object.values(STATION_PX)];
    const lights = headSpots();
    for (let i = 0; i < 8000 && out.length < 150; i++) {
      const x = 8 + rnd() * (MW - 16), y = 8 + rnd() * (MH - 16), out_ = !t.isPointInPath(P.bounds, x, y);
      if (out_ && outside >= 40) continue;   // most of them inside the wall, where riders see them
      const r = (out_ ? 5 + rnd() * 6 : 3.5 + rnd() * 5) * K;
      let ok = true;
      for (let j = 0; j <= 8 && ok; j++) {
        const a = (j / 8) * 2 * Math.PI, d = j ? r + 2.5 * K : 0, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        if (maskAt(px, py) || inClosed(m(px), m(py))) ok = false;
        for (const b of P.buildings.concat(P.sheds)) if (ok && t.isPointInPath(b, px, py)) ok = false;
      }
      if (!ok) continue;
      t.lineWidth = 9 * K + 2 * r + 6 * K; if (t.isPointInStroke(P.bounds, x, y)) continue;   // clear of the outer wall
      if (people.some(([px, py]) => U.dist(px, py, x, y) < r + 14 * K)) continue;
      if (lights.some(([px, py]) => U.dist(px, py, x, y) < r + 22 * K)) continue;   // never over a traffic light (owner's request)
      if (out.some((b) => U.dist(b.x, b.y, x, y) < b.r + r + 14 * K)) continue;
      if (out_) outside++;
      const lobes = [], n = 4 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI + rnd() * 0.6, d = r * (0.35 + rnd() * 0.25); lobes.push([x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.5 + rnd() * 0.2)]); }
      lobes.push([x, y, r * 0.6]);
      const shade = ['#2f8436', '#367f2f', '#2b7a3c'][Math.floor(rnd() * 3)], flowers = rnd() < 0.25 ? ['#ff8fb1', '#ffd84d', '#ffffff'][Math.floor(rnd() * 3)] : null;
      const path = new Path2D(); for (const [lx, ly, lr] of lobes) { path.moveTo(lx + lr, ly); path.arc(lx, ly, lr, 0, 2 * Math.PI); }
      const fl = []; if (flowers) for (let k = 0; k < 5; k++) { const a = rnd() * 7, d = rnd() * r * 0.7; fl.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
      out.push({ x, y, r, lobes, path, shade, flowers, fl });
    }
    return (BUSHES = out);
  }
  function drawBushes(ctx, lw1) {
    const B = bushList(); if (!B) return;
    const inv = ctx.getTransform().invertSelf(), w = ctx.canvas.width, h = ctx.canvas.height;
    const a = inv.transformPoint(new DOMPoint(0, 0)), b = inv.transformPoint(new DOMPoint(w, h));
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    for (const bu of B) {
      if (bu.x < x0 - 20 || bu.x > x1 + 20 || bu.y < y0 - 20 || bu.y > y1 + 20) continue;
      ctx.save(); ctx.translate(1.6 * K, 2 * K); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fill(bu.path); ctx.restore();   // shadow
      ctx.lineWidth = Math.max(1.2 * K, lw1 * 2); ctx.strokeStyle = '#1d4f22'; ctx.stroke(bu.path);
      ctx.fillStyle = bu.shade; ctx.fill(bu.path);
      ctx.fillStyle = 'rgba(140,215,110,0.55)';   // sunlit tops of the leaves
      for (const [lx, ly, lr] of bu.lobes) { ctx.beginPath(); ctx.arc(lx - lr * 0.25, ly - lr * 0.3, lr * 0.42, 0, 2 * Math.PI); ctx.fill(); }
      if (bu.flowers) { ctx.fillStyle = bu.flowers; for (const [fx, fy] of bu.fl) { ctx.beginPath(); ctx.arc(fx, fy, 0.7 * K, 0, 2 * Math.PI); ctx.fill(); } }
    }
  }
  let MASK = null, MINI = null;
  function build() {
    const c = document.createElement('canvas'); c.width = MW * RES; c.height = MH * RES;
    const x = c.getContext('2d');
    x.scale(RES, RES);
    paintGround(x, true);
    const d = x.getImageData(0, 0, MW * RES, MH * RES).data;
    MASK = new Uint8Array(MW * RES * MH * RES);
    for (let i = 0; i < MASK.length; i++) MASK[i] = d[i * 4] > 128 ? 1 : 0;
    // minimap picture
    const [vx0, vy0, vx1, vy1] = MAP.view, ks = 400 / (vx1 - vx0);
    MINI = document.createElement('canvas'); MINI.width = 400; MINI.height = Math.round((vy1 - vy0) * ks);
    const k = MINI.getContext('2d');
    k.scale(ks, ks); k.translate(-vx0, -vy0);
    paintGround(k, false, 1 / ks);
  }
  const maskAt = (px, py) => {   // map px
    const ix = Math.floor(px * RES), iy = Math.floor(py * RES);
    if (ix < 1 || iy < 1 || ix >= MW * RES - 1 || iy >= MH * RES - 1) return false;
    return MASK[iy * MW * RES + ix] === 1;
  };
  const onRoad = (x, y) => maskAt(x / M, y / M);   // metres
  // inside the coned-off area? (metres)
  const inClosed = (x, y) => {
    const c = MAP.closed; if (!c) return false;
    const px = x / M, py = y / M; let inside = false;
    for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) {
      const xi = c[i], yi = c[i + 1], xj = c[j], yj = c[j + 1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  // how far into a barrier's stop zone (the barrier plus half a metre, so the bike stops short of it); 0 = clear. Metres in, map px out.
  const wallDepth = (x, y) => {
    const px = x / M, py = y / M, pad = 5; let d = 0;
    for (const [wx, wy, ww, wh] of MAP.walls || []) d = Math.max(d, Math.min(px - (wx - pad), wx + ww + pad - px, py - (wy - pad), wy + wh + pad - py));
    return d;
  };
  // the START area: the paved pad round the START box, inside its grass frame (map px 911-1010 x 457-685)
  const inStartArea = (x, y) => { const px = x / M, py = y / M; return px > 911 && px < 1010 && py > 457 && py < 685; };
  LR.circuitRoadAt = (px, py) => (MASK || init(), maskAt(px, py));   // map px; used by the marking check
  // nearest road point to a map-px position (stations snap onto the road)
  function snap(px, py) {
    for (let r = 0; r < 40 * K; r++) {
      for (let a = 0; a < 16; a++) {
        const x = px + Math.cos((a / 16) * 2 * Math.PI) * r, y = py + Math.sin((a / 16) * 2 * Math.PI) * r;
        if (maskAt(x, y)) return [m(x), m(y)];
      }
    }
    return [m(px), m(py)];
  }

  // course markers (map px before snapping)
  const STATION_PX = {                                     // owner's placements, on the roads beside each course
    handling: [1100, 545, 'BIKE HANDLING'],   // road below Figure 8, above the grass patch
    slope: [673, 520, 'SLOPE'],               // the right-hand (motorcycle) ramps; the left pair is for cars
    figure8: [1110, 441, 'FIGURE 8'],         // the entrance, on the road above the rings
    crank: [1170, 543, 'CRANK COURSE'],       // the entrance, bottom-left of the crank block; 1 m further west than first placed (owner's request)
    plank: [300, 670, 'NARROW PLANK'],        // outer lane of the left road; 3 m further south than first placed (owner's request)
    slalom: [300, 530, 'PYLON SLALOM'],      // 3 m past the plank's exit, so its straight line of cones fits before the curve (owner's request)
    ebrake: [685, 129, 'EMERGENCY BRAKE'],    // outer lane of the top road, 30 m west of its first spot (owner's request)
    bumpy: [1210, 129, 'BUMPY ROAD'],          // 3 m further west than first placed (owner's request)
  };
  // where the rider comes out after finishing each course (map px, heading: 0 east, 90 south; owner's placements).
  // the way the rider goes through each course on the map (degrees: 0 east, 90 south), for testerRel
  const COURSE_HEAD = { slope: 90, figure8: 180, crank: 0, plank: -90, slalom: -90, ebrake: 0, bumpy: 0 };
  const EXIT_PX = {
    handling: [1100, 545, 180],      // Bike Handling ends where it started, facing west (owner's request)
    slope: [668, 672, 90],           // 6pm: at the bottom of the ramp, heading down it
    figure8: [1137, 543, 0],         // out of the exit lane below the right ring, facing east; same y as the Crank marker (owner's request)
    crank: [1210, 441, 180],         // 1pm: the road above the Crank block, heading west; 4 m west of its first spot (owner's requests)
    plank: [300, 555, -90],          // 12pm, 11.5 m ahead: the end of the plank (owner's requests)
    slalom: [305, 365, -88],         // 12pm, 16.5 m ahead, just past the last cone: the slalom is a straight course (owner's request)
    ebrake: [1175, 129, 0],          // 3pm, 49 m east along the outer lane, heading east (owner's requests: 3 m west, then 1 m and 1 m back east)
    bumpy: [1310, 129, 0],           // 3pm, 10 m east of its marker, heading east (moved 3 m west with the marker; owner's request)
  };
  const START_PX = [975, 590];   // 5 m further north than first placed (owner's request)
  let STATIONS = null, START = null, EXITS = null;
  const NEAR = 2.1;   // course hot spot radius, metres (60% of the first 3.5 m; owner's request)
  function init() {
    if (STATIONS) return;
    build();
    STATIONS = {};
    for (const [id, [x, y, label]] of Object.entries(STATION_PX)) { const [sx, sy] = snap(x, y); STATIONS[id] = { x: sx, y: sy, label }; }
    EXITS = {};
    for (const [id, e] of Object.entries(EXIT_PX)) { if (e) { const [ex, ey] = snap(e[0], e[1]); EXITS[id] = { x: ex, y: ey, h: (e[2] * Math.PI) / 180 }; } }
    const [sx, sy] = snap(...START_PX);
    START = { x: sx, y: sy, h: -Math.PI / 2 };   // START / END pad, facing north (as in the owner's map)
  }

  // traffic light: two phases (north–south, east–west), amber, then an all-red gap
  const CYCLE = [['ns', 'g', 6], ['ns', 'a', 2], ['-', 'r', 1.5], ['ew', 'g', 6], ['ew', 'a', 2], ['-', 'r', 1.5]];
  const CYC_T = CYCLE.reduce((s, c) => s + c[2], 0);
  function lightAt(t, axis) {
    let k = ((t % CYC_T) + CYC_T) % CYC_T;
    for (const [ax, col, d] of CYCLE) { if (k < d) return ax === axis ? col : 'r'; k -= d; }
    return 'r';
  }
  const inBoxAt = (x, y) => Math.abs(x - J[0]) < BHX && Math.abs(y - J[1]) < BHY;

  /* ---------- tiny life on the map, purely for looks (owner's request): birds on the grass that scatter when you ride
     close, the instructor waving by the START box, a cat napping in the car park ---------- */
  const LIFE = { cat: [405, 512], coach: [1024, 586] };   // map px: car park block west of the slopes; on the grass patch east of the START box (owner's request)
  const KEEP = [LIFE.coach, LIFE.cat];   // map px the birds keep clear of (testers and the queue are added below)
  const BIRD_COLS = ['#8a6a4f', '#6f7b8a', '#a57d5c', '#5d6b52'];
  let LIFE_CTX = null;
  function grassSpot(px, py) {   // map px: on the grass inside the wall, clear of the road, buildings and the closed-off area
    if (!LIFE_CTX) LIFE_CTX = document.createElement('canvas').getContext('2d');
    if (!LIFE_CTX.isPointInPath(P.bounds, px, py) || inClosed(m(px), m(py))) return false;
    if (KEEP.some(([kx, ky]) => U.dist(px, py, kx, ky) < 15)) return false;   // birds keep clear of the instructor, the cat and the other people
    for (const b of P.buildings.concat(P.sheds)) if (LIFE_CTX.isPointInPath(b, px, py)) return false;
    if ((bushList() || []).some((b) => U.dist(b.x, b.y, px, py) < b.r + 6 * K)) return false;   // keep off the bushes
    for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) if (maskAt(px + dx, py + dy)) return false;
    return true;
  }
  function Life() {
    this.t = 0; this.birds = []; this.cat = { wake: 0 }; this.wave = 0; this.face = Math.PI;
    for (let i = 0; i < 9; i++) this.flock(null);
  }
  // a small flock lands somewhere on the grass (away from the bike, if given)
  Life.prototype.flock = function (bike) {
    if (LR.weather.night) return;   // the birds are asleep on a night ride (owner's request)
    const [vx0, vy0, vx1, vy1] = MAP.view;
    for (let k = 0; k < 200; k++) {
      const px = U.rand(vx0, vx1), py = U.rand(vy0, vy1);
      if (!grassSpot(px, py) || (bike && U.dist(m(px), m(py), bike.x, bike.y) < 20)) continue;
      const n = 2 + Math.floor(Math.random() * 3), col = U.pick(BIRD_COLS);
      for (let i = 0; i < n; i++) {
        const bx = px + U.rand(-14, 14), by = py + U.rand(-14, 14);
        if (grassSpot(bx, by)) this.birds.push({ x: m(bx), y: m(by), h: Math.random() * 7, peck: Math.random() * 2, pk: 0, hop: 0, fly: 0, vx: 0, vy: 0, col });
      }
      return;
    }
  };
  Life.prototype.update = function (dt, s) {
    this.t += dt;
    const moving = Math.abs(s.v) > 1.2;
    for (const b of this.birds) {
      if (b.fly > 0) { b.fly += dt; b.x += b.vx * dt; b.y += b.vy * dt; continue; }
      const d = U.dist(b.x, b.y, s.x, s.y);
      if ((moving && d < 6) || d < 2.5) {   // too close: take off, away from the bike
        const a = Math.atan2(b.y - s.y, b.x - s.x) + U.rand(-0.7, 0.7), v = U.rand(4.5, 7);
        b.fly = 0.001; b.h = a; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v;
        continue;
      }
      b.pk = Math.max(0, b.pk - dt); b.peck -= dt;
      if (b.peck < 0) {   // peck at the grass, or hop a little way
        b.peck = U.rand(0.5, 2.2);
        if (Math.random() < 0.45) { b.hop = 0.22; b.h += U.rand(-1.3, 1.3); } else b.pk = 0.35;
      }
      if (b.hop > 0) {
        b.hop -= dt;
        const nx = b.x + Math.cos(b.h) * 1.4 * dt, ny = b.y + Math.sin(b.h) * 1.4 * dt;
        if (grassSpot(nx / M, ny / M)) { b.x = nx; b.y = ny; } else b.h += Math.PI;
      }
    }
    this.birds = this.birds.filter((b) => b.fly < 2.6);
    if (this.birds.length < 22 && Math.random() < dt * 0.4) this.flock(s);   // new birds land elsewhere
    // the cat wakes up when a bike rides close, then dozes off again
    if (moving && U.dist(s.x, s.y, m(LIFE.cat[0]), m(LIFE.cat[1])) < 6) this.cat.wake = 4;
    this.cat.wake = Math.max(0, this.cat.wake - dt);
    const fa = Math.atan2(s.y - m(LIFE.coach[1]), s.x - m(LIFE.coach[0]));
    this.face += ((((fa - this.face) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * Math.min(1, dt * 3);   // turn to face the bike
    this.wave = U.dist(s.x, s.y, m(LIFE.coach[0]), m(LIFE.coach[1])) < 14 ? Math.min(1, this.wave + dt * 3) : Math.max(0, this.wave - dt * 2);
    this.updateMore(dt, s);
  };
  // screen space: X/Y map metres to screen px, sc = px per metre
  Life.prototype.draw = function (ctx, X, Y, sc, W, H) {
    const t = this.t, INK = ui.INK, on = (x, y, pad = 60) => x > -pad && x < W + pad && y > -pad && y < H + pad;
    this.drawMore(ctx, X, Y, sc, W, H);
    // birds (seen from above): pecking, hopping, and flapping away
    for (const b of this.birds) {
      const gx = X(b.x), gy = Y(b.y);
      if (!on(gx, gy)) continue;
      const r = Math.max(3, 0.19 * sc), up = b.fly > 0 ? Math.min(1, b.fly * 1.2) : 0, hop = b.hop > 0 ? Math.sin((b.hop / 0.22) * Math.PI) * 0.35 : 0;
      ctx.save();
      ctx.globalAlpha = b.fly > 1.7 ? Math.max(0, 1 - (b.fly - 1.7) / 0.9) : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(gx, gy, r * (1 - up * 0.4), r * 0.6 * (1 - up * 0.4), 0, 0, 7); ctx.fill();   // shadow stays on the ground
      ctx.translate(gx - up * r * 2, gy - up * r * 4 - hop * r); ctx.rotate(b.h); const k = 1 + up * 0.7; ctx.scale(k, k);
      if (b.fly > 0) {   // wings
        const f = Math.abs(Math.sin(t * 26 + b.x));
        ctx.fillStyle = b.col; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-r * 0.1, sd * r * (0.55 + f * 0.6), r * 0.75, r * (0.2 + f * 0.25), 0, 0, 7); ctx.fill(); ctx.stroke(); }
      }
      ctx.fillStyle = b.col; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(-r * 1.45, -r * 0.35); ctx.lineTo(-r * 1.45, r * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();   // tail
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, 7); ctx.fill(); ctx.stroke();   // body
      const hx = r * 0.85 + (b.pk > 0 ? Math.sin((b.pk / 0.35) * Math.PI) * r * 0.3 : 0);
      ctx.beginPath(); ctx.arc(hx, 0, r * 0.5, 0, 7); ctx.fill(); ctx.stroke();   // head
      ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.moveTo(hx + r * 0.45, -r * 0.16); ctx.lineTo(hx + r * 0.85, 0); ctx.lineTo(hx + r * 0.45, r * 0.16); ctx.closePath(); ctx.fill();   // beak
      ctx.fillStyle = INK; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + r * 0.15, sd * r * 0.24, Math.max(0.9, r * 0.1), 0, 7); ctx.fill(); }   // eyes
      ctx.restore();
    }
    // the cat, curled up asleep (or awake with a "!" when a bike rides by)
    const cx = X(m(LIFE.cat[0])), cy = Y(m(LIFE.cat[1]));
    if (on(cx, cy)) {
      const r = Math.max(6, 0.32 * sc), awake = this.cat.wake > 0, br = awake ? 1 : 1 + Math.sin(t * 2.2) * 0.04;
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(2, 3, r * 1.15, r * 0.95, 0, 0, 7); ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.fillStyle = '#f4a24a';
      ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0.2 * Math.PI, 0.95 * Math.PI); ctx.lineWidth = r * 0.34; ctx.strokeStyle = '#e08a2e'; ctx.stroke();   // tail curled round
      ctx.lineWidth = 1.6; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.ellipse(0, 0, r * br, r * 0.85 * br, 0, 0, 7); ctx.fill(); ctx.stroke();   // body, breathing
      ctx.strokeStyle = '#d97a22'; ctx.lineWidth = 1.5; for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.arc(0, 0, r * 0.62, a - 0.25 - Math.PI / 2, a + 0.25 - Math.PI / 2); ctx.stroke(); }   // stripes
      const hx = -r * 0.62, hy = r * 0.35, hr = r * 0.52;
      ctx.fillStyle = '#f4a24a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sd * hr * 0.75, hy - hr * 0.35); ctx.lineTo(hx + sd * hr * 0.55, hy - hr * (awake ? 1.35 : 1.15)); ctx.lineTo(hx + sd * hr * 0.1, hy - hr * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // ears
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.fill(); ctx.stroke();   // head
      ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 1.3;
      for (const sd of [-1, 1]) {
        if (awake) { ctx.beginPath(); ctx.arc(hx + sd * hr * 0.38, hy - hr * 0.05, Math.max(1.3, hr * 0.13), 0, 7); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(hx + sd * hr * 0.38, hy - hr * 0.1, hr * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }   // sleepy eyes
      }
      ctx.fillStyle = '#ff8fa3'; ctx.beginPath(); ctx.arc(hx, hy + hr * 0.25, Math.max(1.2, hr * 0.11), 0, 7); ctx.fill();   // nose
      ctx.restore();
      if (awake) ui.text(ctx, '!', cx - r * 0.6, cy - r * 1.6 - Math.min(1, (4 - this.cat.wake) * 4) * 4, 18, '#ffd84d');
      else for (let i = 0; i < 3; i++) {   // z z z drifting up
        const p = (t * 0.45 + i / 3) % 1;
        ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI);
        ui.text(ctx, 'z', cx + r * 0.4 + p * r * 1.2, cy - r * 0.8 - p * r * 2.4, 11 + p * 6, '#fff');
        ctx.restore();
      }
    }
    // the instructor by the START box, seen from above like everything else (owner's request): turns to face the bike and waves
    const ix = X(m(LIFE.coach[0])), iy = Y(m(LIFE.coach[1]));
    if (on(ix, iy)) {
      const u = Math.max(0.7, sc / 22), w = this.wave, k = sc * 1.45;   // drawn a little larger than life so it reads on a phone
      ctx.save(); ctx.translate(ix, iy);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(0.08 * k, 0.1 * k, 0.3 * k, 0.24 * k, 0, 0, 7); ctx.fill();   // shadow
      ctx.rotate(this.face); ctx.scale(k, k);   // local frame: +x = the way they face
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.025;
      ctx.fillStyle = '#2a3550'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0.15, sd * 0.08, 0.08, 0.05, 0, 0, 7); ctx.fill(); }   // shoes peeking out in front
      // arms: left hangs by the side, right swings out and waves when you're near
      const arm = (sd, ang) => {
        ctx.save(); ctx.translate(0, sd * 0.2); ctx.rotate(ang);
        ctx.lineWidth = 0.09; ctx.strokeStyle = '#2f6fe0'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, sd * 0.3); ctx.stroke();
        ctx.fillStyle = '#f2c79b'; ctx.lineWidth = 0.02; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(0, sd * 0.34, 0.06, 0, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      arm(-1, 0.15);
      arm(1, -w * (0.9 + Math.sin(t * 9) * 0.45));
      if (w > 0.3) {   // little motion marks by the waving hand
        ctx.save(); ctx.globalAlpha = w; ctx.lineWidth = 0.025; ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.arc(0.1, 0.5, 0.22, -0.2, 0.5); ctx.stroke(); ctx.beginPath(); ctx.arc(0.1, 0.5, 0.3, -0.1, 0.4); ctx.stroke();
        ctx.restore();
      }
      ctx.lineWidth = 0.025; ctx.strokeStyle = INK;
      ctx.fillStyle = '#2f6fe0'; ctx.beginPath(); ctx.ellipse(0, 0, 0.14, 0.26, 0, 0, 7); ctx.fill(); ctx.stroke();   // shoulders
      ctx.fillStyle = '#e8473f'; ctx.beginPath(); ctx.ellipse(0.15, 0, 0.09, 0.1, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); ctx.stroke();   // cap peak, pointing forward
      ctx.beginPath(); ctx.arc(0.01, 0, 0.14, 0, 7); ctx.fill(); ctx.stroke();   // red cap from above
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.01, 0, 0.03, 0, 7); ctx.fill();   // button on top
      ctx.restore();
      if (w > 0.6) {   // speech bubble
        ctx.save(); ctx.globalAlpha = (w - 0.6) / 0.4;
        let bx = ix + 14 * u; const by = iy - 36 * u;
        if (bx + 84 > W - 6) bx = ix - 16 * u - 80;   // no room on the right: put it on the left
        ui.rr(ctx, bx - 4, by - 13, 84, 24, 10); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
        ui.plain(ctx, 'Ride safe!', bx + 38, by - 1, 13, INK, 'center', 800);
        ctx.restore();
      }
    }
  };

  /* ---------- more life (owner's request): a slow L-plate car and a wobbly learner rider going round the roads, a tester
     with a clipboard beside each course, learners queueing by the START box, and leaves blowing across the road.
     The car and the rider stop for the player; riding into either is a gentle hard stop, like a barrier. ---------- */
  // their lap, in map px along lane centres: top road east, right road south, middle road west, left road north, the curve
  const LAP = (() => {
    const pts = [], q = (a, c, b, n = 10) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } };
    const cub = (a, c1, c2, b, n = 28) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1]]); } };
    pts.push([750, 171], [1400, 171]); q([1400, 171], [1444, 171], [1444, 215]);
    pts.push([1444, 393]); q([1444, 393], [1444, 422], [1412, 422]);
    pts.push([400, 424]); q([400, 424], [346, 424], [346, 392]);
    cub([346, 392], [346, 268], [455, 171], [750, 171]);
    const P = pts.map(([x, y]) => [x * M, y * M]), acc = [0];
    for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { P, acc, len: acc[acc.length - 1] };
  })();
  function lapAt(d) {   // metres along the lap -> { x, y, h }
    d = ((d % LAP.len) + LAP.len) % LAP.len;
    let lo = 0, hi = LAP.acc.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; LAP.acc[mid] <= d ? (lo = mid) : (hi = mid); }
    const a = LAP.P[lo], b = LAP.P[hi], t = (d - LAP.acc[lo]) / Math.max(1e-6, LAP.acc[hi] - LAP.acc[lo]);
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  // where the lap runs into the yellow box (metres along the lap) and which light controls it, so the learners stop for red
  const LAP_BOX = (() => {
    const out = [];
    for (let d = 0, was = inBoxAt(lapAt(-0.5).x, lapAt(-0.5).y); d < LAP.len; d += 0.5) {
      const p = lapAt(d), now = inBoxAt(p.x, p.y);
      if (now && !was) out.push({ d, axis: Math.abs(Math.cos(p.h)) > Math.abs(Math.sin(p.h)) ? 'ew' : 'ns' });
      was = now;
    }
    return out;
  })();
  const QUEUE = [[1042, 568], [1055, 568], [1068, 568], [1081, 568]];   // map px: learners waiting in a row on the grass strip above the training shed, facing the instructor
  const QUEUE_COLS = [['#ffd84d', '#e8473f'], ['#5ad1e6', '#2f6fe0'], ['#ff8fb1', '#6b4fd8'], ['#ffffff', '#3fbf5f']];   // helmet, jacket
  KEEP.push(...QUEUE);
  const CAR_COLS = ['#f4f1e8', '#ffd84d', '#ffb3c7', '#a9d8ff', '#c9f0c0', '#d9d2ff'], CAR_STRIPES = ['#19b3a6', '#e8473f', '#2f6fe0', '#ff9f1a'];
  const NPC_HELMETS = ['#ffd84d', '#ff8fb1', '#5ad1e6', '#b7f06a', '#ff9f3c', '#c9a6ff'];
  const TOWERS = [[330, 300], [600, 250], [960, 290], [1400, 250], [420, 600], [800, 600], [1020, 610], [1400, 560], [1250, 850]];   // map px: about where the floodlight towers go (each is moved to the nearest grass)
  const DOUBLE_X = [1320, 1390], DOUBLE_Y = [139.5, 142.5];   // map px: the double white line on from the end of the bold dashed line (x 1320, y 141), Bumpy Road's way out
  const PARK_PX = [929, 672];   // map px: the first of the parked motorcycles (the row runs east, 0.8 m apart)
  const START_TESTER = [790, 670];   // map px: the solid car park block south-west of START
  const LEAF_COLS = ['#7ab648', '#a8c64a', '#e0b23a', '#d9822b', '#9c6b3a'];

  Life.prototype.more = function () {   // set up once the map is ready
    if (this.npcs) return;
    // a different mix every visit (owner's request): 2 to 7 learners (the busier mixes come up less often), at least one car and one rider, each with its own
    // colours, bike, speed and wobble, starting at random places round the lap
    const count = 2 + Math.floor(Math.pow(Math.random(), 1.4) * 6), kinds = ['car', 'rider'], at0 = Math.random();
    while (kinds.length < count) kinds.push(Math.random() < 0.5 ? 'car' : 'rider');
    kinds.sort(() => Math.random() - 0.5);
    this.npcs = kinds.map((kind, i) => {
      const d = LAP.len * (at0 + (i + U.rand(-0.25, 0.25)) / count);
      return kind === 'car'
        ? { kind, d, v: 0, base: U.rand(2.8, 4.2), half: 2.0, r: 1.25, body: U.pick(CAR_COLS), stripe: U.pick(CAR_STRIPES) }
        : { kind, d, v: 0, base: U.rand(3.6, 5.0), half: 1.0, r: 0.95, helmet: U.pick(NPC_HELMETS), model: U.pick(Object.keys(LR.bike.MODELS)),
          wob: U.rand(0.12, 0.42), wf: U.rand(1.4, 2.5), ph: U.rand(0, 7) };
    });
    for (const n of this.npcs) Object.assign(n, lapAt(n.d));
    this.testers = []; KEEP.length = 2 + QUEUE.length;   // drop the testers of an earlier class
    // Where the owner has placed the testers in the editor (MAP.testers, map px), they stand exactly there, each watching the
    // nearest course marker or START; one beside a course this class doesn't have stays away. Otherwise they are placed below.
    const placed = (MAP.testers || {})[LR.level];
    if (placed) for (const [px, py] of placed) {
      let best = { x: START.x, y: START.y }, bd = U.dist(m(px), m(py), START.x, START.y), mine = true;
      // nearest course, by its marker or its exit (the E-brake tester stands by the stop zone, far from the marker)
      for (const id in STATIONS) for (const st of [STATIONS[id], EXITS[id]]) { const d = st ? U.dist(m(px), m(py), st.x, st.y) : 1e9; if (d < bd) { bd = d; best = st; mine = LR.order.includes(id); } }
      if (!mine) continue;
      this.testers.push({ x: m(px), y: m(py), sx: best.x, sy: best.y, face: Math.atan2(best.y - m(py), best.x - m(px)), note: 0 }); KEEP.push([px, py]);
    }
    for (const id of placed ? [] : LR.order) {   // a tester stands on the nearest bit of grass beside each of this class's courses
      const st = STATIONS[id]; if (!st) continue;
      let spot = null;
      for (let r = 26; r <= 90 && !spot; r += 6) for (let a = 0; a < 20 && !spot; a++) {
        const px = st.x / M + Math.cos((a / 20) * 2 * Math.PI) * r, py = st.y / M + Math.sin((a / 20) * 2 * Math.PI) * r;
        if (grassSpot(px, py) && wallDepth(m(px), m(py)) <= 0) spot = [px, py];
      }
      if (spot) { this.testers.push({ x: m(spot[0]), y: m(spot[1]), sx: st.x, sy: st.y, face: Math.atan2(st.y - m(spot[1]), st.x - m(spot[0])), note: 0 }); KEEP.push(spot); }
    }
    // plus one the owner placed: on the big grass block at 8 o'clock from START (south-west, across the road), watching the START box
    if (!placed) { const [px, py] = START_TESTER; this.testers.push({ x: m(px), y: m(py), sx: START.x, sy: START.y, face: Math.atan2(START.y - m(py), START.x - m(px)), note: 0 }); KEEP.push(START_TESTER); }
    this.queue = QUEUE.map(([px, py], i) => ({ x: m(px), y: m(py), face: Math.PI, col: QUEUE_COLS[i % QUEUE_COLS.length], ph: i * 1.7 }));
    this.leaves = []; this.wind = 0.35;
    // floodlight towers (owner's request: the real circuit is lit by stadium lights): tall masts on the grass round the
    // circuit, there by day too; at night each throws a wide pool of light (drawNight)
    this.towers = [];
    for (const [cx, cy] of TOWERS) {
      search: for (let r = 0; r <= 70; r += 7) for (let a = 0; a < (r ? 12 : 1); a++) {
        const px = cx + Math.cos((a / 12) * 2 * Math.PI) * r, py = cy + Math.sin((a / 12) * 2 * Math.PI) * r;
        if (grassSpot(px, py) && wallDepth(m(px), m(py)) <= 0) { this.towers.push([m(px), m(py)]); KEEP.push([px, py]); break search; }
      }
    }
    // night ride: street lamps on the grass beside the main roads, about every 16 m
    this.lamps = [];
    if (LR.weather.night) for (let d = 4; d < LAP.len; d += 16) {
      const p = lapAt(d);
      search: for (const side of d % 32 < 16 ? [1, -1] : [-1, 1]) for (let off = 2.5; off <= 9; off += 0.5) {
        const x = p.x - Math.sin(p.h) * off * side, y = p.y + Math.cos(p.h) * off * side;
        if (grassSpot(x / M, y / M) && wallDepth(x, y) <= 0) { this.lamps.push([x, y]); break search; }
      }
    }
    // rainy day: puddles here and there along the main roads (looks and a splash; the longer braking is everywhere)
    this.puddles = [];
    if (LR.weather.rain) for (let i = 0; i < 60 && this.puddles.length < 14; i++) {
      const p = lapAt(Math.random() * LAP.len), off = U.rand(-1.6, 1.6), x = p.x - Math.sin(p.h) * off, y = p.y + Math.cos(p.h) * off;
      if (onRoad(x, y) && onRoad(x + 1.2, y) && onRoad(x - 1.2, y) && onRoad(x, y + 0.9) && onRoad(x, y - 0.9) && !this.puddles.some((q) => U.dist(q.x, q.y, x, y) < 6))
        this.puddles.push({ x, y, rx: U.rand(0.8, 1.4), ry: U.rand(0.45, 0.8), rot: U.rand(0, 3), ph: U.rand(0, 7), hit: -9 });
    }
    // ten motorcycles parked on the START pad at 5 o'clock from the START box (owner's request): a row along the pad's bottom edge,
    // noses to the grass strip, a mix of the three bikes. Riding into one is a crash, like a learner's bike (owner's request; `blocks`).
    const models = Object.keys(LR.bike.MODELS);
    this.parked = [];
    for (let i = 0; i < 10; i++) this.parked.push({ x: m(PARK_PX[0] + i * 8), y: m(PARK_PX[1]), h: Math.PI / 2 + U.rand(-0.1, 0.1), model: models[(i * 7 + 3) % models.length] });
    this.birds = this.birds.filter((b) => !KEEP.some(([kx, ky]) => U.dist(b.x / M, b.y / M, kx, ky) < 15));
  };
  const turnTo = (cur, want, k) => cur + ((((want - cur) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * k;

  Life.prototype.updateMore = function (dt, s) {
    this.more();
    this.people = s.mode === 'test';   // testers and the queue only turn up for the TP Test, not in Self Practice (owner's request)
    const t = this.t;
    // traffic: keep a gap to whoever is ahead on the lap, and stop for the player's bike
    for (const n of this.npcs) {
      let want = n.base;
      for (const o of this.npcs) {
        if (o === n) continue;
        const gap = (((o.d - n.d) % LAP.len) + LAP.len) % LAP.len - o.half - n.half;
        if (gap < 9) want = Math.min(want, gap < 4 ? 0 : o.v * 0.9);
      }
      // the traffic light: stop at the stop line (just short of the yellow box) on red, and on amber if there is room to stop;
      // a learner already at the line goes on through (owner's request: they used to dash past red lights)
      for (const b of LAP_BOX) {
        const ahead = (((b.d - n.d - n.half) % LAP.len) + LAP.len) % LAP.len - 0.6;   // nose to the stop line
        if (ahead < 0 || ahead > 14) { if (ahead > 14) n.held = false; continue; }
        const col = lightAt(s.lightT, b.axis);
        if (col === 'g') n.held = false;
        else if (col === 'r' || ahead > 2.5) n.held = true;   // once it has decided to stop it waits for green (no creeping up and going on amber)
        if (n.held) want = Math.min(want, Math.max(0, ahead) * 0.9);
      }
      const dx = s.x - n.x, dy = s.y - n.y, fx = dx * Math.cos(n.h) + dy * Math.sin(n.h), fy = -dx * Math.sin(n.h) + dy * Math.cos(n.h);
      if (fx > -n.half && fx < n.half + 7 && Math.abs(fy) < 2.4) want = 0;                 // the player is just ahead
      else if (Math.hypot(dx, dy) < n.half + 2.5) want = 0;                                 // or right beside
      n.v = U.approach(n.v, want, (want < n.v ? 6 : 1.5) * dt);
      n.d += n.v * dt;
      const p = lapAt(n.d);
      if (n.kind === 'rider') {   // the learner wobbles along
        const w = Math.sin(t * n.wf + n.ph) * n.wob * Math.min(1, n.v / 2);
        n.lean = Math.cos(t * n.wf + n.ph) * (n.wob / 0.6) * Math.min(1, n.v / 2);
        p.x += -Math.sin(p.h) * w; p.y += Math.cos(p.h) * w; p.h += n.lean * 0.16;
      }
      n.x = p.x; n.y = p.y; n.h = p.h;
    }
    // testers turn to watch the bike when it is near, and scribble a note
    for (const p of this.testers) {
      const near = U.dist(p.x, p.y, s.x, s.y) < 16;
      p.face = turnTo(p.face, near ? Math.atan2(s.y - p.y, s.x - p.x) : Math.atan2(p.sy - p.y, p.sx - p.x), Math.min(1, dt * 3));
      p.note = near ? Math.min(1, p.note + dt * 2) : Math.max(0, p.note - dt * 2);
    }
    for (const p of this.queue) {
      const near = U.dist(p.x, p.y, s.x, s.y) < 12;
      p.face = turnTo(p.face, near ? Math.atan2(s.y - p.y, s.x - p.x) : Math.PI + Math.sin(t * 0.5 + p.ph) * 0.35, Math.min(1, dt * 2.5));
    }
    for (const p of this.puddles) if (Math.abs(s.v) > 1.5 && t - p.hit > 0.8 && U.dist(p.x, p.y, s.x, s.y) < p.rx) { p.hit = t; LR.audio.splash(); }
    // leaves: the wind comes in gusts from the north-west; leaves skitter across in the gusts and settle between them
    const gust = Math.max(0, Math.sin(t * 0.37) * 0.7 + Math.sin(t * 0.83 + 1.3) * 0.5);
    this.wind = gust;
    const wa = 0.5 + Math.sin(t * 0.11) * 0.35, wx = Math.cos(wa), wy = Math.sin(wa);
    if (this.leaves.length < 16 && Math.random() < dt * (0.6 + gust * 5)) {
      const side = U.rand(-22, 22), back = U.rand(14, 24);
      this.leaves.push({ x: s.x - wx * back - wy * side, y: s.y - wy * back + wx * side, k: U.rand(0.6, 1.25), rot: U.rand(0, 7), spin: U.rand(-7, 7), ph: U.rand(0, 7),
        col: U.pick(LEAF_COLS), size: U.rand(0.2, 0.34), age: 0 });
    }
    for (const l of this.leaves) {
      const v = (0.25 + gust * 4.6) * l.k, sw = Math.sin(t * 2.3 + l.ph) * 0.5 * gust;
      l.x += (wx * v - wy * sw) * dt; l.y += (wy * v + wx * sw) * dt;
      l.rot += l.spin * dt * Math.min(1, v / 2); l.age += dt;
    }
    this.leaves = this.leaves.filter((l) => l.age < 40 && U.dist(l.x, l.y, s.x, s.y) < 36);
  };
  // riding into the car or the other rider? (moving away from them is always allowed)
  Life.prototype.blocks = function (x, y, x0, y0) {
    for (const n of this.npcs || []) {
      for (const off of n.kind === 'car' ? [-0.9, 0.9] : [0]) {
        const cx = n.x + Math.cos(n.h) * off, cy = n.y + Math.sin(n.h) * off, d1 = Math.hypot(x - cx, y - cy);
        if (d1 < n.r + 0.5 && d1 <= Math.hypot(x0 - cx, y0 - cy)) return n.kind;
      }
    }
    // the parked motorcycles count the same as a learner's bike (owner's request): two circles along each bike, front and rear
    for (const p of this.parked || []) {
      for (const off of [-0.55, 0.55]) {
        const cx = p.x + Math.cos(p.h) * off, cy = p.y + Math.sin(p.h) * off, d1 = Math.hypot(x - cx, y - cy);
        if (d1 < 0.4 + 0.5 && d1 <= Math.hypot(x0 - cx, y0 - cy)) return 'parked';
      }
    }
    return null;
  };

  // a person seen from above, in a frame where +x is the way they face (1 unit = sc * 1.45 px, like the instructor)
  function person(ctx, sx, sy, sc, face, o) {
    const k = sc * 1.45, INK = ui.INK;
    ctx.save(); ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(0.08 * k, 0.1 * k, 0.3 * k, 0.24 * k, 0, 0, 7); ctx.fill();
    ctx.rotate(face); ctx.scale(k, k);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.025;
    ctx.fillStyle = '#2a3550'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0.15, sd * 0.08, 0.08, 0.05, 0, 0, 7); ctx.fill(); }   // shoes
    if (o.clip != null) {   // both arms forward, holding a clipboard; the right hand scribbles when the bike is near
      for (const sd of [-1, 1]) { ctx.lineWidth = 0.085; ctx.strokeStyle = o.top; ctx.beginPath(); ctx.moveTo(0.02, sd * 0.22); ctx.lineTo(0.2, sd * 0.13); ctx.stroke(); }
      ctx.lineWidth = 0.02; ctx.strokeStyle = INK; ctx.fillStyle = '#b98a54'; ui.rr(ctx, 0.17, -0.14, 0.24, 0.28, 0.03); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(0.2, -0.11, 0.18, 0.22);
      ctx.strokeStyle = '#9aa3b5'; ctx.lineWidth = 0.014; for (const lx of [0.24, 0.29, 0.34]) { ctx.beginPath(); ctx.moveTo(lx, -0.08); ctx.lineTo(lx, 0.08); ctx.stroke(); }
      const hy = 0.1 + (o.clip > 0 ? Math.sin(o.t * 16) * 0.03 * o.clip : 0);
      ctx.fillStyle = '#f2c79b'; ctx.strokeStyle = INK; ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.arc(0.22, -0.13, 0.05, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0.27, hy, 0.05, 0, 7); ctx.fill(); ctx.stroke();
    } else {
      for (const sd of [-1, 1]) { ctx.lineWidth = 0.085; ctx.strokeStyle = o.top; ctx.beginPath(); ctx.moveTo(0, sd * 0.21); ctx.lineTo(0.04, sd * 0.3); ctx.stroke(); }   // arms by the sides
    }
    ctx.lineWidth = 0.025; ctx.strokeStyle = INK;
    ctx.fillStyle = o.top; ctx.beginPath(); ctx.ellipse(0, 0, 0.14, 0.26, 0, 0, 7); ctx.fill(); ctx.stroke();   // shoulders
    if (o.vest) { ctx.fillStyle = o.vest; ctx.beginPath(); ctx.ellipse(-0.01, 0, 0.1, 0.17, 0, 0, 7); ctx.fill(); }
    if (o.helmet) {   // crash helmet with a dark visor at the front
      ctx.fillStyle = o.helmet; ctx.beginPath(); ctx.arc(0.02, 0, 0.15, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2c2f36'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0.02, 0, 0.115, -0.75, 0.75); ctx.stroke();
    } else {      // cap with its peak forward
      ctx.fillStyle = o.cap; ctx.beginPath(); ctx.ellipse(0.15, 0, 0.09, 0.1, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0.01, 0, 0.14, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.01, 0, 0.03, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  LR.person = person;   // the courses draw their tester with it (LR.tester in js/ui.js)
  // L plate: white square, red L (frame: +x forward, metres)
  function lPlate(ctx, x, y, sz) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = ui.INK; ctx.lineWidth = sz * 0.08; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz); ctx.strokeRect(x - sz / 2, y - sz / 2, sz, sz);
    ctx.fillStyle = '#e8222f'; ctx.fillRect(x - sz * 0.28, y - sz * 0.26, sz * 0.5, sz * 0.16); ctx.fillRect(x - sz * 0.28, y - sz * 0.26, sz * 0.16, sz * 0.5);   // reads upright from behind the car
  }

  Life.prototype.drawMore = function (ctx, X, Y, sc, W, H) {
    if (!this.npcs) return;
    const t = this.t, INK = ui.INK, on = (x, y, pad = 80) => x > -pad && x < W + pad && y > -pad && y < H + pad;
    // floodlight towers: a lattice mast seen from above with a bar of four lamps, lit at night
    for (const [lx, ly] of this.towers || []) {
      const px = X(lx), py = Y(ly); if (!on(px, py, 40)) continue;
      const b = Math.max(5, 0.42 * sc), lit = LR.weather.night;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(px + b * 1.5, py + b * 0.9, b * 2.4, b * 0.55, 0.5, 0, 7); ctx.fill();   // the mast's long shadow
      ctx.fillStyle = '#8b93a3'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.fillRect(px - b, py - b, b * 2, b * 2); ctx.strokeRect(px - b, py - b, b * 2, b * 2);
      ctx.beginPath(); ctx.moveTo(px - b, py - b); ctx.lineTo(px + b, py + b); ctx.moveTo(px + b, py - b); ctx.lineTo(px - b, py + b); ctx.stroke();
      ctx.fillStyle = '#4a5162'; ui.rr(ctx, px - b * 2.1, py - b * 0.42, b * 4.2, b * 0.84, b * 0.3); ctx.fill(); ctx.stroke();
      for (let k = -1.5; k <= 1.5; k++) { ctx.beginPath(); ctx.arc(px + k * b * 0.95, py, b * 0.3, 0, 7); ctx.fillStyle = lit ? '#fffbe0' : '#dfe5ee'; ctx.fill(); }
    }
    // street lamps (night): a post seen from above with its lit head
    for (const [lx, ly] of this.lamps) {
      const px = X(lx), py = Y(ly); if (!on(px, py, 20)) continue;
      const r = Math.max(3, 0.22 * sc);
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fillStyle = '#3b4252'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, r * 0.55, 0, 7); ctx.fillStyle = '#fff3b0'; ctx.fill();
    }
    // puddles: a darker wet patch with a pale rim, rain rings, and a burst of ripples when the bike splashes through
    for (const p of this.puddles) {
      const px = X(p.x), py = Y(p.y); if (!on(px, py, 40)) continue;
      ctx.save(); ctx.translate(px, py); ctx.rotate(p.rot); ctx.scale(sc, sc);
      ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, 7); ctx.fillStyle = 'rgba(70,100,140,0.42)'; ctx.fill();
      ctx.lineWidth = 0.04; ctx.strokeStyle = 'rgba(220,235,255,0.5)'; ctx.stroke();
      const ring = (ph, a) => { ctx.beginPath(); ctx.ellipse(Math.cos(p.ph * 3 + Math.floor(ph)) * p.rx * 0.4, 0, p.rx * 0.5 * (ph % 1), p.ry * 0.5 * (ph % 1), 0, 0, 7); ctx.strokeStyle = `rgba(235,245,255,${(a * (1 - (ph % 1))).toFixed(3)})`; ctx.stroke(); };
      ring(t * 1.3 + p.ph, 0.6);
      const since = t - p.hit; if (since < 0.8) { ctx.lineWidth = 0.07; ctx.beginPath(); ctx.ellipse(0, 0, p.rx * (0.4 + since * 1.4), p.ry * (0.4 + since * 1.4), 0, 0, 7); ctx.strokeStyle = `rgba(255,255,255,${(0.9 * (1 - since / 0.8)).toFixed(3)})`; ctx.stroke(); }
      ctx.restore();
    }
    // leaves (under everything that moves)
    for (const l of this.leaves) {
      const lx = X(l.x), ly = Y(l.y); if (!on(lx, ly, 20)) continue;
      const r = Math.max(3.2, l.size * sc), flip = 0.35 + 0.65 * Math.abs(Math.cos(l.rot * 0.7 + l.ph));
      ctx.save(); ctx.globalAlpha = Math.min(1, l.age * 2, (40 - l.age) * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(lx + 1.5, ly + 2, r * 0.8, r * 0.4, l.rot, 0, 7); ctx.fill();
      ctx.translate(lx, ly); ctx.rotate(l.rot); ctx.scale(1, flip);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.75, r, 0); ctx.quadraticCurveTo(0, r * 0.75, -r, 0); ctx.closePath();
      ctx.fillStyle = l.col; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(58,42,26,0.55)'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 1.25, 0); ctx.stroke();   // midrib and stalk
      ctx.restore();
    }
    // testers and the queue of learners
    if (this.people) for (const p of this.testers) { const px = X(p.x), py = Y(p.y); if (on(px, py)) person(ctx, px, py, sc, p.face, { top: '#f4f1e8', cap: '#27364f', clip: p.note, t }); }
    if (this.people) for (const p of this.queue) { const px = X(p.x), py = Y(p.y); if (on(px, py)) person(ctx, px, py, sc, p.face, { top: p.col[1], vest: '#ffe03a', helmet: p.col[0] }); }
    // parked motorcycles: no rider, a little lean on the side stand
    for (const p of this.parked || []) { const px = X(p.x), py = Y(p.y); if (on(px, py)) LR.bike.withModel(p.model, () => LR.bike.top(ctx, px, py, p.h, sc, { lean: -0.12, steer: -0.35, rider: false })); }
    // traffic
    for (const n of this.npcs) {
      const nx = X(n.x), ny = Y(n.y); if (!on(nx, ny, 120)) continue;
      if (n.kind === 'rider') {
        LR.bike.withModel(n.model, () => LR.bike.top(ctx, nx, ny, n.h, sc, { lean: n.lean || 0, steer: (n.lean || 0) * 0.3, helmet: n.helmet }));
        if (!LR.bike.MODELS[n.model].lplate) { ctx.save(); ctx.translate(nx, ny); ctx.rotate(n.h); ctx.scale(sc, sc); lPlate(ctx, -1.02, 0, 0.26); ctx.restore(); }   // every learner shows an L plate
        continue;
      }
      ctx.save(); ctx.translate(nx, ny); ctx.rotate(n.h); ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ui.rr(ctx, -2.0, -0.78, 4.15, 1.8, 0.4); ctx.fill();
      ctx.fillStyle = '#1b1d22'; for (const [wx, wy] of [[-1.25, -0.9], [-1.25, 0.72], [1.15, -0.9], [1.15, 0.72]]) ctx.fillRect(wx - 0.3, wy, 0.6, 0.18);   // tyres
      ctx.lineWidth = 0.06; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      ui.rr(ctx, -2.0, -0.85, 4.0, 1.7, 0.42); ctx.fillStyle = n.body; ctx.fill(); ctx.stroke();   // body
      ctx.fillStyle = n.stripe; ctx.fillRect(-1.9, -0.85, 3.7, 0.16); ctx.fillRect(-1.9, 0.69, 3.7, 0.16);   // driving-school stripes
      ui.rr(ctx, -2.0, -0.85, 4.0, 1.7, 0.42); ctx.stroke();
      ctx.fillStyle = '#33485e'; ui.rr(ctx, 0.3, -0.68, 0.62, 1.36, 0.14); ctx.fill();   // windscreen
      ui.rr(ctx, -1.5, -0.64, 0.42, 1.28, 0.12); ctx.fill();                               // rear window
      ctx.fillStyle = '#ffffff'; ui.rr(ctx, -1.0, -0.62, 1.22, 1.24, 0.16); ctx.fill(); ctx.lineWidth = 0.04; ctx.stroke();   // roof
      ctx.fillStyle = '#ffe680'; ctx.fillRect(1.86, -0.72, 0.12, 0.3); ctx.fillRect(1.86, 0.42, 0.12, 0.3);   // headlights
      ctx.fillStyle = n.v < 0.3 ? '#ff2d3d' : '#b3202b'; ctx.fillRect(-1.98, -0.72, 0.1, 0.3); ctx.fillRect(-1.98, 0.42, 0.1, 0.3);   // tail lights, bright when stopped
      ctx.fillStyle = INK; ctx.fillRect(0.55, -1.0, 0.16, 0.14); ctx.fillRect(0.55, 0.86, 0.16, 0.14);   // mirrors
      lPlate(ctx, -0.4, 0, 0.62);   // L plate on the roof
      ctx.restore();
    }
  };

  /* ---------- state that survives trips into the courses ---------- */
  const C = (LR.circuit = {
    state: null,
    fresh(mode) {
      init();
      C.state = { mode, x: START.x, y: START.y, h: START.h, v: 0, c: 0, lightT: Math.random() * CYC_T, dem: 0, grass: 0,
        done: {}, fail: null, finished: false, time: 0, left: false, safe: [] };
      return C.state;
    },
    // Where this class's tester stands beside a course on the map, relative to the course's marker and the way the rider
    // goes through it: { along: metres ahead of the marker (negative = behind), side: metres to the rider's left (negative =
    // right) }. The courses use it to put their own tester in the matching place (owner's request). null = no placed tester.
    testerRel(id) {
      init();
      const list = (MAP.testers || {})[LR.level], st = STATIONS[id], hd = COURSE_HEAD[id];
      if (!list || !st || hd == null) return null;
      // pair testers with courses, closest pair first (by the course's marker or exit, within 12 m), one tester per course:
      // the Crank's exit and the Figure 8's entrance share a road, so "nearest" alone would hand one tester to both
      const pairs = [];
      for (const cid in STATIONS) list.forEach((t, k) => {
        const a = STATIONS[cid], e = EXITS[cid], d = Math.min(U.dist(m(t[0]), m(t[1]), a.x, a.y), e ? U.dist(m(t[0]), m(t[1]), e.x, e.y) : 1e9);
        if (d < 12) pairs.push([d, cid, k]);
      });
      const got = {}, used = new Set();
      for (const [, cid, k] of pairs.sort((a, b) => a[0] - b[0])) if (!(cid in got) && !used.has(k)) { got[cid] = k; used.add(k); }
      if (!(id in got)) return null;
      const best = [m(list[got[id]][0]), m(list[got[id]][1])];
      const h = (hd * Math.PI) / 180, dx = best[0] - st.x, dy = best[1] - st.y;
      return { along: dx * Math.cos(h) + dy * Math.sin(h), side: dx * Math.sin(h) - dy * Math.cos(h) };
    },
    // a course was finished: carry on riding from its exit
    exit(id) {
      const s = C.state; init();
      // Class 2's TP Test begins with Bike Handling right at START (owner's request), so afterwards the rider is still at START
      // and the rest of the test follows Class 2A's route exactly, starting with its START -> Slope leg
      const atStart = s && s.mode === 'test' && id === 'handling';
      const e = atStart ? START : EXITS[id] || STATIONS[id]; if (!s || !e) return;
      s.x = e.x; s.y = e.y; if (e.h != null) s.h = e.h; s.v = 0; s.c = 0;
      s.from = atStart ? null : id;   // the route guide's next leg starts here
    },
    // the course the test wants next ('end' = back to START), or null in free ride
    next() {
      const s = C.state;
      if (!s || s.mode !== 'test') return null;
      return LR.order.find((i) => !s.done[i]) || 'end';
    },
  });

  function CircuitScene(onCourse, onEnd) {
    init();
    this.s = C.state; this.onCourse = onCourse; this.onEnd = onEnd;
    Object.assign(this, { brakeOn: false, pushOn: false, ptrT: null, msg: '', msgT: 0, inBox: false, arrive: 0, endT: -1, play: null, safeT: 0,
      overview: !!C.preview && this.s.mode === 'free' });
    this.s.safe = [{ x: this.s.x, y: this.s.y, h: this.s.h }];
    // first visit to Self Practice: a short guided ride through the controls (owner's request). Not on the ?mapview preview.
    if (this.s.tut === undefined) this.s.tut = this.s.mode === 'free' && !C.preview && !LR.store.get('circuitTut', false) ? { step: 0, t: 0, acc: 0 } : null;
    this.hold = this.markerAt();   // back from a course on its marker: no auto start until you ride off it
    this.life = new Life();
    if (C.routeEdit) this.editStart();   // after Life: the editor starts from the testers it placed
    this.resize();
    LR.input.tiltMode = true; LR.input.calibrate();
    LR.input.dragIgnore = (p) => this.onControl(p.sx, p.sy);
    LR.audio.engineStart();
  }
  C.Scene = CircuitScene;
  // Build the map's heavy one-off pictures (drivable mask, road wear, bushes) in idle moments on the title screen,
  // one step per idle slot, so the first trip onto the circuit doesn't stall (owner's request). Kept in memory after.
  C.preload = function () {
    const flush = (c) => c && c.getContext('2d').getImageData(0, 0, 1, 1);   // makes the browser actually paint it now
    const steps = [init, wearParts, () => { wearTextures(); flush(WEAR_TEX); flush(CHIP_TEX); }, bushList, headSpots];
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    const next = () => { const f = steps.shift(); if (!f) return; try { f(); } catch (e) { return; } idle(next, { timeout: 2000 }); };
    idle(next, { timeout: 2000 });
  };

  CircuitScene.prototype.resize = function () {
    const W = LR.W, H = LR.H;
    this.sc = Math.max(13, Math.min(22, W / 22)) * 1.05;     // screen px per metre (owner asked for 5% closer)
    const r = Math.min(52, W * 0.13);
    this.bb = { x: 18 + r, y: H - 24 - r, r };                // BRAKE (left thumb)
    this.track = { x: W - 44, y0: H - 40, y1: Math.max(LR.safeTop + 250, H - 40 - 230) };   // THROTTLE (right thumb)
    const [vx0, vy0, vx1, vy1] = MAP.view;
    this.mini = { w: Math.min(140, W * 0.36), x: 0, y: LR.safeTop + 62 };
    this.mini.h = (this.mini.w * (vy1 - vy0)) / (vx1 - vx0); this.mini.x = W - this.mini.w - 10;
    this.pb = { x: this.bb.x, y: this.bb.y - r - 34, w: 92, h: 36 };   // PUSH (walk the bike back), above BRAKE
    this.pb.x -= this.pb.w / 2;
    this.mapBtn = { x: this.mini.x, y: this.mini.y + this.mini.h + 10, w: this.mini.w, h: 34 };   // 🗺 whole map (free ride)
    // overview: fit the whole map on screen
    const ow = W - 16, oh = H - LR.safeTop - 130;
    this.ov = { k: Math.min(ow / (vx1 - vx0), oh / (vy1 - vy0)) };
    this.ov.x = (W - (vx1 - vx0) * this.ov.k) / 2 - vx0 * this.ov.k;
    this.ov.y = LR.safeTop + 70 + (oh - (vy1 - vy0) * this.ov.k) / 2 - vy0 * this.ov.k;
  };
  const inRect = (b, x, y, pad = 0) => b && x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
  CircuitScene.prototype.onControl = function (x, y) {
    const t = this.track, bb = this.bb;
    return this.overview || U.dist(x, y, bb.x, bb.y) < bb.r * 1.4 || (x > t.x - 50 && y > t.y1 - 40 && y < t.y0 + 30) || (this.play && this.inPlayBtn(x, y))
      || inRect(this.pb, x, y, 8) || (this.s.mode === 'free' && inRect(this.mapBtn, x, y, 6)) || (this.s.tut && inRect(this.tutSkip(), x, y, 8));
  };
  /* ---------- route guide (TP Test only; owner's request): the test's arrow to the next course, and a dotted line along the road for every leg the
     owner has drawn in the route editor (MAP.routes). Nothing is guessed: no drawn leg, no line. ---------- */
  const legKey = (from, to) => `${from || 'start'}>${to}`;
  // the legs of a class's test, in order: START -> first course, each course's exit -> the next, the last exit -> START
  function legsFor(order) {
    order = order.filter((id) => id !== 'handling');   // Class 2's test does Bike Handling at START, so it has no legs of its own
    const pt = (o) => [o.x / M, o.y / M], out = [];
    order.forEach((id, i) => { const prev = order[i - 1]; out.push({ key: legKey(prev, id), label: `${prev ? LR.games[prev].title : 'START'} → ${LR.games[id].title}`, a: pt(prev ? EXITS[prev] || STATIONS[prev] : START), b: pt(STATIONS[id]) }); });
    const last = order[order.length - 1];
    out.push({ key: legKey(last, 'end'), label: `${LR.games[last].title} → START`, a: pt(EXITS[last] || STATIONS[last]), b: pt(START) });
    return out;
  }
  // the owner's tapped corners, each rounded off within 3 m so the line flows but still follows the road. Cached per route.
  const SMOOTH = new Map();
  function smoothRoute(R) {
    if (!SMOOTH.has(R)) {
      const P = [R[0]], RAD = 30;   // map px
      for (let i = 1; i < R.length - 1; i++) {
        const v = R[i], a = R[i - 1], b = R[i + 1], la = Math.hypot(a[0] - v[0], a[1] - v[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
        const da = Math.min(RAD, la / 2) / (la || 1), db = Math.min(RAD, lb / 2) / (lb || 1);
        const p0 = [v[0] + (a[0] - v[0]) * da, v[1] + (a[1] - v[1]) * da], p1 = [v[0] + (b[0] - v[0]) * db, v[1] + (b[1] - v[1]) * db];
        for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; P.push([u * u * p0[0] + 2 * u * t * v[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * v[1] + t * t * p1[1]]); }
      }
      P.push(R[R.length - 1]);
      SMOOTH.set(R, P);
    }
    return SMOOTH.get(R);
  }
  // where the guide points: the first course not done yet, or back to START when all are
  CircuitScene.prototype.guideTarget = function () {
    const s = this.s; if (s.mode !== 'test' || s.finished) return null;   // TP Test only: Self Practice has no guide (owner's request)
    const id = LR.order.find((i) => !s.done[i]);
    const to = id || 'end', p = id ? STATIONS[id] : START, route = (MAP.routes || {})[legKey(s.from, to)];
    return { to, x: p.x, y: p.y, route: route && smoothRoute(route), label: id ? LR.games[id].title : 'START' };
  };
  CircuitScene.prototype.drawGuideLine = function (ctx, X, Y, g) {
    if (!g || !g.route || g.route.length < 2) return;
    const s = this.s, R = g.route;
    // start drawing from the point of the route nearest the bike, so the part already ridden disappears
    let bi = 0, bt = 0, bd = 1e9;
    for (let i = 0; i < R.length - 1; i++) {
      const ax = m(R[i][0]), ay = m(R[i][1]), bx = m(R[i + 1][0]), by = m(R[i + 1][1]), L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = U.clamp(((s.x - ax) * (bx - ax) + (s.y - ay) * (by - ay)) / L2, 0, 1), d = Math.hypot(s.x - ax - (bx - ax) * t, s.y - ay - (by - ay) * t);
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    // distance left along the route in metres, for the "Next: ..." pill: to the route, then along it to the course
    let left = Math.hypot(R[bi + 1][0] - R[bi][0], R[bi + 1][1] - R[bi][1]) * (1 - bt);
    for (let i = bi + 1; i < R.length - 1; i++) left += Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]);
    this.guideDist = bd + m(left);
    // faint dots with blurred edges along the road to the course (owner: dotted, soft, not an explicit line)
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(X(m(R[bi][0] + (R[bi + 1][0] - R[bi][0]) * bt)), Y(m(R[bi][1] + (R[bi + 1][1] - R[bi][1]) * bt)));
    for (let i = bi + 1; i < R.length; i++) ctx.lineTo(X(m(R[i][0])), Y(m(R[i][1])));
    // the dots drift along the road towards the course at a steady pace (owner asked for the animation back): the pattern
    // is anchored to the start of the route, so the bike's own movement doesn't speed it up or slow it down
    let gone = 0;
    for (let i = 0; i < bi; i++) gone += Math.hypot(X(m(R[i + 1][0])) - X(m(R[i][0])), Y(m(R[i + 1][1])) - Y(m(R[i][1])));
    gone += Math.hypot(X(m(R[bi + 1][0])) - X(m(R[bi][0])), Y(m(R[bi + 1][1])) - Y(m(R[bi][1]))) * bt;
    ctx.setLineDash([0.1, 17]); ctx.lineDashOffset = gone - LR.time * 14;
    ctx.shadowColor = 'rgba(255,216,77,0.75)'; ctx.shadowBlur = 9;            // the glow is the dot's soft edge
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,226,120,0.38)'; ctx.stroke();
    ctx.restore();
  };
  /* ---------- route editor (`?routeedit[=2B|2A|2]`, for the owner): on the whole map, tap along the road for each leg in turn;
     Undo and Next are on screen; at the end the routes come out as text to copy into `routes` in js/circuit-map.js ---------- */
  CircuitScene.prototype.editStart = function () {
    const legs = legsFor(LR.order);
    for (const l of legs) { const old = (MAP.routes || {})[l.key]; l.pts = old ? old.slice(1, -1).map((p) => p.slice()) : []; }
    // testers: the owner's saved list, or (first time) where the game put them for this class
    this.life.more();   // builds the testers (it normally waits for the first update)
    const testers = ((MAP.testers || {})[LR.level] || this.life.testers.map((t) => [t.x / M, t.y / M])).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    this.edit = { legs, i: 0, testers, mode: 'route' }; this.overview = true; this.s.tut = null;
  };
  CircuitScene.prototype.editBtns = function () { const W = LR.W, y = LR.H - 58; return { mode: { x: W / 2 - 92, y: LR.safeTop + 146, w: 184, h: 34 }, undo: { x: 10, y, w: 92, h: 42 }, del: { x: 110, y, w: 122, h: 42 }, next: { x: W - 148, y, w: 138, h: 42 } }; };
  // Touch a point and drag to shift it; touch the line between two points to add one there (drag it straight away);
  // touch anywhere else to add a point at the end. The touched point is selected: Delete removes it.
  CircuitScene.prototype.editPointer = function (type, x, y) {
    const E = this.edit, o = this.ov, b = this.editBtns(), leg = E.legs[E.i];
    const at = () => [Math.round(((x - o.x) / o.k) * 10) / 10, Math.round(((y - o.y) / o.k) * 10) / 10];
    if (type === 'down' && inRect(b.mode, x, y, 4)) { E.mode = E.mode === 'route' ? 'testers' : 'route'; E.sel = E.drag = null; LR.audio.tick(); return; }
    if (E.mode === 'testers') {   // tap to add a tester, drag one to move it, Delete removes the selected one
      const T = E.testers;
      if (type !== 'down') { if (E.drag != null && T[E.drag]) { if (type === 'move') T[E.drag] = at(); else E.drag = null; } return; }
      if (inRect(b.undo, x, y, 4)) { T.pop(); E.sel = null; LR.audio.tick(); return; }
      if (inRect(b.del, x, y, 4)) { if (E.sel != null && T[E.sel]) { T.splice(E.sel, 1); LR.audio.tick(); } E.sel = null; return; }
      if (inRect(b.next, x, y, 4)) { LR.audio.tick(); this.editDone(); return; }
      if (y > b.undo.y - 8) return;
      let hit = -1, hd = 16;
      T.forEach((p, k) => { const d = Math.hypot(o.x + p[0] * o.k - x, o.y + p[1] * o.k - y); if (d < hd) { hd = d; hit = k; } });
      if (hit < 0) { T.push(at()); hit = T.length - 1; }
      E.sel = E.drag = hit; return;
    }
    if (type !== 'down') {
      if (E.drag != null && leg.pts[E.drag]) { if (type === 'move') leg.pts[E.drag] = at(); else E.drag = null; }
      return;
    }
    if (inRect(b.undo, x, y, 4)) { if (leg.pts.length) leg.pts.pop(); else if (E.i > 0) E.i--; E.sel = null; LR.audio.tick(); return; }
    if (inRect(b.del, x, y, 4)) { if (E.sel != null && leg.pts[E.sel]) { leg.pts.splice(E.sel, 1); LR.audio.tick(); } E.sel = null; return; }
    if (inRect(b.next, x, y, 4)) { LR.audio.tick(); E.sel = null; if (E.i < E.legs.length - 1) E.i++; else this.editDone(); return; }
    if (y > b.undo.y - 8) return;
    const SX = (p) => o.x + p[0] * o.k, SY = (p) => o.y + p[1] * o.k;
    // an existing point under the finger?
    let hit = -1, hd = 16;
    leg.pts.forEach((p, k) => { const d = Math.hypot(SX(p) - x, SY(p) - y); if (d < hd) { hd = d; hit = k; } });
    if (hit < 0) {
      // on the line between two points: add one there; otherwise add at the end
      const all = [leg.a, ...leg.pts, leg.b]; let seg = -1, sd = 9;
      for (let k = 0; k < all.length - 1; k++) {
        const ax = SX(all[k]), ay = SY(all[k]), bx = SX(all[k + 1]), by = SY(all[k + 1]), L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = U.clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2, 0, 1), d = Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t);
        if (d < sd) { sd = d; seg = k; }
      }
      hit = seg >= 0 && leg.pts.length ? seg : leg.pts.length;
      leg.pts.splice(hit, 0, at());
    }
    E.sel = E.drag = hit;
  };
  CircuitScene.prototype.editDone = function () {
    const out = Object.assign({}, MAP.routes || {});
    for (const l of this.edit.legs) if (l.pts.length) out[l.key] = [l.a.map(Math.round), ...l.pts, l.b.map(Math.round)];
    const text = 'routes: {\n' + Object.entries(out).map(([k, v]) => `    '${k}': ${JSON.stringify(v)},`).join('\n') + '\n  },\n  testers: {\n' + Object.entries(Object.assign({}, MAP.testers, { [LR.level]: this.edit.testers })).map(([k, v]) => `    '${k}': ${JSON.stringify(v)},`).join('\n') + '\n  },';
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(30,42,58,0.92);display:flex;flex-direction:column;gap:10px;padding:16px;box-sizing:border-box';
    box.innerHTML = '<b style="color:#fff;font:800 18px sans-serif">Routes and testers (' + LR.lvl().name + '): copy this and send it to Claude</b><textarea style="flex:1;font:12px monospace" readonly></textarea><div style="display:flex;gap:10px"><button class="btn small" id="rtCopy">Copy</button><button class="btn small alt" id="rtClose">Back to editing</button></div>';
    box.querySelector('textarea').value = text;
    document.body.appendChild(box);
    box.querySelector('#rtCopy').onclick = () => { box.querySelector('textarea').select(); try { navigator.clipboard.writeText(text); } catch (e) { document.execCommand('copy'); } box.querySelector('#rtCopy').textContent = 'Copied ✓'; };
    box.querySelector('#rtClose').onclick = () => box.remove();
  };
  CircuitScene.prototype.drawEdit = function (ctx) {
    const E = this.edit, o = this.ov, W = LR.W, leg = E.legs[E.i], b = this.editBtns();
    const PX = (p) => o.x + p[0] * o.k, PY = (p) => o.y + p[1] * o.k;
    const tm = E.mode === 'testers';
    { const r = b.mode; ui.rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = '#7fb6ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.plain(ctx, tm ? 'Switch to routes' : 'Switch to testers', r.x + r.w / 2, r.y + r.h / 2 + 1, 14, ui.INK, 'center', 800); }
    // testers: clipboard-blue dots (bigger and selectable in tester mode)
    E.testers.forEach((p, k) => {
      const sel = tm && k === E.sel, r = tm ? (sel ? 8 : 6.5) : 3.5;
      ctx.beginPath(); ctx.arc(PX(p), PY(p), r, 0, 7); ctx.fillStyle = sel ? '#ffd84d' : '#27364f'; ctx.fill(); ctx.lineWidth = tm ? 2 : 1.2; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (tm) ui.plain(ctx, 'T', PX(p), PY(p) + 1, 9, sel ? ui.INK : '#fff', 'center', 800);
    });
    if (tm) {
      ui.hint(ctx, `Testers: ${E.testers.length}`, W / 2, LR.safeTop + 84, W - 20);
      ui.plain(ctx, 'Tap the map to add a tester · drag one to move it', W / 2, LR.safeTop + 116, 12, '#fff', 'center', 800);
      ui.plain(ctx, 'Tap one, then Delete to remove it', W / 2, LR.safeTop + 133, 12, '#fff', 'center', 800);
      for (const [r, t, c] of [[b.undo, '↩ Undo', '#e9dfc8'], [b.del, '✕ Delete', E.sel != null && E.testers[E.sel] ? '#ff9a8a' : '#cfc8b8'], [b.next, 'Finish ✓', '#3fbf5f']]) {
        ui.rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
        ui.plain(ctx, t, r.x + r.w / 2, r.y + r.h / 2 + 1, 15, ui.INK, 'center', 800);
      }
      return;
    }
    E.legs.forEach((l, i) => {
      if (i !== E.i && !l.pts.length) return;
      const pts = [l.a, ...l.pts, l.b], cur = i === E.i;
      ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo(PX(p), PY(p)) : ctx.moveTo(PX(p), PY(p))));
      ctx.lineWidth = cur ? 3 : 2; ctx.strokeStyle = cur ? '#ff2d6f' : 'rgba(47,111,224,0.7)'; ctx.setLineDash(cur && !l.pts.length ? [4, 5] : []); ctx.stroke(); ctx.setLineDash([]);
      if (cur) l.pts.forEach((p, k) => { const sel = k === E.sel; ctx.beginPath(); ctx.arc(PX(p), PY(p), sel ? 6 : 3.5, 0, 7); ctx.fillStyle = sel ? '#ffd84d' : '#fff'; ctx.fill(); ctx.lineWidth = sel ? 2.5 : 1.5; ctx.strokeStyle = sel ? ui.INK : '#ff2d6f'; ctx.stroke(); });
    });
    for (const [p, c, t] of [[leg.a, '#3fbf5f', 'A'], [leg.b, '#ff2d6f', 'B']]) { ctx.beginPath(); ctx.arc(PX(p), PY(p), 9, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ui.plain(ctx, t, PX(p), PY(p) + 1, 11, '#fff', 'center', 800); }
    ui.hint(ctx, `Leg ${E.i + 1}/${E.legs.length}: ${leg.label}`, W / 2, LR.safeTop + 84, W - 20);
    ui.plain(ctx, 'Tap to add a point · drag a point to shift it', W / 2, LR.safeTop + 116, 12, '#fff', 'center', 800);
    ui.plain(ctx, 'Tap the line to add a point in the middle', W / 2, LR.safeTop + 133, 12, '#fff', 'center', 800);
    for (const [r, t, c] of [[b.undo, '↩ Undo', '#e9dfc8'], [b.del, '✕ Delete pt', E.sel != null && leg.pts[E.sel] ? '#ff9a8a' : '#cfc8b8'], [b.next, E.i < E.legs.length - 1 ? 'Next leg ▶' : 'Finish ✓', '#3fbf5f']]) {
      ui.rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.plain(ctx, t, r.x + r.w / 2, r.y + r.h / 2 + 1, 15, ui.INK, 'center', 800);
    }
  };

  /* ---------- first-ride tutorial: five short lessons, each finished by doing the thing (or Skip) ---------- */
  const TUT = [
    { text: () => ['Slide THROTTLE up', 'to ride off'], at: 'track', done: (me, s) => s.v > 2.5 },
    { text: () => (LR.input.hasGyro ? ['Tilt your phone', 'left and right to steer'] : ['Drag left and right', '(or ← → keys) to steer']), at: null,
      done: (me, s, T, dt) => { if (Math.abs(me.lean || 0) > 0.25 && s.v > 1) T.acc += dt; return T.acc > 0.8; } },
    { text: () => ['Hold BRAKE', 'to stop the bike'], at: 'bb', done: (me, s, T) => T.t > 0.5 && me.brakeOn && s.v < 0.2 },
    { text: () => ['Hold PUSH to walk', 'the bike backwards'], at: 'pb', done: (me, s, T, dt) => { if (s.v < -0.3) T.acc += dt; return T.acc > 0.8; } },
    { text: () => ['Ride onto a course marker to play it.', 'Whole map jumps you to any course.'], at: 'mapBtn', tap: true, done: (me, s, T) => T.t > 9 },
  ];
  CircuitScene.prototype.tutEnd = function () { this.s.tut = null; LR.store.set('circuitTut', true); this.say('Ride safe!', 3); };
  CircuitScene.prototype.tutUpdate = function (dt) {
    const T = this.s.tut; T.t += dt;
    if (!TUT[T.step].done(this, this.s, T, dt)) return;
    T.step++; T.t = 0; T.acc = 0; LR.audio.good(); LR.vibrate(30);
    if (T.step >= TUT.length) this.tutEnd();
  };
  CircuitScene.prototype.tutBox = function () { const W = LR.W, w = Math.min(330, W - 24); return { x: (W - w) / 2, y: this.mapBtn.y + this.mapBtn.h + 14, w, h: 78 }; };
  CircuitScene.prototype.tutSkip = function () { const b = this.tutBox(); return { x: b.x + b.w - 62, y: b.y + 6, w: 54, h: 24 }; };
  CircuitScene.prototype.drawTut = function (ctx) {
    const T = this.s.tut, st = TUT[T.step], b = this.tutBox(), k = 0.5 + 0.5 * Math.sin(LR.time * 6), lines = st.text();
    // pulsing ring round the control this lesson is about
    ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,216,77,${(0.55 + 0.45 * k).toFixed(2)})`; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -LR.time * 30;
    if (st.at === 'bb') { ctx.beginPath(); ctx.arc(this.bb.x, this.bb.y, this.bb.r + 10 + k * 4, 0, 7); ctx.stroke(); }
    else if (st.at === 'track') { const t = this.track; ui.rr(ctx, t.x - 26 - k * 3, t.y1 - 34, 52 + k * 6, t.y0 - t.y1 + 62, 22); ctx.stroke(); }
    else if (st.at) { const r = this[st.at]; ui.rr(ctx, r.x - 7 - k * 3, r.y - 7 - k * 3, r.w + 14 + k * 6, r.h + 14 + k * 6, 16); ctx.stroke(); }
    ctx.restore();
    // lesson card
    ui.rr(ctx, b.x, b.y + 4, b.w, b.h, 18); ctx.fillStyle = ui.INK; ctx.fill();
    ui.rr(ctx, b.x, b.y, b.w, b.h, 18); ctx.fillStyle = '#fff8e7'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, `LESSON ${T.step + 1} OF ${TUT.length}`, b.x + 16, b.y + 18, 11, '#b0703a', 'left', 800);
    ctx.font = `800 17px ${ui.FONT}`;
    const size = Math.min(17, (17 * (b.w - 28)) / Math.max(...lines.map((l) => ctx.measureText(l).width)));
    lines.forEach((l, i) => ui.plain(ctx, l, b.x + b.w / 2, b.y + 40 + i * 20, size, ui.INK, 'center', 800));
    const sk = this.tutSkip();
    ui.rr(ctx, sk.x, sk.y, sk.w, sk.h, 12); ctx.fillStyle = '#e9dfc8'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, st.tap ? 'Got it' : 'Skip', sk.x + sk.w / 2, sk.y + sk.h / 2 + 1, 12, ui.INK, 'center', 800);
  };

  /* ---------- night ride (LR.weather.night; looks only): darkness with the headlamp beam, street lamps and lit markers cut out of it ---------- */
  CircuitScene.prototype.drawNight = function (ctx, X, Y, sc) {
    const W = Math.ceil(LR.W), H = Math.ceil(LR.H), s = this.s;
    if (!this.nc || this.nc.width !== W || this.nc.height !== H) { this.nc = document.createElement('canvas'); this.nc.width = W; this.nc.height = H; }
    const n = this.nc.getContext('2d');
    const glow = (c, x, y, r, col0, col1) => { if (x < -r || x > W + r || y < -r || y > H + r) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col0); g.addColorStop(1, col1); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const beam = (c, x, y, h, len, half, col0, col1) => { if (x < -len || x > W + len || y < -len || y > H + len) return; const g = c.createRadialGradient(x, y, 0, x, y, len); g.addColorStop(0, col0); g.addColorStop(0.55, col0); g.addColorStop(1, col1); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, len, h - half, h + half); c.closePath(); c.fill(); };
    const lights = (c, a, clear) => {   // a = strength; clear = cutting the dark (true) or adding warm light (false)
      const on = (k) => (clear ? `rgba(0,0,0,${(k * a).toFixed(3)})` : `rgba(255,228,150,${(k * a).toFixed(3)})`), off = clear ? 'rgba(0,0,0,0)' : 'rgba(255,228,150,0)';
      for (const [lx, ly] of this.life.lamps || []) glow(c, X(lx), Y(ly), 7 * sc, on(0.85), off);
      for (const [lx, ly] of this.life.towers || []) glow(c, X(lx), Y(ly), 17 * sc, on(0.9), off);   // floodlight towers: a wide pool each
      for (const np of this.life.npcs || []) { beam(c, X(np.x), Y(np.y), np.h, 9 * sc, 0.4, on(0.75), off); glow(c, X(np.x), Y(np.y), 2.4 * sc, on(0.6), off); }
      if (clear) {
        for (const id of LR.order) { const st = STATIONS[id]; if (st) glow(c, X(st.x), Y(st.y) - NEAR * sc * 0.6, NEAR * 2.6 * sc, on(0.7), off); }   // markers and their labels stay readable
        glow(c, X(START.x), Y(START.y), 5 * sc, on(0.6), off);
        glow(c, X(((BOXPX[0] + BOXPX[2]) / 2) * M), Y(((BOXPX[1] + BOXPX[3]) / 2) * M), 13 * sc, on(0.55), off);   // the junction is lit
      }
      beam(c, X(s.x), Y(s.y), s.h, 15 * sc, 0.46, on(0.95), off); glow(c, X(s.x), Y(s.y), 3.4 * sc, on(0.8), off);
    };
    n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, W, H); n.fillStyle = 'rgba(6,10,38,0.26)'; n.fillRect(0, 0, W, H);   // not very dark: the place is floodlit (owner's note)
    n.globalCompositeOperation = 'destination-out'; lights(n, 1, true);
    ctx.drawImage(this.nc, 0, 0, LR.W, LR.H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; lights(ctx, 0.13, false); ctx.restore();
  };

  CircuitScene.prototype.inPlayBtn = function (x, y) { return inRect(this.playBtn, x, y); };
  CircuitScene.prototype.say = function (msg, t = 2.4) { this.msg = msg; this.msgT = t; };
  CircuitScene.prototype.leave = function () { LR.input.dragIgnore = null; LR.input.tiltMode = false; LR.audio.engineStop(); };

  CircuitScene.prototype.pointer = function (type, p) {
    const t = this.track, s = this.s;
    if (this.edit) { this.editPointer(type, p.x, p.y); return; }
    if (type === 'down' && s.mode === 'free' && inRect(this.mapBtn, p.x, p.y, 6)) { this.overview = !this.overview; LR.audio.tick(); return; }
    if (this.overview) { if (type === 'down') this.overviewTap(p.x, p.y); return; }
    if (type === 'down' && s.tut && inRect(this.tutSkip(), p.x, p.y, 8)) { LR.audio.tick(); this.tutEnd(); return; }
    if (type === 'down' && p.x > t.x - 50 && p.y > t.y1 - 40 && p.y < t.y0 + 30) this.ptrT = p.id;
    if ((type === 'up' || type === 'cancel') && p.id === this.ptrT) this.ptrT = null;
    if (type === 'down' && this.play && this.inPlayBtn(p.x, p.y)) this.launch(this.play);
  };

  // overview: tap a marker to jump onto it (stopped, ▶ ready), or a road to jump there
  CircuitScene.prototype.overviewTap = function (x, y) {
    const s = this.s, o = this.ov;
    const mx = (x - o.x) / o.k, my = (y - o.y) / o.k;
    let best = null, bd = 26 / o.k;
    for (const id of LR.order) { const st = STATIONS[id]; const d = U.dist(mx, my, st.x / M, st.y / M); if (d < bd) { bd = d; best = st; } }
    if (best) { s.x = best.x; s.y = best.y; }
    else if (maskAt(mx, my)) { s.x = m(mx); s.y = m(my); }
    else return;
    s.v = 0; s.c = 0; s.safe = [{ x: s.x, y: s.y, h: s.h }];
    this.overview = false; this.arrive = 0; this.hold = this.markerAt();
  };

  // the current class's marker the bike is on, or null
  CircuitScene.prototype.markerAt = function () {
    const s = this.s;
    return LR.order.find((id) => STATIONS[id] && U.dist(s.x, s.y, STATIONS[id].x, STATIONS[id].y) <= NEAR) || null;
  };

  CircuitScene.prototype.launch = function (id) {
    const s = this.s, st = STATIONS[id];
    s.x = st.x; s.y = st.y; s.v = 0; s.c = 0;
    this.leave(); LR.audio.go();
    this.onCourse(id);
  };

  CircuitScene.prototype.update = function (dt) {
    const s = this.s, I = LR.input;
    LR.fx.update(dt);
    this.life.update(dt, this.s);
    this.msgT -= dt;
    s.lightT += dt;
    if (s.finished) {
      s.v = U.approach(s.v, 0, BRAKE * dt); this.move(dt, 0); this.endT += dt;
      if (this.endT > 2.2 && !this.ended) { this.ended = true; this.leave(); this.onEnd(); }
      return;
    }
    if (this.overview) { LR.audio.engineSet(1100, 0.03); return; }
    if (this.crash) return this.updateCrash(dt);
    s.time += dt;
    if (s.tut) this.tutUpdate(dt);

    // controls
    let brake = I.keys.has(' ');
    for (const p of I.pointers.values()) if (U.dist(p.sx, p.sy, this.bb.x, this.bb.y) < this.bb.r * 1.4 && U.dist(p.x, p.y, this.bb.x, this.bb.y) < this.bb.r * 2) brake = true;
    if (brake && !this.brakeOn && s.v > 0.5) LR.audio.brake(s.v / 6);   // brake squeal when pressed while moving (owner's request)
    this.brakeOn = brake;
    const down = I.keys.has('ArrowDown') || I.keys.has('s');
    let push = I.keys.has('r') || (down && s.v <= 0.05 && s.c < 0.05);   // ↓ at 0 km/h walks the bike backwards too (owner's request)
    for (const p of I.pointers.values()) if (inRect(this.pb, p.sx, p.sy, 8) && inRect(this.pb, p.x, p.y, 30)) push = true;
    this.pushOn = push;
    if (push && s.v <= 0.05) this.walk = (this.walk || 0) + Math.abs(s.v) * dt;   // steps for the walking animation
    const t = this.track;
    // the throttle springs back like a real twist grip: let go and it eases down to zero (owner's request)
    const held = this.ptrT != null && I.pointers.has(this.ptrT), keyUp = I.keys.has('ArrowUp') || I.keys.has('w');
    if (held) s.c = U.clamp((t.y0 - I.pointers.get(this.ptrT).y) / (t.y0 - t.y1), 0, 1);
    else if (keyUp) s.c = Math.min(1, s.c + 0.8 * dt);
    else s.c = Math.max(0, s.c - THROTTLE_RETURN * dt);
    if (down) s.c = Math.max(0, s.c - 1.6 * dt);

    // speed: THROTTLE sets the target speed, BRAKE slows hard, otherwise engine braking/drag
    const target = s.c * ((LR.P('circuit') || {}).vmax || VMAX * 3.6) / 3.6;   // per-class top speed in km/h (js/levels.js)
    if (push) { s.c = 0; s.v = s.v > 0.05 ? Math.max(0, s.v - BRAKE * dt) : U.approach(s.v, -PUSH_V, 2 * dt); }   // stop, then walk it back
    else if (s.v < 0) s.v = Math.min(0, s.v + 3 * dt);                                                              // let go: it stops
    else if (brake) s.v = Math.max(0, s.v - BRAKE * (LR.weather.rain ? WET_BRAKE : 1) * dt);   // wet road: longer to stop
    else if (s.v < target) s.v = Math.min(target, s.v + ACC * (0.35 + s.c) * dt);
    else s.v = Math.max(target, s.v - DRAG * dt * (1 + s.v / 6));
    // TP Test: having to reverse and push the bike costs 20 demerit points, once per test; free inside the START area (owner's requests)
    if (s.mode === 'test' && s.v < -0.05 && !s.pushed && !inStartArea(s.x, s.y)) {
      s.pushed = true; s.dem += 20;
      LR.audio.bad(); LR.vibrate([80, 40, 80]); LR.fx.show('PUSHED BACK!', '#ff5a3c', '+20 demerit points', NOTE);
    }
    const lean = U.clamp(I.tilt / 32, -1, 1);
    this.lean = lean;
    const x0 = s.x, y0 = s.y; let hitNpc = null;
    this.move(dt, lean);
    // cones and the barriers by the slope ramps count the same as the grass (owner's request; they used to be a free hard
    // stop): a hard stop, +2 in the test once per touch, and a crash above CRASH_KMH. Moving away from a barrier is always allowed.
    const cone = inClosed(s.x, s.y);
    if (cone || (wallDepth(s.x, s.y) > 0 && wallDepth(s.x, s.y) >= wallDepth(x0, y0))) {
      const hitKmh = s.v * 3.6, what = cone ? 'the cones' : 'the barrier';
      s.x = x0; s.y = y0; s.v = 0; s.c = 0;
      if (hitKmh > CRASH_KMH && !s.tut) {
        this.crash = { t: 0, spin: (Math.random() < 0.5 ? -1 : 1) * 5, sub: `Too fast! Hit ${what} at ${Math.round(hitKmh)} km/h`,
          warn: `You hit ${what} at ${Math.round(hitKmh)} km/h and fell off! Don't ride so fast: slow down below ${CRASH_KMH} km/h.` };
        LR.fx.clear(); LR.audio.engineStop(); LR.audio.bonk(); LR.audio.bad(); LR.vibrate([200, 80, 300]);
        return;
      }
      if (!this.coneT || s.time - this.coneT > 2) {
        s.grass++; if (s.mode === 'test') s.dem += 2;
        LR.audio.bonk(); LR.vibrate(60);
        LR.fx.show(cone ? 'CONES!' : 'BARRIER!', '#ff9f3c', s.mode === 'test' ? '+2 demerit points · push back ◀' : 'Push back ◀', NOTE);
      }
      this.coneT = s.time;
    }
    // hitting a learner's car or bike is a crash, however slight the touch: the WASTED-style screen, but it says CRASHED (owner's request)
    else if ((hitNpc = this.life.blocks(s.x, s.y, x0, y0))) {
      const what = hitNpc === 'car' ? "a learner's car" : hitNpc === 'parked' ? 'a parked bike' : 'another rider';
      s.x = x0; s.y = y0; s.v = 0; s.c = 0;
      if (s.tut) { if (!this.coneT || s.time - this.coneT > 2) { this.coneT = s.time; LR.audio.bonk(); LR.fx.show('CAREFUL!', '#ff7a1a', 'Keep clear of other learners', NOTE); } }   // lessons: no crash yet
      else {
      this.crash = { t: 0, spin: (Math.random() < 0.5 ? -1 : 1) * 5, title: 'CRASHED',
        sub: `You hit ${what}`, warn: `You crashed into ${what}! ${hitNpc === 'parked' ? 'Keep clear of the parked bikes.' : 'Keep your distance from other learners.'}` };
      LR.fx.clear(); LR.audio.engineStop(); LR.audio.bonk(); LR.audio.bad(); LR.vibrate([200, 80, 300]);
      return;
      }
    }
    LR.audio.engineSet(1300 + Math.max(0, s.v) * 380 + s.c * 900 + (brake ? -300 : 0), 0.06);

    // grass: a hard stop at the edge, like the barriers (owner's request; it used to jump the bike back). +2 in the test, once per touch
    if (!onRoad(s.x, s.y)) {
      const hitKmh = s.v * 3.6;   // speed as it reached the grass
      if (onRoad(x0, y0)) { s.x = x0; s.y = y0; s.v = 0; s.c = 0; }
      else {   // somehow off the road already: back to where the bike last was on it
        const back = s.safe[0] || { x: START.x, y: START.y, h: START.h };
        s.x = back.x; s.y = back.y; s.h = back.h; s.v = 0; s.c = 0; s.safe = [back];
      }
      if (hitKmh > CRASH_KMH && !s.tut) {   // too fast: crash (not during the first-ride lessons: there it is just a stop)
        this.crash = { t: 0, kmh: Math.round(hitKmh), spin: (Math.random() < 0.5 ? -1 : 1) * 5 };
        LR.fx.clear(); LR.audio.engineStop(); LR.audio.bonk(); LR.audio.bad(); LR.vibrate([200, 80, 300]);
        return;
      }
      if (!this.grassT || s.time - this.grassT > 2) {
        s.grass++; if (s.mode === 'test') s.dem += 2;
        LR.audio.bonk(); LR.vibrate(60);
        LR.fx.show('ON THE GRASS!', '#ff9f3c', s.mode === 'test' ? '+2 demerit points · push back ◀' : 'Push back ◀', NOTE);
      }
      this.grassT = s.time;
    } else {
      this.safeT += dt;
      if (this.safeT > 0.25) { this.safeT = 0; s.safe.push({ x: s.x, y: s.y, h: s.h }); if (s.safe.length > 5) s.safe.shift(); }
    }

    // Riding into the yellow box on a red light (owner's request; it used to be ignored): in the TP Test it costs 20 demerit
    // points each time, in Self Practice it is only a warning. Amber is allowed. Not during the first-ride lessons.
    const wasIn = this.inBox;
    this.inBox = inBoxAt(s.x, s.y);
    if (this.inBox && wasIn === false && s.v > 0.3 && !s.tut && !s.finished) {
      const axis = Math.abs(Math.cos(s.h)) > Math.abs(Math.sin(s.h)) ? 'ew' : 'ns';
      if (lightAt(s.lightT, axis) === 'r') {
        const test = s.mode === 'test';
        if (test) s.dem += 20;
        LR.audio.bad(); LR.vibrate([80, 40, 80]); LR.fx.show('RED LIGHT!', '#ff5a3c', test ? '+20 demerit points' : 'Stop and wait for green', NOTE);
      }
    }
    if (s.finished) return;

    // course markers
    const nxt = C.next();
    this.play = null;
    s.left = s.left || U.dist(s.x, s.y, START.x, START.y) > 12;
    let atNext = null;
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st || U.dist(s.x, s.y, st.x, st.y) > NEAR) continue;
      if (s.mode === 'free') { if (id !== this.hold) atNext = id; else if (Math.abs(s.v) < 1.2) this.play = id; }
      else if (id === nxt) atNext = id;
      else if (!s.done[id] && this.msgT <= 0) this.say(`Not yet! Next: ${nxt === 'end' ? 'back to START' : LR.games[nxt].title}`);
    }
    if (this.hold && this.hold !== this.markerAt()) this.hold = null;   // rode off the marker you were sitting on
    // riding onto a course marker starts it (test: only the next one), after a short moment on it
    this.arrive = atNext && s.v > -0.2 ? this.arrive + dt : 0;
    if (this.arrive > 0.4) return this.launch(atNext);
    if (nxt === 'end' && s.left && U.dist(s.x, s.y, START.x, START.y) < 4.5 && Math.abs(s.v) < 1.5) {
      s.finished = true; this.endT = 0; LR.audio.good(); LR.fx.show('FINISHED!', '#ffd84d', 'Back at START');
    }
  };

  // crash: the bike skids round and falls over, the screen drains to black and white, WASTED, then back to the menu with a warning
  CircuitScene.prototype.updateCrash = function (dt) {
    const c = this.crash, s = this.s;
    c.t += dt;
    if (c.t < 0.7) { s.h += c.spin * (1 - c.t / 0.7) * dt; this.lean = U.clamp((this.lean || 0) + Math.sign(c.spin) * 3 * dt, -1, 1); }
    if (c.t > 3.6 && !c.gone) {
      c.gone = true; this.leave(); LR.fx.clear();
      LR.app.menu({ warn: c.warn || `You fell off onto the grass at ${c.kmh} km/h! Don't ride so fast: slow down below ${CRASH_KMH} km/h.` });
    }
  };
  CircuitScene.prototype.drawCrash = function (ctx) {
    const W = LR.W, H = LR.H, t = this.crash.t;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 0.8);
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);   // drain the colour
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    if (t < 0.9) return;
    const a = Math.min(1, (t - 0.9) / 0.35), y = H * 0.45, k = 1 + 0.25 * (1 - a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, y - 52, W, 112);
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(k, k); ui.text(ctx, this.crash.title || 'WASTED', 0, 0, this.crash.title ? 52 : 58, '#e0342b'); ctx.restore();   // lands with a little zoom
    ui.plain(ctx, this.crash.sub || `Too fast! Fell off onto the grass at ${this.crash.kmh} km/h`, W / 2, y + 42, 15, '#fff', 'center', 800);
    ctx.restore();
  };

  CircuitScene.prototype.move = function (dt, lean) {
    const s = this.s;
    const yaw = U.clamp((lean * s.v) / RMIN, -MAX_YAW, MAX_YAW);
    s.h += yaw * dt;
    s.x += Math.cos(s.h) * s.v * dt; s.y += Math.sin(s.h) * s.v * dt;
  };

  /* ---------- drawing ---------- */
  CircuitScene.prototype.draw = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s;
    if (this.overview) return this.drawOverview(ctx);
    const sc = this.sc;
    const camX = s.x + Math.cos(s.h) * 5, camY = s.y + Math.sin(s.h) * 5;
    const X = (x) => W / 2 + (x - camX) * sc, Y = (y) => H * 0.52 + (y - camY) * sc;
    ctx.fillStyle = COL.grass; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - camX * sc, H * 0.52 - camY * sc); ctx.scale(sc * M, sc * M);
    drawWorld(ctx, s, 1 / (sc * M));
    ctx.restore();
    this.life.draw(ctx, X, Y, sc, W, H);
    const guide = this.guideTarget(); this.guideDist = null;
    this.drawGuideLine(ctx, X, Y, guide);

    // markers + labels (screen space so text stays readable)
    const nxt = C.next();
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st) continue;
      const g = LR.games[id], px = X(st.x), py = Y(st.y);
      if (px < -80 || px > W + 80 || py < -60 || py > H + 60) continue;
      const done = s.done[id], isNext = id === nxt, k = isNext ? 0.5 + 0.5 * Math.sin(LR.time * 5) : 0;
      ctx.beginPath(); ctx.arc(px, py, NEAR * sc * 0.75 + k * 4, 0, 7);
      ctx.fillStyle = done ? 'rgba(63,191,95,0.55)' : isNext || s.mode === 'free' ? 'rgba(255,216,77,0.6)' : 'rgba(255,255,255,0.3)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = done ? '#2f8f47' : '#3a2a1a'; ctx.stroke();
      ui.text(ctx, done ? '✓' : String(LR.num(id)), px, py + 1, 18, '#fff');
      ui.rr(ctx, px - 62, py - NEAR * sc - 26, 124, 20, 6); ctx.fillStyle = '#1e2a3a'; ctx.fill();
      ui.plain(ctx, `${g.icon} ${st.label}`, px, py - NEAR * sc - 15, 11, '#fff', 'center', 800);
    }
    ui.text(ctx, nxt === 'end' ? 'END' : 'START', X(START.x), Y(START.y + 4.2), 14, '#fff');

    // bike: when pushing (stopped, then rolling back) the rider gets off and walks it backwards beside it (owner's request)
    const walking = this.pushOn && s.v <= 0.05 && !this.crash;
    LR.bike.top(ctx, X(s.x), Y(s.y), s.h, sc, { lean: walking ? 0 : this.lean || 0, steer: U.clamp((this.lean || 0) * 0.5, -0.4, 0.4), rider: walking ? false : undefined });
    if (walking) LR.bike.walker(ctx, X(s.x), Y(s.y), s.h, sc, this.walk || 0);

    if (LR.weather.night) this.drawNight(ctx, X, Y, sc);
    this.drawHUD(ctx, nxt);
    LR.fx.draw(ctx);   // the notices (RED LIGHT!, PUSHED BACK!, ON THE GRASS! ...): they were set but never drawn on the circuit
    if (s.tut && !this.crash) this.drawTut(ctx);
    if (this.crash) this.drawCrash(ctx);
  };

  // whole map fitted to the screen, markers labelled; tap one to jump there
  CircuitScene.prototype.drawOverview = function (ctx) {
    const W = LR.W, H = LR.H, s = this.s, o = this.ov;
    ctx.fillStyle = COL.grass; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.k, o.k);
    drawWorld(ctx, s, 1 / o.k);
    ctx.restore();
    const X = (x) => o.x + (x / M) * o.k, Y = (y) => o.y + (y / M) * o.k;
    const placed = [];   // label boxes so far: a label that would overlap one goes below its marker
    for (const id of LR.order) {
      const st = STATIONS[id], px = X(st.x), py = Y(st.y);
      ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fillStyle = s.done[id] ? '#3fbf5f' : '#ffd84d'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.plain(ctx, String(LR.num(id)), px, py + 1, 12, ui.INK, 'center', 800);
      ctx.font = `800 10px ${ui.FONT}`;
      const tw = ctx.measureText(st.label).width + 10;
      const hit = (ly) => placed.some((b) => px - tw / 2 < b.x + b.w && px + tw / 2 > b.x && ly < b.y + 15 && ly + 15 > b.y);
      const ly = hit(py - 29) && !hit(py + 14) ? py + 14 : py - 29;
      placed.push({ x: px - tw / 2, y: ly, w: tw });
      ui.rr(ctx, px - tw / 2, ly, tw, 15, 5); ctx.fillStyle = 'rgba(30,42,58,0.9)'; ctx.fill();
      ui.plain(ctx, st.label, px, ly + 8, 10, '#fff', 'center', 800);
    }
    for (const id of ends()) {   // each course's end (owner's request): a dot on the exit and a dark tag with a chequered flag, END and the course number
      const e = EXITS[id], px = X(e.x), py = Y(e.y), label = 'END ' + LR.num(id);
      ctx.beginPath(); ctx.arc(px, py, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.font = `800 10px ${ui.FONT}`;
      const tw = ctx.measureText(label).width + 26;
      const hit = (lx, ly) => placed.some((b) => lx < b.x + b.w && lx + tw > b.x && ly < b.y + 15 && ly + 15 > b.y);
      // first of: above, below, right, left of the dot that doesn't cover another label
      const spots = [[px - tw / 2, py - 22], [px - tw / 2, py + 7], [px + 8, py - 7.5], [px - 8 - tw, py - 7.5]];
      const [lx, ly] = spots.find(([x, y]) => !hit(x, y)) || spots[0];
      placed.push({ x: lx, y: ly, w: tw });
      ui.rr(ctx, lx, ly, tw, 15, 5); ctx.fillStyle = 'rgba(30,42,58,0.9)'; ctx.fill();
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { ctx.fillStyle = (a + b) % 2 ? '#1e2229' : '#fff'; ctx.fillRect(lx + 5 + a * 4, ly + 3.5 + b * 4, 4, 4); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(lx + 5, ly + 3.5, 12, 8);
      ui.plain(ctx, label, lx + 20 + (tw - 24) / 2, ly + 8, 10, '#fff', 'center', 800);
    }
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.strokeRect(X(START.x) - 5, Y(START.y) - 5, 10, 10);
    ui.plain(ctx, 'START', X(START.x), Y(START.y) + 14, 10, '#fff', 'center', 800);
    ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), 6, 0, 7); ctx.fillStyle = '#ff3b30'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ui.topBar(ctx, '🗺', 'Whole map', LR.lvl().name);
    if (this.edit) return this.drawEdit(ctx);
    ui.hint(ctx, 'Tap a course or a road to jump there', W / 2, H - 40, W - 30);
    this.drawMapBtn(ctx, '🛵 Back to riding');
  };
  CircuitScene.prototype.drawMapBtn = function (ctx, label) {
    if (this.s.mode !== 'free') return;
    const b = this.mapBtn;
    ui.rr(ctx, b.x, b.y, b.w, b.h, 17); ctx.fillStyle = '#2f6fe0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 13, '#fff', 'center', 800);
  };

  // herringbone fill for a slope ramp
  function chevrons(ctx, x, y, w, h, lw) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#d4d8de'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#7c838d'; ctx.lineWidth = lw; ctx.beginPath();
    const cols = Math.max(1, Math.round(w / 24)), cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const cx = x + c * cw;
      for (let yy = y - cw; yy < y + h + cw; yy += 9 * K) { ctx.moveTo(cx, yy); ctx.lineTo(cx + cw / 2, yy + cw / 2); ctx.lineTo(cx + cw, yy); }
      ctx.moveTo(cx, y); ctx.lineTo(cx, y + h);
    }
    ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#5d636c'; ctx.lineWidth = lw * 1.4; ctx.strokeRect(x, y, w, h);
  }

  // a painted lane arrow pointing along +x, about 12 units long; local -y is the left side (keep-left traffic)
  function floorArrow(ctx, type, col) {
    const head = (x, y, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(2.4, 0); ctx.lineTo(-2, -2.6); ctx.lineTo(-2, 2.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    const straight = type.includes('S'), left = type.includes('L'), right = type.includes('R');
    ctx.beginPath();
    if (straight) { ctx.moveTo(-6, 0); ctx.lineTo(3.6, 0); }
    else ctx.moveTo(-6, 0), ctx.lineTo(type === 'LR' ? -1.5 : 0, 0);
    if (type === 'LR') {                                   // Y fork: both arms bend off the stem
      ctx.moveTo(-1.5, 0); ctx.lineTo(1.6, -2.8); ctx.moveTo(-1.5, 0); ctx.lineTo(1.6, 2.8);
    } else {
      const bx = straight ? -1.5 : 0;                      // turn arm: off the side of the shaft
      if (left) { ctx.moveTo(bx, 0); ctx.lineTo(bx, -2.6); }
      if (right) { ctx.moveTo(bx, 0); ctx.lineTo(bx, 2.6); }
    }
    ctx.stroke();
    if (straight) head(5.6, 0, 0);
    if (type === 'LR') { head(2.9, -4.2, -Math.PI / 3); head(2.9, 4.2, Math.PI / 3); }
    else {
      const bx = straight ? -1.5 : 0;
      if (left) head(bx, -4.4, -Math.PI / 2);
      if (right) head(bx, 4.4, Math.PI / 2);
    }
  }

  // the map, in map px (MAP.M metres each); lw1 = one screen px in map units
  // the courses' own kit on the map, looks only (owner's request): the Narrow Plank, the E-brake's cones and stop zone, Bumpy Road's humps, and the Pylon Slalom's cones in a
  // straight line up the middle of the outer lane, from its marker to its exit. Map px, like the rest of drawWorld.
  let PROPS = null;
  function props() {
    if (PROPS) return PROPS;
    PROPS = { plank: null, cones: [], bumps: [], lines: [] };
    // each start line sits just past the front of its marker circle (the circle would hide it), and the course's kit follows it
    const LEAD = NEAR * 0.75 + 0.3;
    const along = (a, b, d) => { const L = U.dist(a.x, a.y, b.x, b.y); return { x: a.x + ((b.x - a.x) * d) / L, y: a.y + ((b.y - a.y) * d) / L, h: Math.atan2(b.y - a.y, b.x - a.x) }; };
    const px = (p) => [p.x / M, p.y / M, p.h];
    const pl = STATIONS.plank, pe = EXITS.plank;   // the plank runs from its start line to 1.5 m short of its exit (shorter than the game's 15 m, so the slalom fits on the straight)
    if (pl && pe) { const s0 = along(pl, pe, LEAD); PROPS.lines.push(px(s0)); PROPS.plank = { x: pl.x / M, y0: s0.y / M - 3 * K, y1: pe.y / M + 15 * K }; }   // ends 1.5 m short of the exit (owner's request)
    const a = STATIONS.slalom, e = EXITS.slalom;
    if (a && e) {   // a straight course: start line, 7 cones evenly along the lane, end line at the exit
      const s0 = along(a, e, LEAD), L = U.dist(s0.x, s0.y, e.x, e.y);
      PROPS.lines.push(px(s0), [e.x / M, e.y / M, s0.h]);
      for (let c = 1; c <= 7; c++) PROPS.cones.push(px(along(s0, e, (L * c) / 8)));
    }
    const eb = STATIONS.ebrake;
    if (eb) PROPS.lines.push([eb.x / M + LEAD / M, eb.y / M, 0]);   // the E-brake runs east
    const ba = STATIONS.bumpy, be = EXITS.bumpy;
    if (ba && be) {   // Bumpy Road's 7 humps between its start line and its exit, across the lane
      const s0 = along(ba, be, LEAD), L = U.dist(s0.x, s0.y, be.x, be.y);
      PROPS.lines.push(px(s0));
      for (let c = 1; c <= 7; c++) PROPS.bumps.push(px(along(s0, be, (L * c) / 8)));
    }
    return PROPS;
  }
  // this class's courses that end somewhere other than where they start (not Bike Handling): tagged END on the whole map (owner's request)
  const ends = () => LR.order.filter((id) => EXITS[id] && STATIONS[id] && U.dist(EXITS[id].x, EXITS[id].y, STATIONS[id].x, STATIONS[id].y) > 3);
  function drawProps(ctx) {
    const pr = props();
    // a double dashed white line along the road (horizontal, owner's request) where Bumpy Road's lane, the top road's outer lane, carries on
    // past the end of the bold dashed line towards the main road
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const gy of DOUBLE_Y) for (let x = DOUBLE_X[0]; x < DOUBLE_X[1]; x += 10 * K) ctx.fillRect(x, gy - 0.9 * K, Math.min(6 * K, DOUBLE_X[1] - x), 1.8 * K);   // dashed: 0.6 m paint, 0.4 m gap
    // white lines across the lane (owner's request): where the Plank, the E-brake and Bumpy Road start, and before and after the Pylon Slalom
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const [x, y, h] of pr.lines) { ctx.save(); ctx.translate(x, y); ctx.rotate(h); ctx.fillRect(-1.5 * K, -11 * K, 3 * K, 22 * K); ctx.restore(); }
    if (pr.plank) {   // every class sees the same markings (owner's request), whether or not it has the course
      const { x, y0, y1 } = pr.plank, w = 4 * K;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - w / 2 + 1.2 * K, y1 + 1.2 * K, w, y0 - y1);   // its shadow: it stands a little off the road
      ctx.fillStyle = '#d9a35c'; ctx.fillRect(x - w / 2, y1, w, y0 - y1);
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 0.8 * K; ctx.strokeRect(x - w / 2, y1, w, y0 - y1);
      ctx.strokeStyle = 'rgba(120,70,30,0.45)'; ctx.lineWidth = 0.5 * K; ctx.beginPath();   // board joints
      for (let y = y1 + 30 * K; y < y0 - 1; y += 30 * K) { ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); }
      ctx.stroke();
    }
    for (const [x, y] of pr.cones) ui.cone(ctx, x, y, 3.96 * K);
    const eb = STATIONS.ebrake;
    if (eb) {   // E-brake: the brake cones 31 m on, then the stop zone between the yellow and red lines, across the lane.
      // The map's markings are the same for every class (owner's request): Class 2A's distances.
      const p = LR.levels['2A'].p.ebrake, x0 = eb.x / M + 310 * K, y = eb.y / M, half = 11 * K;   // cones and stop zone 5 m further east than first drawn (owner's request)
      const xy = x0 + p.yellow * 10 * K, xr = x0 + p.red * 10 * K;
      ctx.fillStyle = 'rgba(255,216,77,0.3)'; ctx.fillRect(xy, y - half, xr - xy, half * 2);   // the stop zone
      ctx.fillStyle = '#ffd400'; ctx.fillRect(xy - 1.5 * K, y - half, 3 * K, half * 2);
      ctx.fillStyle = '#ff2d3d'; ctx.fillRect(xr - 1.5 * K, y - half, 3 * K, half * 2);
      for (const sd of [-1, 1]) ui.cone(ctx, x0, y + sd * (half - 1 * K), 3.96 * K);   // a cone at each side of the lane where the rider brakes
    }
    for (const [x, y, h] of pr.bumps) {   // a raised hump seen from above: shadow, grey mound, yellow paint on its crest (as in the course)
      ctx.save(); ctx.translate(x, y); ctx.rotate(h);
      const l = 7 * K, w = 22 * K;   // 0.7 m along the road, 2.2 m across the lane
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ui.rr(ctx, -l / 2 + 1.2 * K, -w / 2 + 0.6 * K, l, w, 3 * K); ctx.fill();
      ctx.fillStyle = '#8a909b'; ui.rr(ctx, -l / 2, -w / 2, l, w, 3 * K); ctx.fill();
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 0.6 * K; ctx.stroke();
      ctx.fillStyle = '#ffd400'; ctx.fillRect(-1 * K, -w / 2 + 2 * K, 2 * K, w - 4 * K);
      ctx.restore();
    }
  }

  function drawWorld(ctx, s, lw1, bare) {   // bare: the markings alone, to find where paint can chip (wearParts)
    paintGround(ctx, false, lw1);
    for (const [x, y, w, h] of MAP.ramps) chevrons(ctx, x, y, w, h, Math.max(1.2 * K, lw1));
    if (!bare) drawWear(ctx);
    const white = 'rgba(255,255,255,0.92)';
    if (P.rampLine) { ctx.strokeStyle = '#2a2e35'; ctx.lineWidth = 4 * K; ctx.setLineDash([8 * K, 6 * K]); ctx.stroke(P.rampLine); ctx.setLineDash([]); }

    // hatched area: outline + diagonal stripes
    for (const h of P.hatch) {
      ctx.save(); ctx.clip(h);
      ctx.strokeStyle = white; ctx.lineWidth = 2.5 * K; ctx.beginPath();
      for (let x = 0; x < MW; x += 14 * K) { ctx.moveTo(x, 0); ctx.lineTo(x + 120 * K, MH); }
      ctx.stroke(); ctx.restore();
      ctx.lineWidth = 2.2 * K; ctx.strokeStyle = white; ctx.stroke(h);
    }
    // lane lines: thin dashed, bold dashed, thin solid; stop lines
    ctx.lineCap = 'butt'; ctx.setLineDash([18 * K, 14 * K]); ctx.lineWidth = Math.max(2 * K, lw1);
    for (const p of P.dashes) ctx.stroke(p);
    ctx.setLineDash([12 * K, 8 * K]); ctx.lineWidth = Math.max(4 * K, lw1 * 1.5);
    for (const p of P.bold) ctx.stroke(p);
    ctx.setLineDash([]); ctx.lineWidth = Math.max(2 * K, lw1);
    for (const p of P.solids) ctx.stroke(p);
    ctx.lineWidth = 4 * K;
    for (const p of P.stops) ctx.stroke(p);
    // speed humps
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 4 * K; ctx.lineCap = 'round';
    for (const [x, y, a, len] of MAP.humps || []) {
      const ux = Math.cos((a * Math.PI) / 180) * len / 2, uy = Math.sin((a * Math.PI) / 180) * len / 2;
      ctx.beginPath(); ctx.moveTo(x - ux, y - uy); ctx.lineTo(x + ux, y + uy); ctx.stroke();
    }
    ctx.lineCap = 'butt'; ctx.strokeStyle = white;
    // parking bays: right-hand strip, and the band along the slanted bottom wall
    const b = MAP.bays; ctx.lineWidth = Math.max(1.5 * K, lw1); ctx.beginPath();
    for (let y = b.y0; y <= b.y1; y += b.step) { ctx.moveTo(b.x0, y); ctx.lineTo(b.x1, y); }
    ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x0, b.y1);
    if (MAP.band) {
      const { a: [ax, ay], b: [bx, by], depth, step } = MAP.band, L = U.dist(ax, ay, bx, by), ux = (bx - ax) / L, uy = (by - ay) / L;
      for (let t = 0; t <= L; t += step) { const x = ax + ux * t, y = ay + uy * t; ctx.moveTo(x, y); ctx.lineTo(x + uy * depth, y - ux * depth); }
      ctx.moveTo(ax + uy * depth, ay - ux * depth); ctx.lineTo(bx + uy * depth, by - ux * depth);
    }
    ctx.stroke();
    // buildings sit on top of the parking-bay lines
    for (const p of P.buildings) { ctx.fillStyle = COL.bldg; ctx.fill(p); ctx.lineWidth = Math.max(0.6 * K, lw1 * 2); ctx.strokeStyle = COL.ink; ctx.stroke(p); }
    drawRoofs(ctx, lw1);
    ctx.strokeStyle = white;
    // zebra crossings: stripes along the road, spread across it
    for (const [x, y, hd, half] of MAP.zebras) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.fillStyle = white;
      for (let k = -half + 3 * K; k < half - 3 * K; k += 10 * K) ctx.fillRect(-14 * K, k, 28 * K, 5 * K);
      ctx.restore();
    }
    // floor arrows
    for (const [x, y, hd, type] of MAP.arrows) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((hd * Math.PI) / 180); ctx.scale(ARROW * K, ARROW * K);
      floorArrow(ctx, type || 'S', white);
      ctx.restore();
    }
    if (bare) return;
    drawChips(ctx);
    // cones closing off part of the map
    for (const [x1, y1, x2, y2] of MAP.cones || []) {
      const L = U.dist(x1, y1, x2, y2), n = Math.max(1, Math.round(L / (12 * K)));
      for (let i = 0; i <= n; i++) {
        const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n;
        ui.cone(ctx, x, y, 3.96 * K);   // the courses' cone, 10% bigger than before (owner's request)
      }
    }
    drawProps(ctx);

    // yellow box with its X
    ctx.strokeStyle = '#f2c230'; ctx.lineCap = 'butt';
    for (const [x0, y0, x1, y1] of [BOXPX, ...(MAP.boxes || [])]) {   // the junction's box, then the paint-only ones (MAP.boxes)
      const i = (BOXPX[0] === x0 ? 3 : 1.5) * K;
      ctx.lineWidth = (BOXPX[0] === x0 ? 4 : 2.1) * K;   // the paint-only boxes 30% thinner (owner's request)
      ctx.strokeRect(x0 + i, y0 + i, x1 - x0 - 2 * i, y1 - y0 - 2 * i);
      ctx.beginPath(); ctx.moveTo(x0 + i, y0 + i); ctx.lineTo(x1 - i, y1 - i); ctx.moveTo(x1 - i, y0 + i); ctx.lineTo(x0 + i, y1 - i); ctx.stroke();
    }

    // traffic light heads at the box corners (north–south pair, east–west pair)
    const head = (x, y, axis, rot) => {
      const col = lightAt(s.lightT, axis);
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(2.34 * K, 2.34 * K);   // 90% of the first size (owner's request)
      // the head lies along its road, red nearest the junction, and a short pole sticks out of its short green end, towards the riders it is for (owner's request)
      ctx.lineCap = 'round'; ctx.strokeStyle = '#1b1d22'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 7.6); ctx.stroke();
      ctx.strokeStyle = '#aab0bb'; ctx.lineWidth = 0.75; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 7.6); ctx.stroke();
      ui.rr(ctx, -1.8, -4.6, 3.6, 9.2, 1); ctx.fillStyle = '#1b1d22'; ctx.fill();
      [['r', '#ff3b30', -1], ['a', '#ffb31a', 0], ['g', '#2fd35a', 1]].forEach(([k, c, i]) => { ctx.beginPath(); ctx.arc(0, i * 2.9, 1.2, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
      ctx.restore();
    };
    for (const [x, y, axis, rot] of headSpots()) head(x, y, axis, rot);

    // START / END area markings, from the owner's sketch (in place of the old 3.2 m parking bay): a long rounded box round
    // START, a round target split by a cross above and below the START dot, and a line across the pad under the box
    const sx = START.x / M - 15 * K, sy = START.y / M - 30 * K;   // 1.5 m west and 3 m north of START (owner's request)
    ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.5 * K; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    ui.rr(ctx, sx - 32 * K, sy - 68 * K, 64 * K, 149 * K, 10 * K); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 36 * K, sy + 96 * K); ctx.lineTo(sx + 36 * K, sy + 96 * K); ctx.stroke();
    const target = (cy) => {   // four quarter discs with a cross-shaped gap between them
      const r = 19 * K, g = 5 * K;   // g: half the cross gap (1 m of road between the quarters; owner asked for it wider)
      for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const ox = sx + qx * g, oy = cy + qy * g;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + qx * (r - g), oy);
        ctx.arc(ox, oy, r - g, qx > 0 ? 0 : Math.PI, qy > 0 ? Math.PI / 2 : -Math.PI / 2, (qx > 0) === (qy < 0));
        ctx.closePath(); ctx.fill();
      }
    };
    target(sy - 30 * K); target(sy + 32 * K);
    drawBushes(ctx, lw1);
  }

  CircuitScene.prototype.drawHUD = function (ctx, nxt) {
    const W = LR.W, H = LR.H, s = this.s;
    ui.topBar(ctx, '🗺', s.mode === 'test' ? 'TP Test' : 'Self Practice', '');   // the right side holds the hint; speed is on the dash

    // minimap (the traced map, scaled down)
    const mm = this.mini, ms = mm.w / (MAP.view[2] - MAP.view[0]);
    const MX = (x) => mm.x + (x / M - MAP.view[0]) * ms, MY = (y) => mm.y + (y / M - MAP.view[1]) * ms;
    ui.rr(ctx, mm.x - 4, mm.y - 4, mm.w + 8, mm.h + 8, 10); ctx.fillStyle = 'rgba(30,42,58,0.85)'; ctx.fill();
    ctx.drawImage(MINI, mm.x, mm.y, mm.w, mm.h);
    for (const id of LR.order) {
      const st = STATIONS[id]; if (!st) continue;
      ctx.beginPath(); ctx.arc(MX(st.x), MY(st.y), id === nxt ? 4 : 2.6, 0, 7);
      ctx.fillStyle = s.done[id] ? '#3fbf5f' : id === nxt ? '#ffd84d' : '#fff'; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = ui.INK; ctx.stroke();
    }
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.strokeRect(MX(START.x) - 2.5, MY(START.y) - 2.5, 5, 5);
    ctx.beginPath(); ctx.arc(MX(s.x), MY(s.y), 3.6, 0, 7); ctx.fillStyle = '#ff3b30'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();

    // traffic light ahead (when near the junction)
    const dj = U.dist(s.x, s.y, J[0], J[1]);
    if (dj < 22 && !this.inBox) {
      const axis = Math.abs(Math.cos(s.h)) > Math.abs(Math.sin(s.h)) ? 'ew' : 'ns', col = lightAt(s.lightT, axis);
      const x = 12, y = LR.safeTop + (nxt ? 124 : 64);
      ui.rr(ctx, x, y, 34, 88, 10); ctx.fillStyle = '#1b1d22'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
      [['r', '#ff3b30'], ['a', '#ffb31a'], ['g', '#2fd35a']].forEach(([k, c], i) => { ctx.beginPath(); ctx.arc(x + 17, y + 16 + i * 28, 10, 0, 7); ctx.fillStyle = col === k ? c : '#3a3d44'; ctx.fill(); });
    }

    // where to go (test): the pill only; the owner had the middle arrow removed
    if (nxt) {
      const tx = nxt === 'end' ? START.x : STATIONS[nxt].x, ty = nxt === 'end' ? START.y : STATIONS[nxt].y;
      const d = Math.round(this.guideDist != null ? this.guideDist : U.dist(s.x, s.y, tx, ty));   // along the drawn route when there is one, else straight-line
      const label = nxt === 'end' ? 'Back to START' : `Next: ${LR.games[nxt].title}`;
      ctx.font = `800 14px ${ui.FONT}`;
      const txt = `${label} · ${d} m`, tw = Math.min(W - this.mini.w - 40, ctx.measureText(txt).width + 22);
      ui.rr(ctx, 10, LR.safeTop + 62, tw, 28, 14); ctx.fillStyle = 'rgba(255,248,231,0.95)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.INK; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(10, LR.safeTop + 62, tw, 28); ctx.clip();
      ui.plain(ctx, txt, 21, LR.safeTop + 77, 14, ui.INK, 'left', 800); ctx.restore();
      if (s.mode === 'test') ui.text(ctx, `Demerits ${s.dem}`, 12, LR.safeTop + 106, 15, '#fff', 'left');
    }

    this.drawMapBtn(ctx, '🗺 Whole map');

    // controls: PUSH (walk it back), BRAKE (left) and THROTTLE slider (right)
    const pb = this.pb;
    ui.rr(ctx, pb.x, pb.y, pb.w, pb.h, 18); ctx.fillStyle = this.pushOn ? '#5b6472' : '#8792a2'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.plain(ctx, '◀ PUSH', pb.x + pb.w / 2, pb.y + pb.h / 2 + 1, 14, '#fff', 'center', 800);
    const bb = this.bb;
    ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, 7); ctx.fillStyle = this.brakeOn ? '#c23a22' : '#ff5a3c'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
    ui.text(ctx, 'BRAKE', bb.x, bb.y, 17, '#fff');
    const t = this.track, th = t.y0 - t.y1, ky = t.y0 - th * s.c;
    ui.rr(ctx, t.x - 13, t.y1, 26, th, 13); ctx.fillStyle = 'rgba(255,248,231,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ui.INK; ctx.stroke();
    if (t.y0 - ky - 4 > 4) { ui.rr(ctx, t.x - 9, ky, 18, t.y0 - ky - 4, 9); ctx.fillStyle = '#3fbf5f'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(t.x, ky, 19, 0, 7); ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    ui.plain(ctx, 'THROTTLE', t.x, t.y1 - 16, 13, '#fff', 'center', 800);

    // ▶ play button (free ride, stopped on a marker)
    this.playBtn = null;
    if (this.play) {
      const g = LR.games[this.play], x = this.bb.x + this.bb.r + 12, w = this.track.x - 34 - x, h = 52, y = H - 24 - h;
      this.playBtn = { x, y, w, h };
      ui.rr(ctx, x, y + 5, w, h, 26); ctx.fillStyle = ui.INK; ctx.fill();
      ui.rr(ctx, x, y, w, h, 26); ctx.fillStyle = '#3fbf5f'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = ui.INK; ctx.stroke();
      ui.text(ctx, `▶ ${g.title}`, x + w / 2, y + h / 2 + 1, w < 190 ? 16 : 20, '#fff');
    }
    // hint: top right of the top bar, where the speed used to be (owner's request)
    const hint = this.msgT > 0 ? this.msg
      : s.finished ? '' : s.v < -0.05 ? 'Pushing the bike back'
      : s.v < 0.2 && s.c < 0.05 && !this.play ? 'THROTTLE ▲ · tilt to steer'
      : s.mode === 'free' && !this.play && s.v > 0.5 ? 'Ride onto a marker to play' : '';
    const sp = ui.topBarSpace;
    if (hint && sp) ui.fitRight(ctx, hint, sp.x0, sp.x1, sp.y);
    // digital dash, bottom centre between BRAKE and THROTTLE (lifted above the ▶ button when it shows)
    const l = this.bb.x + this.bb.r + 8, rgt = this.track.x - 32, dw = Math.round(Math.min(230, rgt - l) * 0.8), dh = Math.round(dw * 0.5);   // 20% smaller than first drawn (owner's request)
    const dy = (this.playBtn ? this.playBtn.y - 10 : H - 22) - dh;
    this.drawDash(ctx, (l + rgt) / 2 - dw / 2, dy, dw, dh);
  };

  // dash in the game's cartoon style (owner's request): yellow bezel with bulb shift lights and blinking turn arrows,
  // cream screen with the speed in big outlined numbers, a round gear badge, and a green-yellow-red rev bar
  CircuitScene.prototype.drawDash = function (ctx, x, y, w, h) {
    const s = this.s, k = w / 200, INK = ui.INK, kmh = Math.min(199, Math.round(Math.max(0, s.v) * 3.6)), push = s.v < -0.05;
    // gears 1-4 (no 5th on the circuit; owner's request): 1st to 3rd share the range below the class's top speed,
    // and 4th shows only once the bike is at that top speed (owner's request)
    const top = Math.max(36, (LR.P('circuit') || {}).vmax || VMAX * 3.6), span = top / 3;
    const gear = push ? 'R' : kmh < 1 ? 'N' : kmh >= Math.round(top) - 1 ? 4 : Math.min(3, 1 + Math.floor(kmh / span));
    const inGear = gear === 'N' || gear === 'R' ? 0 : gear === 4 ? 0.55 : (kmh - (gear - 1) * span) / span;
    const rpm = U.clamp(gear === 'N' || gear === 'R' ? 0.12 + s.c * 0.5 : 0.2 + inGear * 0.62 + s.c * 0.15, 0, 1);
    ctx.save();
    // LEAN hood on top of the dash (owner's request: the LEAN gauge built into the dash; Settings → Tilt guide hides it, tap it to zero the tilt)
    if (LR.settings.tiltGuide !== false) {
      const hx = x + w / 2, hy = y + 6 * k, hr = 54 * k;
      ctx.beginPath(); ctx.arc(hx, hy + 5, hr, Math.PI, 0); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(hx, hy, hr, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy, hr - 6 * k, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#fff8e7'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr - 7 * k, Math.PI, 0); ctx.closePath(); ctx.clip();
      ui.leanFace(ctx, hx, hy, hr - 13 * k, LR.input.tilt, 46, 25 * k);
      ctx.restore();
      const z = ui.zeroed();
      ui.text(ctx, z ? 'ZEROED!' : 'LEAN', hx, hy - hr - 9, 12, z ? '#3fbf5f' : '#fff');
      ui.tiltSpot(hx, hy - hr / 2, hr + 4);
    }
    // bezel, with a button-style drop shadow
    ui.rr(ctx, x, y + 5, w, h, 22 * k); ctx.fillStyle = INK; ctx.fill();
    ui.rr(ctx, x, y, w, h, 22 * k); ctx.fillStyle = '#ffd84d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    // bulb shift lights along the top
    const nB = 7, bx0 = x + w / 2 - ((nB - 1) * 15 * k) / 2;
    for (let i = 0; i < nB; i++) {
      const lit = rpm * nB > i + 0.3, col = i < 4 ? '#3fbf5f' : i < 6 ? '#ffb31a' : '#ff3b30';
      ctx.beginPath(); ctx.arc(bx0 + i * 15 * k, y + 10 * k, 4.6 * k, 0, 7); ctx.fillStyle = lit ? col : '#e8c23a'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    }
    // chunky turn arrows on the bezel sides, blinking while leaning
    const blink = Math.floor(LR.time * 3) % 2 === 0, lean = this.lean || 0;
    const arrow = (cx, dir, on) => {
      ctx.save(); ctx.translate(cx, y + 11 * k); ctx.scale(dir * k, k);
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(0, -8); ctx.lineTo(0, -4); ctx.lineTo(8, -4); ctx.lineTo(8, 4); ctx.lineTo(0, 4); ctx.lineTo(0, 8); ctx.closePath();
      ctx.fillStyle = on ? '#3fbf5f' : '#e8c23a'; ctx.fill(); ctx.lineWidth = 2 / k; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    };
    arrow(x + 20 * k, 1, lean < -0.35 && blink); arrow(x + w - 20 * k, -1, lean > 0.35 && blink);
    // cream screen
    const sx = x + 9 * k, sy = y + 21 * k, sw = w - 18 * k, sh = h - 29 * k;
    ui.rr(ctx, sx, sy, sw, sh, 14 * k); ctx.fillStyle = '#fff8e7'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    // speed: big outlined numbers + km/h
    const gx = sx + sw - 24 * k, cy = sy + sh * 0.4, mid = sx + (sw - 48 * k) / 2;
    ui.text(ctx, String(kmh), mid, cy, Math.max(26, 34 * k), '#fff');
    ui.plain(ctx, 'km/h', mid + 32 * k, cy + 6 * k, Math.max(9, 11 * k), INK, 'left', 800);
    // gear badge
    const gc = gear === 'N' ? '#3fbf5f' : gear === 'R' ? '#ff9f3c' : '#2f6fe0';
    ctx.beginPath(); ctx.arc(gx, cy, 15 * k, 0, 7); ctx.fillStyle = gc; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ui.text(ctx, String(gear), gx, cy + 1, Math.max(13, 19 * k), '#fff');
    ui.plain(ctx, 'GEAR', gx, cy + 22 * k, Math.max(7, 8 * k), INK, 'center', 800);
    // rev bar: a rounded pill that fills green, then yellow, then red
    const rx = sx + 10 * k, ry = sy + sh - 15 * k, rw = sw - 62 * k, rh = 9 * k;
    ui.rr(ctx, rx, ry, rw, rh, rh / 2); ctx.fillStyle = '#e9dfc7'; ctx.fill();
    if (rpm > 0.02) {
      ctx.save(); ui.rr(ctx, rx, ry, rw, rh, rh / 2); ctx.clip();
      const g = ctx.createLinearGradient(rx, 0, rx + rw, 0);
      g.addColorStop(0, '#3fbf5f'); g.addColorStop(0.6, '#ffd84d'); g.addColorStop(0.85, '#ff9f3c'); g.addColorStop(1, '#ff3b30');
      ctx.fillStyle = g; ctx.fillRect(rx, ry, rw * rpm, rh); ctx.restore();
    }
    ui.rr(ctx, rx, ry, rw, rh, rh / 2); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  };
})();
