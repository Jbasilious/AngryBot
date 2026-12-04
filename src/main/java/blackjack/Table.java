package blackjack;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * One blackjack table, shared by everyone in the same Discord activity instance.
 *
 * <p>Rules: 6-deck shoe, dealer stands on all 17s, dealer peeks for blackjack, blackjack pays 3:2
 * (rounded down), double on any first two cards, one split per round (split aces get one card each).
 *
 * <p>Every public method is synchronized and returns null on success or an error message for the caller.
 * Bets are taken from the wallet the moment chips are placed, and paid back at settlement.
 */
final class Table {
    static final int MAX_SEATS = 6;
    static final int BET_SECONDS = 10;
    static final int TURN_SECONDS = 20;
    static final int ROUND_OVER_SECONDS = 3;
    static final int DEALER_STEP_MS = 450;
    private static final int LOG_SIZE = 8;
    static final int HATS = 6;
    static final int EMOTE_GAP_MS = 1500;
    static final int BANANA_GAP_MS = 200;  // bananas can be thrown about as fast as they can be pressed
    static final Set<String> EMOTES = Set.of("malort", "smoke", "ketamine", "flipOff", "banana");
    static final int BANANA_THROW_COST = 1;
    static final int LOSSES_TO_EXECUTE = 3;
    static final int EXECUTION_SECONDS = 12;  // until the next dealer is in the chair

    enum Phase {BETTING, PLAYING, DEALER, ROUND_OVER}

    private static final class Seat {
        final String userId;
        String name;
        long balance;
        int pendingBet;
        boolean ready;
        boolean leaving;
        int hat;
        int losses;       // rounds lost in a row since they sat down or last had the dealer killed
        long quietUntil;  // epoch millis before which another emote is ignored
        final List<Hand> hands = new ArrayList<>();

        Seat(String userId, String name) {
            this.userId = userId;
            this.name = name;
        }
    }

    private static final ObjectMapper JSON = new ObjectMapper();

    final String id;
    final String guildId;
    private final Bank bank;
    private final ScheduledExecutorService scheduler;
    private final int maxBet;

    private final Shoe shoe;
    private final Seat[] seats = new Seat[MAX_SEATS];
    private final Set<Client> clients = new CopyOnWriteArraySet<>();
    private final Deque<String> log = new ArrayDeque<>();
    private final Set<String> thrownBananas = new HashSet<>();  // ids of those nobody has picked up yet

    private Phase phase = Phase.BETTING;
    private long deadline;            // epoch millis, 0 = no countdown running
    private Hand dealer = new Hand(0);
    private boolean dealerRevealed;
    private long dealerBackAt;        // epoch millis before which there is nobody to deal
    private int turnSeat = -1;
    private int turnHand = -1;
    private int round;
    private ScheduledFuture<?> timer;
    private long timerGeneration;
    private volatile long lastActivity = System.currentTimeMillis();
    private boolean closed;

    Table(String id, String guildId, Bank bank, ScheduledExecutorService scheduler, int maxBet) {
        this(id, guildId, bank, scheduler, maxBet, new Shoe(6));
    }

    /** Lets tests deal from a stacked shoe. */
    Table(String id, String guildId, Bank bank, ScheduledExecutorService scheduler, int maxBet, Shoe shoe) {
        this.id = id;
        this.guildId = guildId;
        this.bank = bank;
        this.scheduler = scheduler;
        this.maxBet = maxBet;
        this.shoe = shoe;
    }

    // ------------------------------------------------------------------ connections

    synchronized void addClient(Client client) {
        clients.add(client);
        lastActivity = System.currentTimeMillis();
        Seat s = seatOf(client.userId());
        if (s != null) s.name = client.name();
        broadcast();
    }

    synchronized void removeClient(Client client) {
        clients.remove(client);
        lastActivity = System.currentTimeMillis();
        broadcast();
    }

    boolean hasClients() {
        return !clients.isEmpty();
    }

    long lastActivity() {
        return lastActivity;
    }

    synchronized boolean isClosed() {
        return closed;
    }

    synchronized boolean isIdle() {
        return phase == Phase.BETTING || phase == Phase.ROUND_OVER;
    }

    private boolean isConnected(String userId) {
        for (Client c : clients) {
            if (c.userId().equals(userId)) return true;
        }
        return false;
    }

    // ------------------------------------------------------------------ seating

