import blackjack.BlackjackServer;
import blackjack.DbBank;
import net.dv8tion.jda.api.EmbedBuilder;
import net.dv8tion.jda.api.JDA;
import net.dv8tion.jda.api.entities.Guild;
import net.dv8tion.jda.api.entities.Member;
import net.dv8tion.jda.api.events.message.MessageReceivedEvent;

import java.awt.*;

/** Starts the blackjack Activity's web server and handles the {@code <blackjack} command. */
public class BlackjackCommand {

    public static void startActivityServer(JDA jda) {
        String clientId = Config.DISCORD_CLIENT_ID();
        String clientSecret = Config.DISCORD_CLIENT_SECRET();
        if (clientId == null || clientId.isBlank() || clientSecret == null || clientSecret.isBlank()) {
            System.out.println("[blackjack] activity disabled: set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET to enable it");
            return;
        }
        BlackjackServer.Settings settings = new BlackjackServer.Settings(
                parse(Config.ACTIVITY_PORT(), 3001),
                clientId,
                clientSecret,
                parse(Config.BLACKJACK_MAX_BET(), 1000),
                System.getenv("ACTIVITY_WEB_DIR"),
                false);
        try {
            BlackjackServer.start(settings,
                    new DbBank(Config.DB_URL(), Config.DB_USER(), Config.DB_PASS()),
                    (guildId, userId) -> memberName(jda, guildId, userId));
        } catch (RuntimeException e) {
            System.err.println("[blackjack] could not start the activity server; the bot keeps running without it");
            e.printStackTrace();
        }
    }

    /** The member's server nickname, or null if they aren't in that guild (or the bot isn't). */
    private static String memberName(JDA jda, String guildId, String userId) {
        if (!userId.matches("\\d{1,20}") || !guildId.matches("\\d{1,20}")) return null;
        Guild guild = jda.getGuildById(guildId);
        if (guild == null) return null;
        Member member = guild.getMemberById(userId);
        if (member == null) {
            try {
                member = guild.retrieveMemberById(userId).complete();
            } catch (RuntimeException e) {
                return null;
            }
        }
        return member == null ? null : member.getEffectiveName();
    }

    private static int parse(String value, int fallback) {
        try {
            return Integer.parseInt(value.trim());
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    public static void run(MessageReceivedEvent event) {
        EmbedBuilder eb = new EmbedBuilder();
        eb.setTitle("🃏 Banana Blackjack");
        eb.setColor(new Color(0xF7FF00));
        eb.setDescription("Click the **Apps** button next to the message box and launch **AngryBot** to open the table. "
                + "Everyone else can hit **Join** on the card it posts in the channel. Up to 6 players share the table, "
                + "each betting their own 🍌.");
        eb.addField("Rules", "Blackjack pays 3:2 · Dealer stands on 17 · Double on any two cards · Split once\n"
                + "Table limit: " + parse(Config.BLACKJACK_MAX_BET(), 1000) + " 🍌 per hand", false);
        eb.addField("Bananas", "Bets come out of your current bananas (check with `<score`). Winnings go straight back.", false);
        event.getMessage().replyEmbeds(eb.build()).queue();
    }
}
