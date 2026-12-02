# Setup
- Copy paste discord bot token into the placeholder `token_placeholder` found in `docker-compose.yml`
- Rename `Config.java.default` to `Config.java`
- Run `docker-compose up --build`
- Ebic

# Banana Blackjack (Discord Activity)

A multiplayer blackjack table that opens inside Discord, from a text or voice channel. Up to 6 players per table,
everyone in the same activity shares the table, and bets come out of each player's `BANANA_CURRENT` in that server.

The page lives in `activity/` and the game server in `src/main/java/blackjack/`. The server starts inside the bot
process on port 3001 whenever `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` are set. `<blackjack` explains how to open it.

## Turning it on
1. In the [Developer Portal](https://discord.com/developers/applications), open the bot's application.
2. **OAuth2**: copy the Client ID and Client Secret into `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` in `docker-compose.yml`.
   Add any redirect URI (e.g. `https://127.0.0.1`); Discord requires one to exist even though activities don't use it.
3. Give port 3001 a fixed public HTTPS address with WebSockets allowed, e.g. a reverse proxy (SWAG, Nginx Proxy
   Manager) subdomain or a Cloudflare Tunnel hostname. No login (Authelia etc.) in front of it: Discord's proxy calls it.
   `https://<host>/api/config` should answer with `"devMode":false`.
4. **Activities → URL Mappings**: map `/` to that host (without `https://`).
5. **Activities → Settings**: enable Activities. Discord then adds an Entry Point command, so the game shows up in
   the App Launcher (the Apps button next to the message box) in servers the bot is in. Launching it in a text
   channel posts a card with a **Join** button for everyone else.
6. Build and run the bot as usual. `gradlew shadowJar` (and the Dockerfile) now builds the page too and packs it into
   the jar; the first build downloads its own copy of Node into `.gradle/nodejs`, so Node doesn't need installing.
   If the bot was invited without the `applications.commands` scope, re-invite it with that scope **and its
   permissions**. Re-inviting resets the bot's role to the permissions in the link, so a link without
   `&permissions=...` strips them and breaks the other commands:
   `https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=6204282629313&scope=applications.commands%20bot`

## Trying it locally without Discord
Dev mode runs the game with fake 1000-banana wallets and no login. Only Node needs installing:

```
cd activity
npm install
npm run dev
```

Then open `http://localhost:5173/dev.html` for several players side by side (pick how many and the frame size at the
top), or `http://localhost:5173/?name=Alice` for one. The first run downloads its own JDK 17 and Gradle into `.dev/`
(about 600 MB with the bot's libraries, nothing is installed system-wide); after that it starts in a few seconds.

- Page edits (`activity/`): CSS swaps in place and JS reloads the page. The table and any hand in progress survive.
- Server edits (`src/main/java/blackjack/`): recompiled and restarted in about 3 seconds, then the pages reload and
  the players sit back down at a fresh table with fresh wallets. A compile error leaves the previous server running.

The built jar still runs on its own: `java -cp build/libs/AngryBot-3.0.0-all.jar blackjack.BlackjackServer` serves the
game at `http://localhost:3001/?name=Alice`. Never set dev mode on the real bot.

## Rules
6 decks · dealer stands on all 17s and peeks for blackjack · blackjack pays 3:2 (rounded down) · double on any first
two cards · split once (split aces get one card each) · 30 seconds per turn, then you auto-stand · table limit
`BLACKJACK_MAX_BET` (default 1000) per hand. Chips leave your wallet as you place them and winnings land at the end of
the hand. If the bot shuts down mid-hand, every bet on the table is refunded.
