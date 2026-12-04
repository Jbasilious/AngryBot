import net.dv8tion.jda.api.EmbedBuilder;
import net.dv8tion.jda.api.events.message.MessageReceivedEvent;
import net.dv8tion.jda.api.interactions.components.buttons.Button;

import java.awt.*;

/** Handles the {@code <horsegames} command: a button that opens the Activity straight on Horse Games. */
public class HorseGamesCommand {

    /** {@code custom_id} is read by activity/launcher.js. */
    private static final String LINK = "https://discord.com/activities/%s?custom_id=horse-games";

    public static void run(MessageReceivedEvent event) {
        String clientId = Config.DISCORD_CLIENT_ID();
        if (clientId == null || clientId.isBlank()) {
            event.getMessage().reply("Horse Games isn't set up here: the bot has no `DISCORD_CLIENT_ID`.").queue();
            return;
        }
        EmbedBuilder eb = new EmbedBuilder();
        eb.setTitle("🐴 Horse Games: Big Air");
        eb.setColor(new Color(0xF0502A));
        eb.setDescription("You are a horse on a snowboard, and the kicker is far too big. Land it, or run up the biggest vet "
                + "bill you can. If the button doesn't open it, launch **AngryBot** from the **Apps** button and pick Horse Games.");
        eb.addField("Keyboard", "Arrows or WASD steer, then flip and spin\n"
                + "Space: hold and let go to pop, hold in the air to grab\nQ and E roll, X goes limp", false);
        eb.addField("Phone", "Left thumb steers and turns, right thumb pops, grabs, rolls and bails", false);
        event.getMessage().replyEmbeds(eb.build())
                .addActionRow(Button.link(String.format(LINK, clientId), "Drop in"))
                .queue();
    }
}
