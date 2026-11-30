package blackjack;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** One table per Discord activity instance; tables nobody is watching get closed and their bets refunded. */
final class TableManager {
    private static final long IDLE_CLOSE_MS = TimeUnit.MINUTES.toMillis(2);

    private final ConcurrentHashMap<String, Table> tables = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2, r -> {
        Thread t = new Thread(r, "blackjack-timer");
        t.setDaemon(true);
        return t;
    });
    private final Bank bank;
    private final int maxBet;

    TableManager(Bank bank, int maxBet) {
        this.bank = bank;
        this.maxBet = maxBet;
        scheduler.scheduleWithFixedDelay(this::reap, 30, 30, TimeUnit.SECONDS);
    }

    /** Returns the instance's table, or null if that instance is already bound to a different guild. */
    Table join(String instanceId, String guildId) {
        while (true) {
            Table t = tables.computeIfAbsent(instanceId, id -> new Table(id, guildId, bank, scheduler, maxBet));
            if (t.isClosed()) {
                tables.remove(instanceId, t); // lost a race with reap(); make a fresh one
                continue;
            }
            return t.guildId.equals(guildId) ? t : null;
        }
    }

    private void reap() {
        long now = System.currentTimeMillis();
        tables.forEach((id, t) -> {
            if (!t.hasClients() && t.isIdle() && now - t.lastActivity() > IDLE_CLOSE_MS) {
                tables.remove(id, t);
                t.close();
            }
        });
    }

    void shutdown() {
        tables.values().forEach(Table::close);
        tables.clear();
        scheduler.shutdownNow();
    }
}
