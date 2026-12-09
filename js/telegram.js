/* Telegram leaderboard (owner's request). When the game is opened from its card in a Telegram chat, the address carries a
   signed pass (#tg=...; index.html moves it into sessionStorage before anything else runs). After a TP Test the score goes
   to the relay in telegram/worker.js, which saves it with Telegram and returns that chat's top list.
   Off unless API is set and the game was opened from Telegram, so the normal site is untouched. */
(function () {
  const API = 'https://licence-rider-scores.licence-rider-scores.workers.dev';   // the Cloudflare Worker relay (telegram/worker.js); no slash at the end. '' switches the leaderboard off
  let pass = null;
  try { pass = sessionStorage.getItem('lr_tg'); } catch (e) { /* private mode */ }
  const call = (path, opts) => fetch(API + path, opts).then((r) => r.json()).catch(() => ({ ok: false, error: 'offline' }));
  /* Points. Everything counts once, the total can only go up, and a perfect player has exactly 5000 (owner's request):
       stars     each class's course stars share a pot: 400 in 2B, 500 in 2A, 600 in Class 2 (1500 in all). You hold the
                 share of the pot that matches your best stars, so with today's courses a star is worth about 22 / 24 / 25.
                 Pots, not a fixed price per star, so the maximum stays 5000 if a class gains or loses a course.
       TP Test   each class's best passed test: 1000 / 1200 / 1300 (3500 in all), minus the square of its demerit points
                 (1 -> 1, 5 -> 25, 10 -> 100, 18 -> 324). A failed test adds nothing itself; its stars still count above.
     Owner's tuning: the classes sit close together, and 18 demerits must hurt far more than 1.
     Checked before launch: a test's stars are not counted twice (they are already course stars) and the circuit riding is
     covered by its demerit points. The relay refuses anything above 5000. */
  const POT = { '2B': 400, '2A': 500, '2': 600 };
  const PASS = { '2B': 1000, '2A': 1200, '2': 1300 };
  const KEY = (lv) => 'tgTest4_' + lv;                                // "4": the fourth points system (older values are dropped)
  LR.tg = {
    on: !!(API && pass),
    MAX: 5000,
    // one TP Test's worth
    test: (r) => (r.pass ? Math.max(0, (PASS[r.level] || 0) - r.demerits * r.demerits) : 0),
    // remember the best TP Test of each class (called from the result screen)
    keepTest(level, value) { if (value > LR.store.get(KEY(level), 0)) LR.store.set(KEY(level), value); },
    stars: () => LR.levelOrder.reduce((sum, lv) => sum + Math.round(((POT[lv] || 0) * LR.progress.total(lv)) / (LR.orderFor(lv).length * 3)), 0),
    tests: () => LR.levelOrder.reduce((sum, lv) => sum + LR.store.get(KEY(lv), 0), 0),
    // the high score (owner's request: it goes up with every gain, not only after a TP Test)
    total: () => LR.tg.stars() + LR.tg.tests(),
    submit: (score) => call('/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: pass, score }) }),
    // send the total when it has gone up since the last time it was sent (always, with force); resolves to the relay's answer or null
    sync(force) {
      const t = LR.tg.total();
      if (!LR.tg.on || (!force && t <= LR.store.get('tgSent4', 0))) return Promise.resolve(null);
      return LR.tg.submit(t).then((r) => { if (r && r.ok) LR.store.set('tgSent4', t); return r; });
    },
    scores: () => call('/scores?token=' + encodeURIComponent(pass)),
  };
})();
