package blackjack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.Javalin;
import io.javalin.http.Context;
import io.javalin.http.staticfiles.Location;
import io.javalin.websocket.WsContext;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Web server for the blackjack Discord Activity: serves the activity page, swaps the Discord OAuth code
 * for a token, and runs the tables over a WebSocket.
 *
 * <p>Flow: the page calls the Embedded App SDK's authorize command, posts the code to /api/token, gets
 * back a session token, then opens /ws and sends {type:"join", token, instanceId, guildId}.
 */
public final class BlackjackServer {

    /**
     * @param webDir  folder to serve the page from; null serves the built page bundled in the jar
     * @param devMode allows /api/dev-login so the page works in a normal browser. Never enable in production.
     */
    public record Settings(int port, String clientId, String clientSecret, int maxBet, String webDir, boolean devMode) {
    }

    /** Looks up a guild member's display name, or returns null if the user isn't in that guild. */
    @FunctionalInterface
    public interface MemberLookup {
        String displayName(String guildId, String userId);
    }

    private record Session(String userId, String username, long createdAt) {
    }

    private static final long SESSION_TTL_MS = TimeUnit.HOURS.toMillis(12);
    private static final ObjectMapper JSON = new ObjectMapper();

    private final Settings settings;
    private final MemberLookup members;
    private final TableManager tables;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final Map<String, Seated> sockets = new ConcurrentHashMap<>();
    private Javalin app;

    private record Seated(Table table, WsClient client) {
    }

    private static final class WsClient implements Client {
        private final WsContext ctx;
        private final String userId;
        private final String name;

        WsClient(WsContext ctx, String userId, String name) {
            this.ctx = ctx;
            this.userId = userId;
            this.name = name;
        }

        public String userId() {
            return userId;
        }

        public String name() {
            return name;
        }

        public synchronized void send(String json) {
            if (ctx.session.isOpen()) ctx.send(json);
        }
    }

    private BlackjackServer(Settings settings, Bank bank, MemberLookup members) {
        this.settings = settings;
        this.members = members;
        this.tables = new TableManager(bank, settings.maxBet());
    }

    /** Starts the server on a background thread and returns it. */
    public static BlackjackServer start(Settings settings, Bank bank, MemberLookup members) {
        BlackjackServer server = new BlackjackServer(settings, bank, members);
        server.run();
        Runtime.getRuntime().addShutdownHook(new Thread(server::stop, "blackjack-shutdown"));
        return server;
    }

    public void stop() {
        tables.shutdown(); // refunds every banana still on a table
        if (app != null) app.stop();
    }

    private void run() {
        app = Javalin.create(config -> {
            config.showJavalinBanner = false;
            if (settings.webDir() != null && !settings.webDir().isBlank()) {
                Path dir = Path.of(settings.webDir()).toAbsolutePath();
                if (Files.isDirectory(dir)) {
                    config.staticFiles.add(sf -> {
                        sf.hostedPath = "/";
                        sf.directory = dir.toString();
                        sf.location = Location.EXTERNAL;
                    });
                } else {
                    System.err.println("[blackjack] ACTIVITY_WEB_DIR " + dir + " does not exist");
                }
            } else if (BlackjackServer.class.getResource("/activity-web/index.html") != null) {
                config.staticFiles.add(sf -> {
                    sf.hostedPath = "/";
                    sf.directory = "/activity-web";
                    sf.location = Location.CLASSPATH;
                });
            } else {
                System.err.println("[blackjack] no built activity page in the jar; build activity/ first (the Dockerfile does this)");
            }
        });

        app.get("/api/config", ctx -> ctx.json(Map.of(
                "clientId", settings.clientId() == null ? "" : settings.clientId(),
                "devMode", settings.devMode())));
        app.post("/api/token", this::exchangeToken);
        app.post("/api/dev-login", this::devLogin);

        app.ws("/ws", ws -> {
            ws.onConnect(ctx -> ctx.enableAutomaticPings(20, TimeUnit.SECONDS));
            ws.onMessage(ctx -> handleMessage(ctx, ctx.message()));
            ws.onClose(ctx -> disconnect(ctx));
            ws.onError(ctx -> disconnect(ctx));
        });

        app.start(settings.port());
        System.out.println("[blackjack] activity server listening on port " + settings.port()
                + (settings.devMode() ? " (DEV MODE: open http://localhost:" + settings.port() + "/ in a browser)" : ""));
    }

