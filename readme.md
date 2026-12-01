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
Dev mode runs the game with fake 1000-banana wallets and no login. Build the jar and run:

```
gradlew shadowJar
java -cp build/libs/AngryBot-3.0.0-all.jar blackjack.BlackjackServer
```

Then open `http://localhost:3001/?name=Alice` and `http://localhost:3001/?name=Bob` in two tabs. Run from the project
folder it serves the page straight from `activity/`, so edits show up on reload; run anywhere else it serves the page
built into the jar. Never set dev mode on the real bot.

## Rules
6 decks · dealer stands on all 17s and peeks for blackjack · blackjack pays 3:2 (rounded down) · double on any first
two cards · split once (split aces get one card each) · 30 seconds per turn, then you auto-stand · table limit
`BLACKJACK_MAX_BET` (default 1000) per hand. Chips leave your wallet as you place them and winnings land at the end of
the hand. If the bot shuts down mid-hand, every bet on the table is refunded.
