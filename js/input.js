/* Input: gyro tilt (with calibration), multi-touch pointers, keyboard fallback */
(function () {
  const U = LR.util;
  const I = (LR.input = {
    tilt: 0,          // smoothed, calibrated left/right tilt in degrees (+ = right side down)
    gamma: null,      // raw device gamma
    offset: 0,
    hasGyro: false,
    permission: 'unknown',
    pointers: new Map(),
    keys: new Set(),
    keyTilt: 0,
    tiltMode: false,  // current game wants tilt (enables drag-to-tilt fallback when no gyro)
    dragTilt: 0,
    dragIgnore: null, // optional (pointer) => true for touches that are on a scene's own buttons, not a drag-to-tilt
  });

  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    I.gamma = e.gamma;
    I.hasGyro = true;
  });

  I.requestPermission = async function () {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        I.permission = await DeviceOrientationEvent.requestPermission();
      } else {
        I.permission = 'granted';
      }
    } catch (e) {
      I.permission = 'denied';
    }
  };

  // Player's tilt sensitivity from Settings → Calibrate tilt (1 = default). Their comfy lean maps to FULL_LEAN game degrees.
  I.FULL_LEAN = 30;
  I.gain = () => U.clamp(+LR.settings.tiltGain || 1, 0.5, 2.5);
  I.setComfyLean = (deg) => { LR.settings.tiltGain = deg ? +U.clamp(I.FULL_LEAN / deg, 0.5, 2.5).toFixed(2) : 1; LR.saveSettings(); };

  // zero the tilt at the phone's current angle (every course does this at GO)
  I.calibrate = function () {
    I.offset = I.gamma || 0;
    I.keyTilt = 0;
    I.tilt = 0;
  };

  I.update = function (dt) {
    let target = 0;
    if (I.hasGyro && I.gamma != null) target += (I.gamma - I.offset) * I.gain();

    const kd = (I.keys.has('ArrowRight') || I.keys.has('d') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('a') ? 1 : 0);
    I.keyTilt = kd ? U.clamp(I.keyTilt + kd * 70 * dt, -40, 40) : U.approach(I.keyTilt, 0, 50 * dt);
    if (I.tiltMode) target += I.keyTilt;

    // No gyro (desktop / denied): drag anywhere left-right to tilt
    I.dragTilt = 0;
    if (I.tiltMode && !I.hasGyro) {
      for (const p of I.pointers.values()) {
        if (I.dragIgnore && I.dragIgnore(p)) continue;
        I.dragTilt = U.clamp(((p.x - p.sx) / (LR.W * 0.32)) * 35, -45, 45);
        break;
      }
      target += I.dragTilt;
    }

    target = U.clamp(target, -75, 75);
    I.tilt += (target - I.tilt) * Math.min(1, dt * 14);
  };

  function local(e) {
    const r = LR.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  I.attach = function (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const { x, y } = local(e);
      // a tap on the LEAN gauge zeroes the tilt (owner's request); it is not passed on, so it is not a drag or a button press
      const g = LR.ui && LR.ui.tiltHit;
      if (g && LR.time - g.t < 0.25 && Math.hypot(x - g.x, y - g.y) < g.r) {
        I.calibrate(); LR.ui.tiltZeroT = LR.time; if (LR.audio) LR.audio.tick(); if (LR.vibrate) LR.vibrate(20);
        return;
      }
      const p = { id: e.pointerId, x, y, sx: x, sy: y, t0: LR.time };
      I.pointers.set(e.pointerId, p);
      if (LR.scene && LR.scene.pointer) LR.scene.pointer('down', p);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = I.pointers.get(e.pointerId);
      if (!p) return;
      const { x, y } = local(e);
      p.x = x; p.y = y;
      if (LR.scene && LR.scene.pointer) LR.scene.pointer('move', p);
    });
    const up = (e) => {
      const p = I.pointers.get(e.pointerId);
      if (!p) return;
      I.pointers.delete(e.pointerId);
      if (LR.scene && LR.scene.pointer) LR.scene.pointer(e.type === 'pointercancel' ? 'cancel' : 'up', p);
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      I.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('keyup', (e) => I.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    window.addEventListener('blur', () => I.keys.clear());
  };
})();
