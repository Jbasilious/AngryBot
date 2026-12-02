package blackjack;

/** A single playing card. Rank is 1 (ace) through 13 (king); suit is one of S, H, D, C. */
public record PlayingCard(int rank, char suit) {

    public String label() {
        return switch (rank) {
            case 1 -> "A";
            case 11 -> "J";
            case 12 -> "Q";
            case 13 -> "K";
            default -> Integer.toString(rank);
        };
    }

    /** Blackjack value with aces counted as 1. */
    public int baseValue() {
        return Math.min(rank, 10);
    }
}
