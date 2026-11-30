package blackjack;

import java.util.ArrayList;
import java.util.List;

/** A blackjack hand: the dealer's, or one of a player's (a player has two after a split). */
final class Hand {
    final List<PlayingCard> cards = new ArrayList<>();
    int bet;
    boolean done;
    boolean doubled;
    boolean fromSplit;
    boolean splitAces;
    /** Set at settlement: BLACKJACK, WIN, PUSH, LOSE or BUST. */
    String result;
    int payout;

    Hand(int bet) {
        this.bet = bet;
    }

    void add(PlayingCard card) {
        cards.add(card);
    }

    int total() {
        return evaluate()[0];
    }

    /** True when an ace is currently counted as 11. */
    boolean isSoft() {
        return evaluate()[1] == 1;
    }

    boolean isBust() {
        return total() > 21;
    }

    boolean isBlackjack() {
        return cards.size() == 2 && total() == 21 && !fromSplit;
    }

    boolean canSplit() {
        return cards.size() == 2 && cards.get(0).baseValue() == cards.get(1).baseValue();
    }

    private int[] evaluate() {
        int total = 0;
        boolean hasAce = false;
        for (PlayingCard c : cards) {
            total += c.baseValue();
            if (c.rank() == 1) hasAce = true;
        }
        if (hasAce && total + 10 <= 21) {
            return new int[]{total + 10, 1};
        }
        return new int[]{total, 0};
    }
}