    synchronized String sit(Client client, int index) {
        if (closed) return "This table has closed.";
        if (index < 0 || index >= MAX_SEATS) return "That seat doesn't exist.";
        if (seatOf(client.userId()) != null) return "You're already sitting down.";
        if (seats[index] != null) return "Someone is already in that seat.";
        bank.ensureAccount(guildId, client.userId());
        Seat seat = new Seat(client.userId(), client.name());
        seat.balance = bank.balance(guildId, client.userId());
        seat.hat = index;
        seats[index] = seat;
        addLog(seat.name + " sat down.");
        touch();
        return null;
    }

    synchronized String leave(String userId) {
        int i = seatIndexOf(userId);
        if (i < 0) return "You're not sitting down.";
        Seat seat = seats[i];
        if (seat.hands.isEmpty() || phase == Phase.ROUND_OVER) {
            refundPending(seat);
            seats[i] = null;
            addLog(seat.name + " left the table.");
            afterBetChange();
        } else {
            // Mid-round: their hands play out (auto-standing) and get paid, then the seat frees up.
            seat.leaving = true;
            refundPending(seat);
            addLog(seat.name + " will leave after this hand.");
            if (phase == Phase.PLAYING && turnSeat == i) {
                for (Hand h : seat.hands) h.done = true;
                advanceTurn();
            }
        }
        touch();
        return null;
    }

    // ------------------------------------------------------------------ hats and emotes

    synchronized String wearHat(String userId, int hat) {
        Seat seat = seatOf(userId);
        if (seat == null) return "Take a seat first.";
        if (hat < 0 || hat >= HATS) return "That hat doesn't exist.";
        if (seat.hat == hat) return null;
        seat.hat = hat;
        touch();
        return null;
    }

    /**
     * Shows everyone a seated player's horse doing something for fun. Presses that come too fast are dropped.
     * A banana thrown at the dealer is a real banana, gone from the thrower's wallet.
     */
    synchronized String emote(String userId, String action) {
        int i = seatIndexOf(userId);
        if (i < 0) return "Take a seat first.";
        if (!EMOTES.contains(action)) return "Your horse doesn't know how to do that.";
        long now = System.currentTimeMillis();
        Seat seat = seats[i];
        if (now < seat.quietUntil) return null;
        boolean throwing = action.equals("banana");
        if (throwing) {
            if (!bank.withdraw(guildId, userId, BANANA_THROW_COST)) {
                seat.balance = bank.balance(guildId, userId);
                return "You're out of bananas to throw.";
            }
            seat.balance -= BANANA_THROW_COST;
        }
        seat.quietUntil = now + (throwing ? BANANA_GAP_MS : EMOTE_GAP_MS);
        lastActivity = now;
        Map<String, Object> news = new LinkedHashMap<>(Map.of("type", "emote", "seat", i, "action", action));
        if (throwing) {
            String banana = UUID.randomUUID().toString();
            thrownBananas.add(banana);
            news.put("banana", banana);
        }
        sendAll(toJson(news));
        if (throwing) broadcast();
        return null;
    }

    /** Whoever is first to a thrown banana keeps it, whoever threw it. */
    synchronized String pickUp(String userId, String banana) {
        int i = seatIndexOf(userId);
        if (i < 0) return "Take a seat first.";
        if (!thrownBananas.remove(banana)) return "Someone else got to that banana first.";
        bank.deposit(guildId, userId, BANANA_THROW_COST, 0);
        seats[i].balance += BANANA_THROW_COST;
        sendAll(toJson(Map.of("type", "pickedUp", "seat", i, "banana", banana)));
        touch();
        return null;
    }

    /**
     * A player on a losing streak has their horse kill the dealer, between hands. It costs them the streak.
     * A press while the last dealer is still being killed is dropped. How the dealer dies is theirs to pick from what
     * the page offers; a page that names no way, or one the others don't know, leaves it to the round.
     */
    synchronized String execute(String userId, String way) {
        int i = seatIndexOf(userId);
        if (i < 0) return "Take a seat first.";
        Seat seat = seats[i];
        if (seat.leaving) return "You're leaving this table.";
        if (!isIdle()) return "Wait for the end of the hand.";
        if (seat.losses < LOSSES_TO_EXECUTE) return "You haven't lost enough hands in a row.";
        long now = System.currentTimeMillis();
        if (now < dealerBackAt) return null;
        seat.losses = 0;
        dealerBackAt = now + EXECUTION_SECONDS * 1000L;
        addLog(seat.name + " executes the dealer.");
        sendAll(toJson(way.matches("[A-Za-z]{1,24}")
                ? Map.of("type", "execute", "seat", i, "way", way)
                : Map.of("type", "execute", "seat", i)));
        touch();
        return null;
    }

