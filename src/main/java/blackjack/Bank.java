package blackjack;

/** Where the bananas live. Every call must be safe to use from several threads. */
public interface Bank {

    /** Makes sure the user has a wallet in this guild. */
    void ensureAccount(String guildId, String userId);

    /** Current spendable bananas, or 0 if the user has no wallet. */
    long balance(String guildId, String userId);

    /** Atomically takes {@code amount} bananas. Returns false (and takes nothing) if the user can't cover it. */
    boolean withdraw(String guildId, String userId, int amount);

    /**
     * Gives {@code amount} bananas back to the user. {@code profit} is how much of that is
     * new winnings (as opposed to returned stake) and counts towards their lifetime total.
     */
    void deposit(String guildId, String userId, int amount, int profit);
}
