/* Tiny WebAudio sound kit: blips, jingles and an engine drone */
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

  // Wind gust: filtered noise swooshing across the stereo field from the gust's side
  let noiseBuf = null;
  A.wind = function (dir = 1, strength = 1) {
    if (!ok()) return;
    const c = A.ctx, t = c.currentTime, dur = 1.1;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.exponentialRampToValueAtTime(1300, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * Math.min(1.5, strength), t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.setValueAtTime(-dir * 0.8, t);
      pan.pan.linearRampToValueAtTime(dir * 0.8, t + dur);
      g.connect(pan); out = pan;
    }
    src.connect(bp); bp.connect(g); out.connect(A.master);
    src.start(t); src.stop(t + dur + 0.05);
  };

  // Engine drone: two detuned saws through a lowpass
  A.engineStart = function () {
    if (!ok() || A.eng) return;
    const c = A.ctx;
    const g = c.createGain(); g.gain.value = 0;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
    const o1 = c.createOscillator(); o1.type = 'sawtooth';
    const o2 = c.createOscillator(); o2.type = 'square';
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(A.master);
    o1.start(); o2.start();
    A.eng = { g, f, o1, o2 };
    A.engineSet(1400, 0.08);
  };
  A.engineSet = function (rpm, vol = 0.08) {
    if (!A.eng) return;
    const t = A.ctx.currentTime;
    const hz = Math.max(20, rpm / 60) * 2;
    A.eng.o1.frequency.setTargetAtTime(hz, t, 0.05);
    A.eng.o2.frequency.setTargetAtTime(hz * 0.5 * 1.01, t, 0.05);
    A.eng.f.frequency.setTargetAtTime(300 + rpm * 0.15, t, 0.05);
    A.eng.g.gain.setTargetAtTime(LR.settings.sound ? vol : 0, t, 0.05);
  };
  A.engineStop = function () {
    if (!A.eng) return;
    const e = A.eng; A.eng = null;
    const t = A.ctx.currentTime;
    e.g.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (err) { /* already stopped */ } }, 400);
  };
})();
