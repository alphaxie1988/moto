/* Licence Rider: Telegram leaderboard relay, for a Cloudflare Worker (free plan).
   Telegram keeps the scores itself (the Games platform); this worker only does what needs the bot's secret token:

   POST /webhook   updates from Telegram (set with setWebhook; checked against WEBHOOK_SECRET)
                   - /start or /play in a chat: posts the game card
                   - inline query (@yourbot in any chat): offers the game card
                   - "Play" pressed: opens the game with a signed pass in the address (#tg=...)
   POST /score     { token, score } from the game: saves the score for that player in that chat, returns the chat's top list
   GET  /scores    ?token=... : the chat's top list (both also return the global top 10 when the DB binding exists)

   Settings (wrangler.toml [vars], and `wrangler secret put` for the two secrets):
     BOT_TOKEN (secret)       the token BotFather gave you
     WEBHOOK_SECRET (secret)  any long random text; the same text goes into setWebhook's secret_token
     GAME_SHORT_NAME          the short name you gave the game in BotFather's /newgame
     GAME_URL                 where the game is, e.g. https://alphaxie1988.github.io/moto/
     ALLOW_ORIGIN             the game's origin, e.g. https://alphaxie1988.github.io

   The pass is { player, chat/message, time } signed with BOT_TOKEN, so the game page can't post a score for somebody
   else. It can't stop a player editing their own score in the browser: this is a leaderboard among friends. */

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const PASS_HOURS = 24, MAX_SCORE = 5000;   // the game's highest possible total (see js/telegram.js)

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
async function makePass(env, data) {
  const body = b64u(enc.encode(JSON.stringify(data)));
  return body + '.' + (await sign(env.BOT_TOKEN, body));
}
async function readPass(env, token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const want = await sign(env.BOT_TOKEN, body);
  if (want.length !== sig.length) return null;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return Date.now() - d.t < PASS_HOURS * 3600e3 ? d : null;
  } catch (e) { return null; }
}

async function tg(env, method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  return r.json();
}
// where the score lives: the game message in a chat, or an inline message
const place = (d) => (d.i ? { inline_message_id: d.i } : { chat_id: d.c, message_id: d.m });

async function topList(env, d) {
  const r = await tg(env, 'getGameHighScores', { user_id: d.u, ...place(d) });
  if (!r.ok) return [];
  return r.result.map((x) => ({ pos: x.position, name: x.user.first_name || 'Rider', score: x.score, me: x.user.id === d.u }));
}

/* Global high scores (owner's request). Telegram only keeps a table per chat, so the all-players table lives in a free
   Cloudflare D1 database bound as DB: one row per player with their best score and first name. Without the binding the
   relay works as before and returns no global list. */
let tableReady = false;
async function db(env) {
  if (!env.DB) return null;
  if (!tableReady) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS scores (uid INTEGER PRIMARY KEY, name TEXT, score INTEGER, at INTEGER)').run(); tableReady = true; }
  return env.DB;
}
async function saveGlobal(env, uid, name, score) {
  const d = await db(env); if (!d) return;
  await d.prepare('INSERT INTO scores (uid, name, score, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(uid) DO UPDATE SET name = excluded.name, score = excluded.score, at = excluded.at WHERE excluded.score > scores.score')
    .bind(uid, String(name || 'Rider').slice(0, 40), score, Date.now()).run();
}
async function globalList(env, uid) {
  const d = await db(env); if (!d) return null;
  const top = await d.prepare('SELECT uid, name, score FROM scores ORDER BY score DESC, at ASC LIMIT 10').all();
  const mine = await d.prepare('SELECT score FROM scores WHERE uid = ?1').bind(uid).first();
  const rank = mine ? (await d.prepare('SELECT COUNT(*) AS n FROM scores WHERE score > ?1').bind(mine.score).first()).n + 1 : null;
  return { top: (top.results || []).map((x, i) => ({ pos: i + 1, name: x.name, score: x.score, me: x.uid === uid })), rank, best: mine ? mine.score : null };
}