    // ------------------------------------------------------------------ betting

    synchronized String bet(String userId, int amount) {
        Seat seat = seatOf(userId);
        if (seat == null) return "Take a seat first.";
        openBetsEarly();
        if (phase != Phase.BETTING) return "Wait for the next hand to bet.";
        if (seat.leaving) return "You're leaving this table.";
        if (amount <= 0) return "Bet at least 1 banana.";
        if (seat.pendingBet + amount > maxBet) return "The table limit is " + maxBet + " bananas.";
        if (!bank.withdraw(guildId, userId, amount)) {
            seat.balance = bank.balance(guildId, userId);
            return "You don't have enough bananas.";
        }
        seat.pendingBet += amount;
        seat.balance -= amount;
        seat.ready = false;
        if (deadline == 0) startBettingCountdown();
        touch();
        return null;
    }

    synchronized String clearBet(String userId) {
        Seat seat = seatOf(userId);
        if (seat == null) return "Take a seat first.";
        if (phase != Phase.BETTING) return "Bets are locked in.";
        refundPending(seat);
        afterBetChange();
        touch();
        return null;
    }

    synchronized String ready(String userId) {
        Seat seat = seatOf(userId);
        if (seat == null) return "Take a seat first.";
        openBetsEarly();
        if (phase != Phase.BETTING) return "The hand has already started.";
        if (seat.pendingBet <= 0) return "Place a bet first.";
        seat.ready = true;
        boolean everyoneReady = true;
        for (Seat s : seats) {
            if (s != null && !s.leaving && !s.ready && isConnected(s.userId)) everyoneReady = false;
        }
        if (everyoneReady) {
            deal();
        }
        touch();
        return null;
    }

    /** A bet placed while the results are still showing ends the payout pause and opens the next round. */
    private void openBetsEarly() {
        if (phase != Phase.ROUND_OVER) return;
        cancelTimer();
        newRound();
    }

    private void refundPending(Seat seat) {
        if (seat.pendingBet > 0) {
            bank.deposit(guildId, seat.userId, seat.pendingBet, 0);
            seat.balance += seat.pendingBet;
            seat.pendingBet = 0;
        }
        seat.ready = false;
    }

    /** Stops the betting countdown if nobody has chips down any more. */
    private void afterBetChange() {
        if (phase != Phase.BETTING) return;
        for (Seat s : seats) {
            if (s != null && s.pendingBet > 0) return;
        }
        deadline = 0;
        cancelTimer();
    }

    private void startBettingCountdown() {
        deadline = System.currentTimeMillis() + BET_SECONDS * 1000L;
        schedule(this::deal, BET_SECONDS * 1000L);
    }

    // ------------------------------------------------------------------ dealing

    private void deal() {
        cancelTimer();
        List<Seat> players = new ArrayList<>();
        for (Seat s : seats) {
            if (s != null && s.pendingBet > 0) players.add(s);
        }
        if (players.isEmpty()) {
            deadline = 0;
            return;
        }
        long untilDealer = dealerBackAt - System.currentTimeMillis();
        if (untilDealer > 0) {
            deadline = dealerBackAt;
            schedule(this::deal, untilDealer);
            return;
        }
        if (shoe.needsShuffle()) {
            shoe.shuffle();
            addLog("The dealer shuffles the shoe.");
        }
        round++;
        for (Seat s : players) {
            s.hands.clear();
            s.hands.add(new Hand(s.pendingBet));
            s.pendingBet = 0;
            s.ready = false;
        }
        dealer = new Hand(0);
        dealerRevealed = false;
        for (int pass = 0; pass < 2; pass++) {
            for (Seat s : players) s.hands.get(0).add(shoe.draw());
            dealer.add(shoe.draw());
        }

        int up = dealer.cards.get(0).baseValue();
        if ((up == 1 || up == 10) && dealer.isBlackjack()) {
            addLog("Dealer has blackjack.");
            settle();
            return;
        }
        for (Seat s : players) {
            Hand h = s.hands.get(0);
            if (h.isBlackjack()) {
                h.done = true;
                addLog(s.name + " has BLACKJACK!");
            }
        }
        phase = Phase.PLAYING;
        advanceTurn();
    }

