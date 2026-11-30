package blackjack;

/** One open connection (one browser) watching a table. A user can have several. */
interface Client {
    String userId();

    String name();

    void send(String json);
}