    // ------------------------------------------------------------------ auth

    private void exchangeToken(Context ctx) throws Exception {
        JsonNode body = JSON.readTree(ctx.body());
        String code = body.path("code").asText("");
        if (code.isEmpty() || code.length() > 512) {
            ctx.status(400).json(Map.of("error", "missing code"));
            return;
        }
        String form = "client_id=" + enc(settings.clientId())
                + "&client_secret=" + enc(settings.clientSecret())
                + "&grant_type=authorization_code"
                + "&code=" + enc(code);
        HttpResponse<String> tokenRes = http.send(HttpRequest.newBuilder(URI.create("https://discord.com/api/oauth2/token"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .timeout(Duration.ofSeconds(10))
                .build(), HttpResponse.BodyHandlers.ofString());
        if (tokenRes.statusCode() != 200) {
            System.err.println("[blackjack] token exchange failed: " + tokenRes.statusCode() + " " + tokenRes.body());
            ctx.status(502).json(Map.of("error", "Discord rejected the login"));
            return;
        }
        String accessToken = JSON.readTree(tokenRes.body()).path("access_token").asText();

        HttpResponse<String> meRes = http.send(HttpRequest.newBuilder(URI.create("https://discord.com/api/users/@me"))
                .header("Authorization", "Bearer " + accessToken)
                .timeout(Duration.ofSeconds(10))
                .build(), HttpResponse.BodyHandlers.ofString());
        if (meRes.statusCode() != 200) {
            ctx.status(502).json(Map.of("error", "could not look up your Discord account"));
            return;
        }
        JsonNode me = JSON.readTree(meRes.body());
        String userId = me.path("id").asText();
        String username = me.path("global_name").isTextual() ? me.path("global_name").asText() : me.path("username").asText();

        ctx.json(Map.of(
                "access_token", accessToken,
                "session", newSession(userId, username),
                "userId", userId));
    }

    private void devLogin(Context ctx) throws Exception {
        if (!settings.devMode()) {
            ctx.status(404);
            return;
        }
        String name = JSON.readTree(ctx.body()).path("name").asText("").trim();
        if (name.isEmpty()) name = "Player";
        if (name.length() > 32) name = name.substring(0, 32);
        String userId = "dev-" + name.toLowerCase().replaceAll("[^a-z0-9]", "");
        ctx.json(Map.of("session", newSession(userId, name), "userId", userId));
    }

    private String newSession(String userId, String username) {
        long now = System.currentTimeMillis();
        sessions.values().removeIf(s -> now - s.createdAt() > SESSION_TTL_MS);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sessions.put(token, new Session(userId, username, now));
        return token;
    }

    private static String enc(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------ websocket

    private void handleMessage(WsContext ctx, String raw) {
        JsonNode msg;
        try {
            msg = JSON.readTree(raw);
        } catch (Exception e) {
            return;
        }
        String type = msg.path("type").asText("");

        if (type.equals("join")) {
            join(ctx, msg);
            return;
        }

        Seated seated = sockets.get(ctx.sessionId());
        if (seated == null) {
            sendError(ctx, "Not connected to a table yet.");
            return;
        }
        Table t = seated.table();
        String uid = seated.client().userId();
        String error = switch (type) {
            case "sit" -> t.sit(seated.client(), msg.path("seat").asInt(-1));
            case "leave" -> t.leave(uid);
            case "bet" -> t.bet(uid, msg.path("amount").asInt(0));
            case "clearBet" -> t.clearBet(uid);
            case "ready" -> t.ready(uid);
            case "hit" -> t.hit(uid);
            case "stand" -> t.stand(uid);
            case "double" -> t.doubleDown(uid);
            case "split" -> t.split(uid);
            case "hat" -> t.wearHat(uid, msg.path("hat").asInt(-1));
            case "emote" -> t.emote(uid, msg.path("action").asText(""));
            case "execute" -> t.execute(uid, msg.path("way").asText(""));
            case "pickUp" -> t.pickUp(uid, msg.path("banana").asText(""));
            default -> null;
        };
        if (error != null) sendError(ctx, error);
    }

    private void join(WsContext ctx, JsonNode msg) {
        if (sockets.containsKey(ctx.sessionId())) return;
        Session session = sessions.get(msg.path("token").asText(""));
        if (session == null || System.currentTimeMillis() - session.createdAt() > SESSION_TTL_MS) {
            sendFatal(ctx, "Your login expired. Close and reopen the activity.");
            return;
        }
        String instanceId = msg.path("instanceId").asText("");
        String guildId = msg.path("guildId").asText("");
        if (instanceId.isEmpty() || instanceId.length() > 128) {
            sendFatal(ctx, "Missing activity instance.");
            return;
        }
        if (guildId.isEmpty() || !guildId.matches("[A-Za-z0-9-]{1,64}")) {
            sendFatal(ctx, "Blackjack only works inside a server, where your bananas live.");
            return;
        }

        String name = session.username();
        if (members != null) {
            String memberName = members.displayName(guildId, session.userId());
            if (memberName == null) {
                sendFatal(ctx, "AngryBot isn't in this server, or you aren't a member of it.");
                return;
            }
            name = memberName;
        }

        Table table = tables.join(instanceId, guildId);
        if (table == null) {
            sendFatal(ctx, "This activity belongs to a different server.");
            return;
        }
        WsClient client = new WsClient(ctx, session.userId(), name);
        sockets.put(ctx.sessionId(), new Seated(table, client));
        try {
            client.send(JSON.writeValueAsString(Map.of(
                    "type", "welcome",
                    "userId", session.userId(),
                    "name", name,
                    "balance", table.balanceOf(session.userId()))));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
        table.addClient(client);
    }

    private void disconnect(WsContext ctx) {
        Seated seated = sockets.remove(ctx.sessionId());
        if (seated != null) seated.table().removeClient(seated.client());
    }

    private void sendError(WsContext ctx, String message) {
        Seated s = sockets.get(ctx.sessionId());
        String json = "{\"type\":\"error\",\"message\":" + quote(message) + "}";
        if (s != null) s.client().send(json);
        else if (ctx.session.isOpen()) ctx.send(json);
    }

    private void sendFatal(WsContext ctx, String message) {
        if (ctx.session.isOpen()) ctx.send("{\"type\":\"fatal\",\"message\":" + quote(message) + "}");
        ctx.closeSession();
    }

    private static String quote(String s) {
        try {
            return JSON.writeValueAsString(s);
        } catch (Exception e) {
            return "\"\"";
        }
    }

    // ------------------------------------------------------------------ local dev harness

    /**
     * Runs the activity on its own with fake wallets (1000 bananas each) and no Discord login, so the
     * game can be tried in a normal browser: http://localhost:3001/?name=Alice (open a second tab as Bob).
     * Serves the page straight from the activity/ source folder when run from the project, otherwise the
     * page bundled in the jar.
     */
    public static void main(String[] args) {
        String port = System.getenv().getOrDefault("ACTIVITY_PORT", "3001");
        String webDir = System.getenv("ACTIVITY_WEB_DIR");
        if (webDir == null && Files.isRegularFile(Path.of("activity", "index.html"))) webDir = "activity";
        start(new Settings(Integer.parseInt(port), "", "", 1000, webDir, true), new MemoryBank(1000), null);
    }
}