    /** Moves to the first unfinished player hand, auto-finishing any that need no decision. */
    private void advanceTurn() {
        cancelTimer();
        for (int i = 0; i < MAX_SEATS; i++) {
            Seat s = seats[i];
            if (s == null) continue;
            for (int h = 0; h < s.hands.size(); h++) {
                Hand hand = s.hands.get(h);
                if (hand.done) continue;
                // Nothing to decide on 21, and nobody to decide for a player who left or closed the activity.
                if (s.leaving || !isConnected(s.userId) || hand.total() >= 21) {
                    hand.done = true;
                    continue;
                }
                turnSeat = i;
                turnHand = h;
                deadline = System.currentTimeMillis() + TURN_SECONDS * 1000L;
                final int seatIndex = i, handIndex = h, roundAtSchedule = round;
                schedule(() -> autoStand(seatIndex, handIndex, roundAtSchedule), TURN_SECONDS * 1000L);
                return;
            }
        }
        turnSeat = -1;
        turnHand = -1;
        dealerTurn();
    }

    private void autoStand(int seatIndex, int handIndex, int forRound) {
        if (phase != Phase.PLAYING || round != forRound || turnSeat != seatIndex || turnHand != handIndex) return;
        Seat s = seats[seatIndex];
        if (s != null) {
            s.hands.get(handIndex).done = true;
            addLog(s.name + " ran out of time and stands.");
        }
        advanceTurn();
    }

    // ------------------------------------------------------------------ player actions

    private Hand currentHandOf(String userId) {
        if (phase != Phase.PLAYING || turnSeat < 0) return null;
        Seat s = seats[turnSeat];
        if (s == null || !s.userId.equals(userId)) return null;
        return s.hands.get(turnHand);
    }

    synchronized String hit(String userId) {
        Hand hand = currentHandOf(userId);
        if (hand == null) return "It's not your turn.";
        hand.add(shoe.draw());
        if (hand.isBust()) {
            hand.done = true;
            addLog(seats[turnSeat].name + " busts with " + hand.total() + ".");
        } else if (hand.total() == 21) {
            hand.done = true;
        }
        if (hand.done) advanceTurn();
        else restartTurnTimer();
        touch();
        return null;
    }

    synchronized String stand(String userId) {
        Hand hand = currentHandOf(userId);
        if (hand == null) return "It's not your turn.";
        hand.done = true;
        addLog(seats[turnSeat].name + " stands on " + hand.total() + ".");
        advanceTurn();
        touch();
        return null;
    }

    synchronized String doubleDown(String userId) {
        Hand hand = currentHandOf(userId);
        if (hand == null) return "It's not your turn.";
        if (hand.cards.size() != 2 || hand.splitAces) return "You can only double on your first two cards.";
        Seat seat = seats[turnSeat];
        if (!bank.withdraw(guildId, userId, hand.bet)) {
            seat.balance = bank.balance(guildId, userId);
            return "You need " + hand.bet + " more bananas to double.";
        }
        seat.balance -= hand.bet;
        hand.bet *= 2;
        hand.doubled = true;
        hand.add(shoe.draw());
        hand.done = true;
        addLog(seat.name + " doubles down" + (hand.isBust() ? " and busts." : " and gets " + hand.total() + "."));
        advanceTurn();
        touch();
        return null;
    }

    synchronized String split(String userId) {
        Hand hand = currentHandOf(userId);
        if (hand == null) return "It's not your turn.";
        Seat seat = seats[turnSeat];
        if (seat.hands.size() > 1) return "You can only split once per hand.";
        if (!hand.canSplit()) return "You can only split two cards of the same value.";
        if (!bank.withdraw(guildId, userId, hand.bet)) {
            seat.balance = bank.balance(guildId, userId);
            return "You need " + hand.bet + " more bananas to split.";
        }
        seat.balance -= hand.bet;
        Hand second = new Hand(hand.bet);
        second.add(hand.cards.remove(1));
        hand.fromSplit = true;
        second.fromSplit = true;
        hand.add(shoe.draw());
        second.add(shoe.draw());
        if (hand.cards.get(0).rank() == 1) {
            hand.splitAces = second.splitAces = true;
            hand.done = second.done = true;
        }
        seat.hands.add(turnHand + 1, second);
        addLog(seat.name + " splits.");
        advanceTurn();
        touch();
        return null;
    }

    private void restartTurnTimer() {
        deadline = System.currentTimeMillis() + TURN_SECONDS * 1000L;
        final int seatIndex = turnSeat, handIndex = turnHand, roundAtSchedule = round;
        schedule(() -> autoStand(seatIndex, handIndex, roundAtSchedule), TURN_SECONDS * 1000L);
    }

