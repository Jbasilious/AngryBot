package blackjack;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/** In-memory wallets for running the activity locally without a database (dev mode only). */
public final class MemoryBank implements Bank {
    private final long startingBalance;
    private final ConcurrentHashMap<String, AtomicLong> wallets = new ConcurrentHashMap<>();

    public MemoryBank(long startingBalance) {
        this.startingBalance = startingBalance;
    }

    private AtomicLong wallet(String guildId, String userId) {
        return wallets.computeIfAbsent(guildId + ":" + userId, k -> new AtomicLong(startingBalance));
    }

    @Override
    public void ensureAccount(String guildId, String userId) {
        wallet(guildId, userId);
    }

    @Override
    public long balance(String guildId, String userId) {
        return wallet(guildId, userId).get();
    }

    @Override
    public boolean withdraw(String guildId, String userId, int amount) {
        if (amount <= 0) return false;
        AtomicLong w = wallet(guildId, userId);
        while (true) {
            long cur = w.get();
            if (cur < amount) return false;
            if (w.compareAndSet(cur, cur - amount)) return true;
        }
    }

    @Override
    public void deposit(String guildId, String userId, int amount, int profit) {
        if (amount > 0) wallet(guildId, userId).addAndGet(amount);
    }
}
