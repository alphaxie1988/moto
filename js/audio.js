/* Tiny WebAudio sound kit: blips, jingles, a dizzy-spell warble and a synthesized engine (firing order per bike model) */
(function () {
  const A = (LR.audio = { ctx: null, master: null, eng: null });

  A.init = function () {
    try {
      if (!A.ctx) {
        A.ctx = new (window.AudioContext || window.webkitAudioContext)();
        A.master = A.ctx.createGain();
        A.master.gain.value = 0.45;
        A.master.connect(A.ctx.destination);
      }
      if (A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) { A.ctx = null; }
  };

  const ok = () => A.ctx && LR.settings.sound;

  A.tone = function (freq, dur = 0.15, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    if (!ok()) return;
    const t = A.ctx.currentTime + delay;
    const o = A.ctx.createOscillator();
    const g = A.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.05);
  };

  A.tick = () => A.tone(880, 0.06, 'square', 0.12);
  A.count = () => A.tone(660, 0.12, 'square', 0.18);
  A.go = () => { A.tone(990, 0.25, 'square', 0.2); A.tone(1320, 0.3, 'triangle', 0.15, null, 0.05); };
  A.good = () => { A.tone(784, 0.1, 'triangle', 0.25); A.tone(1175, 0.18, 'triangle', 0.25, null, 0.08); };
  A.bad = () => A.tone(220, 0.3, 'sawtooth', 0.18, 110);
  A.bonk = () => A.tone(330, 0.12, 'square', 0.18, 180);
  A.splash = () => A.tone(500, 0.12, 'sine', 0.15, 1400);
  A.star = (i) => A.tone(880 * Math.pow(1.26, i), 0.18, 'triangle', 0.25);
  A.fanfare = () => [523, 659, 784, 1046].forEach((f, i) => A.tone(f, 0.22, 'triangle', 0.25, null, i * 0.12));
  A.sad = () => [392, 349, 311, 262].forEach((f, i) => A.tone(f, 0.28, 'triangle', 0.2, null, i * 0.18));

  // Dizzy spell: a woozy warble that sinks in pitch and swims from ear to ear, starting on the side the rider sways to
  A.dizzy = function (dir = 1, strength = 1) {
    if (!ok()) return;
    const c = A.ctx, t = c.currentTime, dur = 1.3;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * Math.min(1.4, 0.5 + strength * 0.6), t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = c.createOscillator(), depth = c.createGain();
    lfo.frequency.setValueAtTime(9, t); lfo.frequency.linearRampToValueAtTime(4, t + dur);
    depth.gain.value = 26; lfo.connect(depth);
    for (const [f, type] of [[620, 'sine'], [627, 'triangle']]) {   // two slightly detuned voices beat against each other
      const o = c.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.5, t + dur);
      depth.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
    lfo.start(t); lfo.stop(t + dur + 0.05);
    let out = g;
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.setValueAtTime(dir * 0.8, t);
      pan.pan.linearRampToValueAtTime(-dir * 0.8, t + dur * 0.5);
      pan.pan.linearRampToValueAtTime(dir * 0.5, t + dur);
      g.connect(pan); out = pan;
    }
    out.connect(A.master);
  };

  /* ---------- Engine: synthesized exhaust pulses with each bike's real firing order ---------- */
  // fires: crank angles (0–720° = one 4-stroke cycle) where a cylinder fires. The uneven 270° twin gives the MT-07 its lumpy beat.
  // rpmK maps the games' generic rpm to each engine's range. res = exhaust resonance (kept 300–600 Hz so phone speakers can play it).
  const ENGINES = {
    'GSX-S150': { fires: [0], rpmK: 1.75, drive: 3.4, res: 560, rasp: 0.55, tone: 1.0 },          // 147 cc single: buzzy, revvy
    'MT-03': { fires: [0, 180], rpmK: 1.35, drive: 2.8, res: 430, rasp: 0.45, tone: 0.9 },     // 321 cc 180° parallel twin: smooth snarl
    'MT-07': { fires: [0, 270], rpmK: 0.95, drive: 3.2, res: 330, rasp: 0.6, tone: 0.8 },      // 689 cc 270° crossplane twin: lumpy rumble
  };
  const waves = {};
  function pulseWave(spec) {
    const key = spec.fires.join(',');
    if (waves[key]) return waves[key];
    // one cycle in the time domain: a sharp bang per firing + a softer pressure rebound, then Fourier → PeriodicWave
    const M = 1024, N = 64, x = new Float32Array(M);
    for (let m = 0; m < M; m++) {
      let v = 0;
      for (const deg of spec.fires) {
        let d = m / M - deg / 720; d -= Math.round(d);
        v += Math.exp(-((d / 0.028) ** 2)) - 0.55 * Math.exp(-(((d - 0.06) / 0.05) ** 2));
      }
      x[m] = v;
    }
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) {
      let a = 0, b = 0;
      for (let m = 0; m < M; m++) { const ph = (2 * Math.PI * n * m) / M; a += x[m] * Math.cos(ph); b += x[m] * Math.sin(ph); }
      re[n] = (2 * a) / M; im[n] = (2 * b) / M;
    }
    return (waves[key] = A.ctx.createPeriodicWave(re, im));
  }
  function driveCurve(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  }
  let noise = null;
  function getNoise() {
    if (!noise) {
      const c = A.ctx; noise = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noise;
  }

  // Every bike's engine, on top of the per-course volumes. The owner asked for louder engines twice: 1.8 was still very
  // soft on a phone, because most of an engine's energy sits below what a phone speaker can play. So besides the level,
  // a presence boost lifts the 500-1500 Hz harmonics a small speaker does reproduce, and a limiter keeps it from clipping.
  const ENGINE_LOUD = 3.4;
  function engineBus() {
    if (!A.engBus) {
      const c = A.ctx, comp = c.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 8; comp.attack.value = 0.004; comp.release.value = 0.16;
      const makeup = c.createGain(); makeup.gain.value = 1.6;   // the limiter leaves headroom: use it
      comp.connect(makeup); makeup.connect(A.master); A.engBus = comp;
    }
    return A.engBus;
  }
  A.engineStart = function () {
    if (!ok() || A.eng) return;
    const c = A.ctx, t = c.currentTime;
    const spec = ENGINES[LR.bike && LR.bike.model] || ENGINES['MT-03'];
    const out = c.createGain(); out.gain.value = 0;
    // combustion pulses → grit → exhaust resonance → muffler lowpass
    const pulse = c.createOscillator(); pulse.setPeriodicWave(pulseWave(spec));
    const pre = c.createGain(); pre.gain.value = 0.8;
    const shaper = c.createWaveShaper(); shaper.curve = driveCurve(spec.drive); shaper.oversample = '2x';
    const res = c.createBiquadFilter(); res.type = 'peaking'; res.frequency.value = spec.res; res.Q.value = 1.3; res.gain.value = 9;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.value = 900;
    const body = c.createGain(); body.gain.value = spec.tone;
    const phone = c.createBiquadFilter(); phone.type = 'peaking'; phone.frequency.value = 850; phone.Q.value = 0.6; phone.gain.value = 9;   // presence for small speakers
    pulse.connect(pre); pre.connect(shaper); shaper.connect(res); res.connect(lp); lp.connect(phone); phone.connect(body); body.connect(out);
    // exhaust rasp: noise that only sounds on each firing (gated by the pulse wave itself)
    const ns = c.createBufferSource(); ns.buffer = getNoise(); ns.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
    const gate = c.createGain(); gate.gain.value = 0;
    const depth = c.createGain(); depth.gain.value = 0.5;
    const rasp = c.createGain(); rasp.gain.value = spec.rasp * 0.4;
    pulse.connect(depth); depth.connect(gate.gain);
    ns.connect(bp); bp.connect(gate); gate.connect(rasp); rasp.connect(out);
    out.connect(engineBus());
    pulse.start(); ns.start();
    A.eng = { out, pulse, lp, rasp, ns, spec, rpm: 1400 * spec.rpmK, peak: 0, last: t, pop: 0, blipUntil: t + 0.7 };
    // start-up "vroom": quick blip of the throttle, then settle to idle
    const idle = (1400 * spec.rpmK) / 120;
    pulse.frequency.setValueAtTime(idle * 0.6, t);
    pulse.frequency.linearRampToValueAtTime(idle * 2.6, t + 0.22);
    pulse.frequency.setTargetAtTime(idle, t + 0.25, 0.15);
    lp.frequency.setValueAtTime(1100, t); lp.frequency.linearRampToValueAtTime(3600, t + 0.22); lp.frequency.setTargetAtTime(1500, t + 0.25, 0.15);
    out.gain.setTargetAtTime(LR.settings.sound ? 0.14 * ENGINE_LOUD : 0, t, 0.03);
  };

  A.engineSet = function (rpm, vol = 0.08) {
    const e = A.eng;
    if (!e) return;
    const c = A.ctx, t = c.currentTime, dt = Math.max(0.001, t - e.last), sp = e.spec;
    const r = Math.max(700, rpm) * sp.rpmK;
    if (t > e.blipUntil) {
      e.pulse.frequency.setTargetAtTime(r / 120, t, 0.05);
      e.lp.frequency.setTargetAtTime(Math.min(5600, 900 + r * 0.46), t, 0.06);   // a little brighter, so it carries on a phone
      e.out.gain.setTargetAtTime(LR.settings.sound ? vol * 1.7 * ENGINE_LOUD : 0, t, 0.05);
    }
    // more rasp when revving up (on the throttle), less when coasting
    const rising = r > e.rpm + 20 * dt * 60;
    e.rasp.gain.setTargetAtTime(sp.rasp * (rising ? 0.55 : 0.3) * Math.min(1.3, 0.5 + r / 6000), t, 0.08);
    // pops & crackles when the revs fall sharply from high (closing the throttle / hard braking)
    e.peak = Math.max(r, e.peak - 2500 * dt);
    if (e.peak > 2800 * sp.rpmK && e.peak - r > 1100 * sp.rpmK && t - e.pop > 1.1) { e.pop = t; A.crackle(); }
    e.rpm = r; e.last = t;
  };

  A.crackle = function () {
    if (!ok()) return;
    const c = A.ctx, t0 = c.currentTime, n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = t0 + 0.04 + Math.random() * 0.45;
      const src = c.createBufferSource(); src.buffer = getNoise();
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1500; f.Q.value = 1.2;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35 + Math.random() * 0.3, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.03);
      src.connect(f); f.connect(g); g.connect(A.master);
      src.start(t, Math.random()); src.stop(t + 0.08);
    }
  };

  // BRAKE pressed while moving (owner's request): a short brake-pad squeal with a little tyre scrub. k 0..1 = how fast the bike was going
  // Brake (owner asked for a nicer one than the first squeal): built like a real disc brake, in layers.
  // A soft pad clunk, the pads' hiss on the disc that falls in pitch as the bike slows, a low tyre scrub, and on hard
  // braking (k near 1) a gentle rounded squeal that swells late, not a piercing whistle. k = speed / top speed.
  A.brake = function (k = 1) {
    if (!ok()) return;
    k = Math.max(0.25, Math.min(1, k));
    const c = A.ctx, t = c.currentTime, dur = 0.4 + 0.5 * k;
    const out = c.createGain(); out.gain.value = 1.6; out.connect(A.master);
    const env = (g, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, d); };
    const noise = (type, freq, q, peak, a, d, sweepTo) => {
      const src = c.createBufferSource(); src.buffer = getNoise();
      const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
      const g = c.createGain(); env(g, peak, a, d);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.1);
    };
    noise('lowpass', 520, 1.2, 0.32, 0.006, 0.03);                           // the pads clamping: a soft "tk"
    noise('bandpass', 3800 * (0.8 + 0.4 * k), 1.4, 0.14 * k, 0.04, dur * 0.35, 1400);   // pads hissing on the disc, falling as it slows
    noise('lowpass', 260, 0.7, 0.18 * k, 0.05, dur * 0.3);                    // tyre scrub on the road
    if (k > 0.55) {                                                          // a soft squeal on hard stops only
      const f0 = 1500 + Math.random() * 250, sq = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
      vib.frequency.value = 7; vg.gain.value = 18; vib.connect(vg);
      sq.gain.setValueAtTime(0.0001, t); sq.gain.setValueAtTime(0.0001, t + 0.08);
      sq.gain.exponentialRampToValueAtTime(0.035 * (k - 0.4), t + dur * 0.5); sq.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      sq.connect(out);
      for (const [m, lv] of [[1, 1], [2.01, 0.25]]) {                        // a sine plus a faint overtone: rounded, not shrill
        const o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
        o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f0 * m * 0.86, t + dur);
        vg.connect(o.frequency); og.gain.value = lv; o.connect(og); og.connect(sq);
        o.start(t); o.stop(t + dur + 0.05);
      }
      vib.start(t); vib.stop(t + dur + 0.05);
    }
  };

  A.engineStop = function () {
    const e = A.eng;
    if (!e) return;
    A.eng = null;
    const t = A.ctx.currentTime;
    e.pulse.frequency.setTargetAtTime(Math.max(8, e.rpm / 120) * 0.35, t, 0.18); // spin down
    e.out.gain.setTargetAtTime(0, t, 0.12);
    setTimeout(() => { try { e.pulse.stop(); e.ns.stop(); e.out.disconnect(); } catch (err) { /* already stopped */ } }, 700);
  };
})();
