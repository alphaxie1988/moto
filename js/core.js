/* Licence Rider — core: namespace, utils, canvas, main loop */
(function () {
  const LR = (window.LR = {
    games: {},
    baseOrder: ['slope', 'figure8', 'crank', 'plank', 'slalom', 'ebrake', 'bumpy'],   // default; a class can set its own `order` in levels.js (LR.order follows the current class)
    W: 390, H: 780, dpr: 1, time: 0, scene: null, safeTop: 0,
  });

  const U = (LR.util = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    smooth(e0, e1, x) { const t = U.clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); },
    deg: (d) => (d * Math.PI) / 180,
    approach: (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s)),
    dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
    randn() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    // distance from point to segment
    segDist(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
      t = U.clamp(t, 0, 1);
      return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    },
  });

  LR.store = {
    get(k, d) { try { const v = localStorage.getItem('lr_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('lr_' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
  };
  LR.settings = Object.assign({ sound: true, haptics: true, tiltGain: 1, tiltGuide: true }, LR.store.get('settings', {}));
  LR.saveSettings = () => LR.store.set('settings', LR.settings);
  // weather: it rains on about one day in three, picked from the date so the whole day is the same (owner's request).
  // Wet roads mean longer braking on the circuit and in the E-brake. `?rain=1` / `?rain=0` forces it for testing.
  LR.weather = { rain: false, night: false };
  // night rides follow the player's own clock: 7 pm to 7 am is night (owner's request); looks only, no change to the riding.
  // `?night=1` / `?night=0` forces it. LR.setNight() re-reads the clock (called at boot and whenever the menu opens).
  LR.isNight = (d) => { const h = d.getHours(); return h >= 19 || h < 7; };
  // The player can also pick them in Settings (owner's request): LR.settings.rain = 'auto' | 'dry' | 'wet' and
  // LR.settings.daytime = 'auto' | 'day' | 'night'. Order: the address (`?rain=`, `?night=`), then Settings, then the date and clock.
  LR.setNight = () => {
    const w = LR.weather, st = LR.settings, now = new Date();
    w.night = w.nightForced != null ? w.nightForced : st.daytime === 'night' ? true : st.daytime === 'day' ? false : LR.isNight(now);
    w.rain = w.rainForced != null ? w.rainForced : st.rain === 'wet' ? true : st.rain === 'dry' ? false : LR.rainyDay(now);
    // the screens show it (owner's request): a night sky behind them at night (css body.night), an umbrella for the coach in the rain
    if (document.body) { document.body.classList.toggle('night', w.night); document.body.classList.toggle('rain', w.rain); }
  };
  LR.rainyDay = (d) => { const n = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(); let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return ((h >>> 0) % 3) === 0; };

  // Buzz. iPhone Safari has no navigator.vibrate, but toggling a hidden switch (<input type="checkbox" switch>) gives a
  // haptic tick on iOS 18+, so there each buzz of a pattern becomes one tick. Best effort: iOS may skip ticks outside a tap.
  let hapLabel = null;
  const iosTick = () => {
    if (!hapLabel) {
      const inp = document.createElement('input'), lab = document.createElement('label');
      inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.id = 'lr-haptic'; lab.htmlFor = 'lr-haptic';
      for (const el of [inp, lab]) el.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.append(inp, lab); hapLabel = lab;
    }
    hapLabel.click();
  };
  LR.vibrate = (p) => {
    if (!LR.settings.haptics) return;
    try {
      if (navigator.vibrate) { navigator.vibrate(p); return; }
      let t = 0;
      (Array.isArray(p) ? p : [p]).forEach((d, i) => { if (i % 2 === 0) (t ? setTimeout(iosTick, t) : iosTick()); t += d; });
    } catch (e) { /* unsupported */ }
  };

  let canvas, ctx, last = 0;

  function resize() {
    LR.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    LR.W = window.innerWidth;
    LR.H = window.innerHeight;
    canvas.width = Math.round(LR.W * LR.dpr);
    canvas.height = Math.round(LR.H * LR.dpr);
    canvas.style.width = LR.W + 'px';
    canvas.style.height = LR.H + 'px';
    const probe = document.getElementById('safe-probe');
    LR.safeTop = probe ? parseFloat(getComputedStyle(probe).paddingTop) || 0 : 0;
    if (LR.scene && LR.scene.resize) LR.scene.resize();
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    LR.time += dt;
    LR.input.update(dt);
    ctx.setTransform(LR.dpr, 0, 0, LR.dpr, 0, 0);
    if (LR.scene) LR.scene.update(dt);
    if (LR.scene) {                 // update may have switched scenes (e.g. the map launching a course)
      LR.scene.draw(ctx);
      if (LR.weather.rain && LR.ui && LR.ui.rain) LR.ui.rain(ctx);
    } else {
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(0, 0, LR.W, LR.H);
    }
    requestAnimationFrame(loop);
  }

  LR.setScene = (s) => { LR.scene = s; if (s && s.resize) s.resize(); };

  LR.init = function () {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    LR.canvas = canvas;
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
    LR.input.attach(canvas);
    requestAnimationFrame((t) => { last = t; loop(t); });
  };
})();
