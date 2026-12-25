/* Licence classes (difficulty), bike per class, and progress/unlocks in localStorage. */
(function () {
  const L = (LR.levels = {
    '2B': {
      id: '2B', short: '2B', name: 'Class 2B', diff: 'Easy', bike: 'GSX-S150', cc: '147 cc', color: '#3fbf5f',
      order: ['figure8', 'crank', 'slope', 'plank', 'slalom', 'ebrake'],   // owner's order for 2B; no Bumpy Road in this class
      p: {
        slope: { theta: 11, stall: 3.4 },
        figure8: { lane: 2.0, speed: 2.3, slack: 1.0 },   // was 1.3: test clock 1.3x faster (owner's request)
        crank: { L: 1.335, lane: 2.5, speed: 1.5, slack: 1.0 },   // was 1.3: the test clock runs 1.3x faster (owner's request)
        plank: { fall: 2.5, dizzy: 0.7, speed: 1.3 },
        slalom: { gap: 3.4, half: 0.3, speed: 2.0 },
        ebrake: { vmin: 33, vmax: 38, yellow: 13, red: 16.5 },
        circuit: { vmax: 38 },   // Circuit Map top speed at full throttle, km/h (owner's request)
      },
    },
    '2A': {
      id: '2A', short: '2A', name: 'Class 2A', diff: 'Medium', bike: 'MT-03', cc: '321 cc', color: '#ff9f1a',
      p: {
        slope: { theta: 13, stall: 3.4 },
        figure8: { lane: 1.8, speed: 2.6, slack: 1.0 },   // was 1.2: test clock 1.2x faster (1.3x would time out a clean line)
        crank: { L: 1.38, lane: 2.3, speed: 1.6, slack: 0.95 },   // was 1.2: faster test clock, a clean line reads ~5.2 s (owner's request)
        plank: { fall: 2.8, dizzy: 0.8, speed: 1.5 },
        slalom: { gap: 3.0, half: 0.32, speed: 2.45 },
        ebrake: { vmin: 38, vmax: 44, yellow: 16, red: 19 },
        circuit: { vmax: 44 },   // Circuit Map top speed at full throttle, km/h (owner's request)
        bumpy: { rim: 16, bump: 1.0, kick: 0.4 },
      },
    },
    '2': {
      id: '2', short: '2', name: 'Class 2', diff: 'Hard', bike: 'MT-07', cc: '689 cc', color: '#ff4b3a',
      order: ['handling', 'slope', 'figure8', 'crank', 'plank', 'slalom', 'ebrake', 'bumpy'],   // owner: Class 2 adds Bike Handling before the Slope
      p: {
        handling: { grip: 8.6, safe: 1.3, lane: 0.75, zone: 0.14 },
        slope: { theta: 15, stall: 4.0 },
        figure8: { lane: 1.6, speed: 2.9, slack: 0.98 },   // was 1.12: test clock ~1.14x faster (1.3x would time out a clean line)
        crank: { L: 1.4, lane: 2.1, speed: 1.8, slack: 0.93 },   // was 1.12: faster test clock, a clean line reads ~5.4 s (owner's request)
        plank: { fall: 3.2, dizzy: 1.0, speed: 1.65 },
        slalom: { gap: 2.7, half: 0.36, speed: 2.3 },
        ebrake: { vmin: 45, vmax: 50, yellow: 20, red: 22.5 },
        circuit: { vmax: 50 },   // Circuit Map top speed at full throttle, km/h (owner's request)
        bumpy: { rim: 15, bump: 1.1, kick: 0.45 },
      },
    },
  });
  LR.levelOrder = ['2B', '2A', '2'];
  LR.level = L[LR.settings.level] ? LR.settings.level : '2B';
  LR.lvl = () => L[LR.level];
  LR.P = (game) => L[LR.level].p[game];
  // course list per class (a class may leave courses out or reorder them); LR.order = the current class's list
  LR.orderFor = (lv) => (L[lv] && L[lv].order) || LR.baseOrder;
  Object.defineProperty(LR, 'order', { get: () => LR.orderFor(LR.level) });
  LR.num = (id) => LR.order.indexOf(id) + 1;                 // course number shown to the player in the current class

  // one-time migration: stars from before classes existed count toward Class 2B
  const old = LR.store.get('best', null);
  if (old && !LR.store.get('best_2B', null)) LR.store.set('best_2B', old);

  // testing: `?unlock` in the address opens every class and every helmet sticker for that visit; nothing is saved (owner's request)
  const UNLOCK_ALL = typeof location !== 'undefined' && /[?&]unlock\b/.test(location.search || '');
  const prog = (LR.progress = {
    best: (lv) => LR.store.get('best_' + lv, {}),
    record(lv, id, stars) {
      const b = prog.best(lv);
      if ((stars || 0) > (b[id] || 0)) { b[id] = stars; LR.store.set('best_' + lv, b); }
    },
    total: (lv) => { const b = prog.best(lv); return LR.orderFor(lv).reduce((s, id) => s + (b[id] || 0), 0); },
    perfect: (lv) => { const b = prog.best(lv); return LR.orderFor(lv).every((id) => b[id] === 3); },
    max: (lv) => LR.orderFor(lv).length * 3,
    // the TP Test opens once every course of the class has at least ★ (owner's request); `?unlock` opens it too
    testReady: (lv) => { const b = prog.best(lv); return UNLOCK_ALL || LR.orderFor(lv).every((id) => (b[id] || 0) >= 1); },
    starless: (lv) => { const b = prog.best(lv); return LR.orderFor(lv).filter((id) => !(b[id] >= 1)).length; },
    passed: (lv) => !!LR.store.get('passed_' + lv, false),       // ever passed this class's full test
    markPassed: (lv) => LR.store.set('passed_' + lv, true),
    cleared: (lv) => prog.perfect(lv) || prog.passed(lv),          // either route unlocks the next class
    unlocked(lv) {
      const i = LR.levelOrder.indexOf(lv);
      return UNLOCK_ALL || i <= 0 || prog.cleared(LR.levelOrder[i - 1]);
    },
    allPerfect: () => LR.levelOrder.every((lv) => prog.perfect(lv)),
    maxAll: () => LR.levelOrder.reduce((s, lv) => s + prog.max(lv), 0),   // stars across all classes
    allPassed: () => LR.levelOrder.every((lv) => prog.passed(lv)),
    licenceEarned: () => prog.allPassed(),   // the licence card: only by passing every class's TP Test; stars alone don't earn it (owner's request)
    goldLicence: () => prog.allPassed() && prog.allPerfect(),   // the card turns gold with ★★★ on every course as well
    next: (lv) => LR.levelOrder[LR.levelOrder.indexOf(lv) + 1],
    // helmet stickers and the milestone each one is earned for (owner's request)
    stickers: () => [
      { id: 'star', name: 'Star', how: 'get ★★★ on any course', got: LR.levelOrder.some((lv) => Object.values(prog.best(lv)).some((n) => n === 3)) },
      { id: 'bolt', name: 'Lightning', how: 'pass a TP Test', got: LR.levelOrder.some((lv) => prog.passed(lv)) },
      { id: 'heart', name: 'Heart', how: 'pass a TP Test with 0 demerit points', got: !!LR.store.get('cleanTest', false) },
      { id: 'flame', name: 'Flame', how: 'get ★★★ on every course of one class', got: LR.levelOrder.some((lv) => prog.perfect(lv)) },
      { id: 'crown', name: 'Crown', how: 'earn your riding licence', got: prog.licenceEarned() },
      { id: 'flag', name: 'Chequered flag', how: 'earn the golden licence', got: prog.goldLicence() },
    ].map((k) => (UNLOCK_ALL ? Object.assign(k, { got: true }) : k)),
    // stickers earned since the player was last told about them
    newStickers() {
      if (UNLOCK_ALL) return [];   // a test visit must not mark stickers as announced
      const seen = LR.store.get('stickersSeen', []), fresh = prog.stickers().filter((s) => s.got && !seen.includes(s.id));
      if (fresh.length) LR.store.set('stickersSeen', seen.concat(fresh.map((s) => s.id)));
      return fresh;
    },
    // wipe stars, passed tests, unlocks and last results (keeps sound/buzz settings and the licence name)
    reset() {
      try {
        const keep = ['lr_settings', 'lr_riderName'];
        Object.keys(localStorage).filter((k) => k.startsWith('lr_') && !keep.includes(k)).forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* storage blocked */ }
      LR.level = '2B'; LR.settings.level = '2B'; delete LR.settings.sticker; LR.saveSettings();   // stickers are earned again
      if (LR.bike && LR.bike.setModel) LR.bike.setModel(L['2B'].bike);
    },
  });

  LR.setLevel = function (lv) {
    if (!L[lv] || !prog.unlocked(lv)) return false;
    LR.level = lv; LR.settings.level = lv; LR.saveSettings();
    if (LR.bike && LR.bike.setModel) LR.bike.setModel(L[lv].bike);
    return true;
  };
  if (!prog.unlocked(LR.level)) LR.level = '2B';
})();
