# Form → Telegram Worker

1. In Telegram, talk to @BotFather → `/newbot` → copy the token.
2. Send any message to your new bot, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`.
3. Deploy:
   ```
   npm i -g wrangler
   wrangler login
   cd worker
   # edit ALLOWED_ORIGIN in wrangler.toml to your real site URL
   wrangler secret put TELEGRAM_BOT_TOKEN
   wrangler secret put TELEGRAM_CHAT_ID
   wrangler deploy
   ```
4. Copy the URL Wrangler prints (`https://hamelsi-form.<sub>.workers.dev`) into
   `CONFIG.formEndpoint` in index.html.
