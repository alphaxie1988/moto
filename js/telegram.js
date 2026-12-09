/* Telegram leaderboard (owner's request). When the game is opened from its card in a Telegram chat, the address carries a
   signed pass (#tg=...; index.html moves it into sessionStorage before anything else runs). After a TP Test the score goes
   to the relay in telegram/worker.js, which saves it with Telegram and returns that chat's top list.
   Off unless API is set and the game was opened from Telegram, so the normal site is untouched. */
(function () {
  const API = 'https://licence-rider-scores.licence-rider-scores.workers.dev';   // the Cloudflare Worker relay (telegram/worker.js); no slash at the end. '' switches the leaderboard off
  let pass = null;
  try { pass = sessionStorage.getItem('lr_tg'); } catch (e) { /* private mode */ }
  const call = (path, opts) => fetch(API + path, opts).then((r) => r.json()).catch(() => ({ ok: false, error: 'offline' }));
  LR.tg = {
    on: !!(API && pass),
    // One number for the chat's leaderboard, higher is better: a pass is worth 1000 x the class (2B 1, 2A 2, 2 3),
    // plus 10 per star, minus the demerit points. A failed test still scores its stars.
    score: (r) => Math.max(0, (r.pass ? 1000 * (LR.levelOrder.indexOf(r.level) + 1) : 0) + r.stars * 10 - r.demerits),
    submit: (score) => call('/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: pass, score }) }),
    scores: () => call('/scores?token=' + encodeURIComponent(pass)),
  };
})();
