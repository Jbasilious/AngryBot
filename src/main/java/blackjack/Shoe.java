package blackjack;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** A multi-deck shoe that reshuffles once three quarters of it has been dealt. */
class Shoe {
    private static final char[] SUITS = {'S', 'H', 'D', 'C'};

    private final int decks;
    private final List<PlayingCard> cards = new ArrayList<>();
    private final SecureRandom random = new SecureRandom();

    Shoe(int decks) {
        this.decks = decks;
        shuffle();
    }

    void shuffle() {
        cards.clear();
        for (int d = 0; d < decks; d++) {
            for (char suit : SUITS) {
                for (int rank = 1; rank <= 13; rank++) {
                    cards.add(new PlayingCard(rank, suit));
                }
            }
        }
        Collections.shuffle(cards, random);
    }

    boolean needsShuffle() {
        return cards.size() < decks * 52 / 4;
    }

    PlayingCard draw() {
        if (cards.isEmpty()) {
            shuffle();
        }
        return cards.remove(cards.size() - 1);
    }
}
