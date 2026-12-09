# Telegram leaderboard for Licence Rider

Telegram's Games platform keeps a high-score table for every chat the game is shared in. The game itself stays on
GitHub Pages. This folder is the small relay that talks to Telegram with the bot's secret token. It runs on
Cloudflare Workers' free plan (100,000 requests a day) and stores nothing.

**High score:** a running total that goes up with every gain. Course stars share a pot per class (2B 400, 2A 500,
Class 2 600; about 22 / 24 / 25 a star), and each class's best passed TP Test is worth 1000 / 1200 / 1300 minus the
square of its demerit points. A failed test adds nothing itself. A perfect player has exactly 5000. It is sent whenever it rises.

## One-time setup

1. **Make the bot.** In Telegram, message `@BotFather`: `/newbot`, then follow the prompts. Keep the token it gives you secret.
2. **Make the game.** Still in BotFather: `/newgame`, choose the bot, give a title, a description and a 640×360 picture.
   When asked for the short name use `licencerider` (or change `GAME_SHORT_NAME` in `wrangler.toml` to match).
3. **Turn on inline mode** so the game can be shared into any chat: `/setinline`, choose the bot, any placeholder text.
4. **Deploy the relay.** Sign up free at cloudflare.com, then in this folder:
   ```bash
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put BOT_TOKEN        # paste the BotFather token
   npx wrangler secret put WEBHOOK_SECRET   # paste any long random text, and keep it for step 5
   ```
   `deploy` prints the relay's address, like `https://licence-rider-scores.<you>.workers.dev`.
5. **Point Telegram at the relay** (one line; put in your token, the address and the same random text):
   ```bash
   curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
     --form-string "url=https://licence-rider-scores.<you>.workers.dev/webhook" \
     --form-string "secret_token=<WEBHOOK_SECRET>" \
     --form-string 'allowed_updates=["message","inline_query","callback_query"]'
   ```
6. **Tell the game where the relay is.** Put the address in `API` at the top of `js/telegram.js`, bump the `?v=` in
   `index.html`, commit and push.

## Global high scores (optional)

Telegram keeps one table per chat. For a table across all players, give the relay a free Cloudflare D1 database:

```bash
npx wrangler d1 create licence-rider-scores   # answer "yes" when it offers to add it to wrangler.toml, with the binding name DB
npx wrangler deploy
```

If it doesn't offer, add this to `wrangler.toml` with the id it printed, then deploy:

```toml
[[d1_databases]]
binding = "DB"
database_name = "licence-rider-scores"
database_id = "<the id>"
```

`/health` then shows `"global_scores_db": true`. The table makes itself on first use. It stores each player's Telegram
user id, first name and best score, and nothing else. First names are shown to other players in the global list.

## If the bot stays silent

- Open `https://<your relay>/health` in a browser. `bot_token_ok` must be `true` and `game_short_name` must match BotFather's.
  If the token is wrong, run `npx wrangler secret put BOT_TOKEN` again.
- `curl -s "https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo"` shows Telegram's last delivery error. "403 Forbidden"
  means the webhook secret differs: run `npx wrangler secret put WEBHOOK_SECRET` and `setWebhook` again with the same text.
- If the short name is wrong, the bot now says so in the chat when you send `/play`.

## Playing

- Message the bot `/play`, or type `@yourbot` in any chat and pick the game, then press **Play**.
- Finish a TP Test: the result screen shows your Telegram score and the chat's top riders, and Telegram posts
  the high score in the chat.

## Telegram's rules for game pages

BotFather asks you to accept these when you create the game. How the game meets them when opened from Telegram:

| Rule | In the game |
|---|---|
| No ads or external links | There are none. The share text drops its site link when opened from Telegram. |
| No asking users to pay | Nothing is sold. |
| No spamming with collected data | Nothing is collected. |
| No passing Telegram data to third parties | Google Analytics is not loaded when opened from Telegram. The pass goes only to your own relay. |
| No cookies | The game sets none itself; the analytics tag (which does) is not loaded. Progress is kept in the browser's local storage, which is not a cookie. |

## Notes

- The pass in the address (`#tg=...`) names the player and the chat, is signed with the bot token and lasts 24 hours.
  `index.html` moves it out of the address into the tab's session storage before analytics runs.
- A player can still fake their own score from the browser console. That is true of every web game leaderboard;
  it is meant for friends.
- Never commit the bot token. It lives only in Cloudflare (`wrangler secret`).
