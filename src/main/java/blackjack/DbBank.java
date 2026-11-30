package blackjack;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * Bananas stored in the bot's GUILD_USER table. Each call opens its own connection, so it doesn't
 * fight with DBTools' shared static connection used by the message handlers. Withdrawals are a single
 * conditional UPDATE, so two bets placed at once can never overdraw a wallet.
 */
public final class DbBank implements Bank {
    private final String url;
    private final String user;
    private final String pass;

    public DbBank(String url, String user, String pass) {
        this.url = url;
        this.user = user;
        this.pass = pass;
    }

    private Connection connect() throws SQLException {
        return DriverManager.getConnection(url, user, pass);
    }

    @Override
    public void ensureAccount(String guildId, String userId) {
        // Same defaults as DBTools.insertGUILD_USER.
        String sql = "INSERT IGNORE INTO GUILD_USER(GUILD, UID, BANANA_TOTAL, BANANA_CURRENT, GUNKED, GUNKS, TIMEOUT, HOOKER, STD) "
                + "VALUES (?, ?, 10, 10, 0, 0, 0, 0, '')";
        try (Connection c = connect(); PreparedStatement s = c.prepareStatement(sql)) {
            s.setString(1, guildId);
            s.setString(2, userId);
            s.executeUpdate();
        } catch (SQLException e) {
            System.err.println("[blackjack] could not create wallet for " + userId + ": " + e.getMessage());
        }
    }

    @Override
    public long balance(String guildId, String userId) {
        try (Connection c = connect();
             PreparedStatement s = c.prepareStatement("SELECT BANANA_CURRENT FROM GUILD_USER WHERE GUILD = ? AND UID = ?")) {
            s.setString(1, guildId);
            s.setString(2, userId);
            try (ResultSet r = s.executeQuery()) {
                return r.next() ? r.getLong(1) : 0;
            }
        } catch (SQLException e) {
            System.err.println("[blackjack] balance lookup failed for " + userId + ": " + e.getMessage());
            return 0;
        }
    }

    @Override
    public boolean withdraw(String guildId, String userId, int amount) {
        if (amount <= 0) return false;
        String sql = "UPDATE GUILD_USER SET BANANA_CURRENT = BANANA_CURRENT - ? "
                + "WHERE GUILD = ? AND UID = ? AND BANANA_CURRENT >= ?";
        try (Connection c = connect(); PreparedStatement s = c.prepareStatement(sql)) {
            s.setInt(1, amount);
            s.setString(2, guildId);
            s.setString(3, userId);
            s.setInt(4, amount);
            return s.executeUpdate() == 1;
        } catch (SQLException e) {
            System.err.println("[blackjack] withdraw of " + amount + " failed for " + userId + ": " + e.getMessage());
            return false;
        }
    }

    @Override
    public void deposit(String guildId, String userId, int amount, int profit) {
        if (amount <= 0) return;
        String sql = "UPDATE GUILD_USER SET BANANA_CURRENT = BANANA_CURRENT + ?, BANANA_TOTAL = BANANA_TOTAL + ? "
                + "WHERE GUILD = ? AND UID = ?";
        try (Connection c = connect(); PreparedStatement s = c.prepareStatement(sql)) {
            s.setInt(1, amount);
            s.setInt(2, Math.max(0, profit));
            s.setString(3, guildId);
            s.setString(4, userId);
            if (s.executeUpdate() != 1) {
                System.err.println("[blackjack] LOST PAYOUT: no wallet row for " + userId + " in " + guildId + " (" + amount + " bananas)");
            }
        } catch (SQLException e) {
            System.err.println("[blackjack] LOST PAYOUT: deposit of " + amount + " failed for " + userId + " in " + guildId + ": " + e.getMessage());
        }
    }
}
