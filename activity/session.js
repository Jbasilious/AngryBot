// What this client knows of the table and of me, and what I may do at it right now.

import { LOSSES_TO_EXECUTE } from './tuning.js';

export const CHIPS = [1, 5, 25, 100, 500];

export const session = {
  me: null,        // { userId, name, balance }
  state: null,     // the latest table state from the server
  online: false,
  clockOffset: 0,  // server clock minus local clock
  lastBet: 0,      // what I last staged, so Deal alone can mean "the same again"
};

export function mySeatIndex(table = session.state) {
  if (!table || !session.me) return -1;
  return table.seats.findIndex((s) => s && s.userId === session.me.userId);
}

export function mySeat(table = session.state) {
  return table?.seats[mySeatIndex(table)] ?? null;
}

export function myBalance(table = session.state) {
  return mySeat(table)?.balance ?? session.me?.balance ?? 0;
}

export function owedExecution(table = session.state) {
  return mySeat(table)?.losses >= LOSSES_TO_EXECUTE;
}

// The hand I am playing now, if it is my turn.
export function myTurnHand() {
  const { state } = session;
  const myTurn = state.phase === 'PLAYING' && state.turn?.seat === mySeatIndex();
  return myTurn ? mySeat().hands[state.turn.hand] : null;
}

export function canSend(intent) {
  const { state, online, lastBet } = session;
  const seat = mySeat();
  if (!online) return false;
  if (intent.type === 'sit') return !seat && state.seats[intent.seat] === null;
  if (!seat) return false;
  const betting = (state.phase === 'BETTING' || state.phase === 'ROUND_OVER') && !seat.leaving;
  const hand = myTurnHand();
  switch (intent.type) {
    case 'bet': return betting && intent.amount <= seat.balance && seat.bet + intent.amount <= state.maxBet;
    case 'clearBet': return betting && seat.bet > 0;
    case 'ready': return betting && !seat.ready && (seat.bet > 0 || (lastBet > 0 && lastBet <= seat.balance && lastBet <= state.maxBet));
    case 'hit':
    case 'stand': return Boolean(hand);
    case 'double': return Boolean(hand) && hand.cards.length === 2 && seat.balance >= hand.bet;
    case 'split': return Boolean(hand) && seat.hands.length === 1 && hand.canSplit && seat.balance >= hand.bet;
    case 'execute': return betting && owedExecution();
    case 'leave': return !seat.leaving;
    case 'emote': return intent.action !== 'banana' || seat.balance >= 1;
    case 'hat':
    case 'pickUp': return true;
  }
}

// Which buttons belong in the tray now: the chips while bets are open or about to be, the moves while I
// still have a hand to play, otherwise none.
export function trayMode() {
  const { phase } = session.state;
  const seat = mySeat();
  if (!seat || seat.leaving) return 'none';
  if (phase === 'BETTING' || phase === 'ROUND_OVER') return 'betting';
  if (phase === 'PLAYING' && seat.hands.some((hand) => !hand.done)) return 'playing';
  return 'none';
}