async function webhook(env, up) {
  const game = env.GAME_SHORT_NAME;
  if (up.message && /^\/(start|play)\b/.test(up.message.text || '')) {
    const r = await tg(env, 'sendGame', { chat_id: up.message.chat.id, game_short_name: game });
    // setup trouble (most often the short name not matching BotFather's): say so in the chat instead of staying silent
    if (!r.ok) await tg(env, 'sendMessage', { chat_id: up.message.chat.id, text: `Setup problem: could not post the game "${game}". Telegram says: ${r.description || 'unknown error'}` });
  } else if (up.inline_query) {
    await tg(env, 'answerInlineQuery', { inline_query_id: up.inline_query.id, results: [{ type: 'game', id: '1', game_short_name: game }] });
  } else if (up.callback_query) {
    const q = up.callback_query;
    if (q.game_short_name !== game) { await tg(env, 'answerCallbackQuery', { callback_query_id: q.id }); return; }
    const d = { u: q.from.id, n: String(q.from.first_name || 'Rider').slice(0, 40), t: Date.now() };   // the name is for the global table
    if (q.inline_message_id) d.i = q.inline_message_id; else if (q.message) { d.c = q.message.chat.id; d.m = q.message.message_id; }
    // the pass rides in the #fragment: browsers never send that part to any server
    await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, url: env.GAME_URL + '#tg=' + (await makePass(env, d)) });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { 'access-control-allow-origin': env.ALLOW_ORIGIN || '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === '/webhook' && req.method === 'POST') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
      try { await webhook(env, await req.json()); } catch (e) { /* answer 200 anyway, or Telegram keeps resending */ }
      return new Response('ok');
    }
    if (url.pathname === '/score' && req.method === 'POST') {
      let body; try { body = await req.json(); } catch (e) { return json({ ok: false, error: 'bad request' }, 400); }
      const d = await readPass(env, body.token);
      if (!d) return json({ ok: false, error: 'pass expired: open the game from Telegram again' }, 403);
      const score = Math.floor(Number(body.score));
      if (!(score >= 0 && score <= MAX_SCORE)) return json({ ok: false, error: 'bad score' }, 400);
      // The global table first, and on its own: it must not depend on Telegram's chat table accepting the score.
      let global = null, globalError = null;
      try { await saveGlobal(env, d.u, d.n, score); global = await globalList(env, d.u); } catch (e) { globalError = String((e && e.message) || e).slice(0, 200); }
      const r = await tg(env, 'setGameScore', { user_id: d.u, score, ...place(d) }).catch((e) => ({ ok: false, description: String(e) }));   // Telegram keeps the player's best: a lower score is refused
      const best = !r.ok && /BOT_SCORE_NOT_MODIFIED/.test(r.description || '');
      const chatError = !r.ok && !best ? r.description || 'telegram refused' : null;
      if (chatError && !global) return json({ ok: false, error: chatError, globalError }, 502);
      let scores = []; try { scores = await topList(env, d); } catch (e) { /* the chat's table is optional */ }
      return json({ ok: true, newBest: global ? global.best === score : r.ok, scores, global, globalError, chatError });
    }
    if (url.pathname === '/scores' && req.method === 'GET') {
      const d = await readPass(env, url.searchParams.get('token'));
      if (!d) return json({ ok: false, error: 'pass expired' }, 403);
      let global = null, globalError = null;
      try { global = await globalList(env, d.u); } catch (e) { globalError = String((e && e.message) || e).slice(0, 200); }
      let scores = []; try { scores = await topList(env, d); } catch (e) { /* the chat's table is optional */ }
      return json({ ok: true, scores, global, globalError });
    }
    // setup check, safe to open in a browser: is the bot token stored here valid, and which game is this relay for?
    if (url.pathname === '/health') {
      const me = await tg(env, 'getMe', {});
      return json({ bot_token_ok: !!me.ok, bot: me.ok ? '@' + me.result.username : null, telegram_says: me.ok ? null : me.description || null,
        webhook_secret_set: !!env.WEBHOOK_SECRET, global_scores_db: !!env.DB, game_short_name: env.GAME_SHORT_NAME, game_url: env.GAME_URL });
    }
    return new Response('Licence Rider leaderboard', { headers: cors });
  },
};