    // ------------------------------------------------------------------ dealer & settlement

    private void dealerTurn() {
        phase = Phase.DEALER;
        dealerRevealed = true;
        deadline = 0;
        boolean anyLive = false;
        for (Seat s : seats) {
            if (s == null) continue;
            for (Hand h : s.hands) if (!h.isBust()) anyLive = true;
        }
        if (!anyLive) {
            settle();
            return;
        }
        schedule(this::dealerStep, DEALER_STEP_MS);
    }

    private void dealerStep() {
        if (phase != Phase.DEALER) return;
        if (dealer.total() < 17) {
            dealer.add(shoe.draw());
            schedule(this::dealerStep, DEALER_STEP_MS);
        } else {
            settle();
        }
    }

    private void settle() {
        cancelTimer();
        dealerRevealed = true;
        int dealerTotal = dealer.total();
        boolean dealerBj = dealer.isBlackjack();
        boolean dealerBust = dealer.isBust();
        addLog(dealerBust ? "Dealer busts with " + dealerTotal + "." : "Dealer has " + (dealerBj ? "blackjack" : dealerTotal) + ".");

        for (Seat s : seats) {
            if (s == null || s.hands.isEmpty()) continue;
            int staked = 0, paid = 0;
            for (Hand h : s.hands) {
                staked += h.bet;
                if (h.isBust()) {
                    h.result = "BUST";
                    h.payout = 0;
                } else if (dealerBj) {
                    h.result = h.isBlackjack() ? "PUSH" : "LOSE";
                    h.payout = h.isBlackjack() ? h.bet : 0;
                } else if (h.isBlackjack()) {
                    h.result = "BLACKJACK";
                    h.payout = h.bet + (h.bet * 3) / 2;
                } else if (dealerBust || h.total() > dealerTotal) {
                    h.result = "WIN";
                    h.payout = h.bet * 2;
                } else if (h.total() == dealerTotal) {
                    h.result = "PUSH";
                    h.payout = h.bet;
                } else {
                    h.result = "LOSE";
                    h.payout = 0;
                }
                paid += h.payout;
            }
            int net = paid - staked;
            s.losses = net < 0 ? s.losses + 1 : 0;
            if (paid > 0) {
                bank.deposit(guildId, s.userId, paid, net);
                s.balance += paid;
            }
            if (net > 0) addLog(s.name + " wins " + net + " 🍌");
            else if (net < 0) addLog(s.name + " loses " + (-net) + " 🍌");
            else addLog(s.name + " breaks even.");
        }

        phase = Phase.ROUND_OVER;
        turnSeat = -1;
        turnHand = -1;
        deadline = System.currentTimeMillis() + ROUND_OVER_SECONDS * 1000L;
        schedule(this::newRound, ROUND_OVER_SECONDS * 1000L);
    }

    private void newRound() {
        phase = Phase.BETTING;
        deadline = 0;
        dealer = new Hand(0);
        dealerRevealed = false;
        boolean anyBets = false;
        for (int i = 0; i < MAX_SEATS; i++) {
            Seat s = seats[i];
            if (s == null) continue;
            s.hands.clear();
            if (s.leaving || !isConnected(s.userId)) {
                refundPending(s);
                seats[i] = null;
                addLog(s.name + " left the table.");
                continue;
            }
            s.balance = bank.balance(guildId, s.userId);
            if (s.pendingBet > 0) anyBets = true;
        }
        if (anyBets) startBettingCountdown();
    }

    /** Gives every banana on the table back. Used when the table is torn down or the bot shuts down. */
    synchronized void close() {
        if (closed) return;
        closed = true;
        cancelTimer();
        for (int i = 0; i < MAX_SEATS; i++) {
            Seat s = seats[i];
            if (s == null) continue;
            refundPending(s);
            if (phase == Phase.PLAYING || phase == Phase.DEALER) {
                int stake = 0;
                for (Hand h : s.hands) stake += h.bet;
                if (stake > 0) bank.deposit(guildId, s.userId, stake, 0);
            }
            seats[i] = null;
        }
        phase = Phase.BETTING;
    }

    // ------------------------------------------------------------------ timers

    private void schedule(Runnable task, long delayMs) {
        cancelTimer();
        final long gen = timerGeneration;
        timer = scheduler.schedule(() -> {
            synchronized (Table.this) {
                if (closed || gen != timerGeneration) return;
                try {
                    task.run();
                } catch (RuntimeException e) {
                    e.printStackTrace();
                }
                broadcast();
            }
        }, delayMs, TimeUnit.MILLISECONDS);
    }

    private void cancelTimer() {
        timerGeneration++;
        if (timer != null) {
            timer.cancel(false);
            timer = null;
        }
    }

    // ------------------------------------------------------------------ helpers

    private Seat seatOf(String userId) {
        int i = seatIndexOf(userId);
        return i < 0 ? null : seats[i];
    }

    private int seatIndexOf(String userId) {
        for (int i = 0; i < MAX_SEATS; i++) {
            if (seats[i] != null && seats[i].userId.equals(userId)) return i;
        }
        return -1;
    }

    private void addLog(String line) {
        log.addLast(line);
        while (log.size() > LOG_SIZE) log.removeFirst();
    }

    private void touch() {
        lastActivity = System.currentTimeMillis();
        broadcast();
    }

    /** Balance shown to a spectator who isn't seated. */
    long balanceOf(String userId) {
        return bank.balance(guildId, userId);
    }

    // ------------------------------------------------------------------ state

    synchronized void broadcast() {
        sendAll(stateJson());
    }

    private void sendAll(String json) {
        for (Client c : clients) {
            try {
                c.send(json);
            } catch (RuntimeException e) {
                clients.remove(c);
            }
        }
    }

    private String stateJson() {
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("type", "state");
        state.put("phase", phase.name());
        state.put("now", System.currentTimeMillis());
        state.put("deadline", deadline);
        state.put("round", round);
        state.put("maxBet", maxBet);

        List<Object> seatList = new ArrayList<>();
        for (int i = 0; i < MAX_SEATS; i++) {
            Seat s = seats[i];
            if (s == null) {
                seatList.add(null);
                continue;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("userId", s.userId);
            m.put("name", s.name);
            m.put("balance", s.balance);
            m.put("bet", s.pendingBet);
            m.put("ready", s.ready);
            m.put("leaving", s.leaving);
            m.put("hat", s.hat);
            m.put("losses", s.losses);
            m.put("connected", isConnected(s.userId));
            List<Object> hands = new ArrayList<>();
            for (Hand h : s.hands) hands.add(handJson(h, true));
            m.put("hands", hands);
            seatList.add(m);
        }
        state.put("seats", seatList);

        Map<String, Object> d = new LinkedHashMap<>();
        List<Object> dCards = new ArrayList<>();
        for (int i = 0; i < dealer.cards.size(); i++) {
            if (i == 1 && !dealerRevealed) dCards.add(Map.of("hidden", true));
            else dCards.add(cardJson(dealer.cards.get(i)));
        }
        d.put("cards", dCards);
        if (dealerRevealed) {
            d.put("total", dealer.total());
        } else if (!dealer.cards.isEmpty()) {
            Hand up = new Hand(0);
            up.add(dealer.cards.get(0));
            d.put("total", up.total());
        } else {
            d.put("total", 0);
        }
        d.put("revealed", dealerRevealed);
        d.put("bust", dealerRevealed && dealer.isBust());
        d.put("blackjack", dealerRevealed && dealer.isBlackjack());
        state.put("dealer", d);

        if (turnSeat >= 0) state.put("turn", Map.of("seat", turnSeat, "hand", turnHand));
        else state.put("turn", null);
        state.put("log", new ArrayList<>(log));
        return toJson(state);
    }

    private static String toJson(Map<String, Object> message) {
        try {
            return JSON.writeValueAsString(message);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    private static Map<String, Object> handJson(Hand h, boolean withResult) {
        Map<String, Object> m = new LinkedHashMap<>();
        List<Object> cards = new ArrayList<>();
        for (PlayingCard c : h.cards) cards.add(cardJson(c));
        m.put("cards", cards);
        m.put("total", h.total());
        m.put("soft", h.isSoft());
        m.put("bet", h.bet);
        m.put("done", h.done);
        m.put("doubled", h.doubled);
        m.put("blackjack", h.isBlackjack());
        m.put("bust", h.isBust());
        m.put("canSplit", h.canSplit());
        if (withResult && h.result != null) {
            m.put("result", h.result);
            m.put("payout", h.payout);
        }
        return m;
    }

    private static Map<String, Object> cardJson(PlayingCard c) {
        return Map.of("rank", c.label(), "suit", String.valueOf(c.suit()));
    }
}
