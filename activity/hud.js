// My place on the screen: my hand drawn large with its total, my bet and my bananas, the buttons I can use
// now, and the time left to use them.

import rareBanana from '../src/main/resources/bananas/rare_banana.png';
import epicBanana from '../src/main/resources/bananas/epic_banana.png';
import uniqueBanana from '../src/main/resources/bananas/unique_banana.png';
import legendaryBanana from '../src/main/resources/bananas/legendary_banana.png';
import { paintFace } from './scene/cardFaces.js';
import { netOf } from './scene/piles.js';
import { CHIPS, canSend, myBalance, mySeat, mySeatIndex, session, trayMode } from './session.js';
import { BET_SECONDS, INPUT, TURN_SECONDS } from './tuning.js';
import { intentOf } from './input.js';
import { $, $$, BANANA, fmt, totalKind, totalText } from './view.js';

const CHIP_ART = {
  1: BANANA,
  5: `<img src="${rareBanana}" alt="" />`,
  25: `<img src="${epicBanana}" alt="" />`,
  100: `<img src="${uniqueBanana}" alt="" />`,
  500: `<img src="${legendaryBanana}" alt="" />`,
};

export function buildChips() {
  const chips = CHIPS.map((v) => `<button class="chip number" data-action="bet" data-amount="${v}" aria-disabled="true" tabindex="-1">
    <span class="face">${CHIP_ART[v]}</span>${v}
  </button>`);
  $('#chips [data-action=ready]').insertAdjacentHTML('afterend', chips.join(''));
}

// ---------------------------------------------------------------- the buttons, which answer at once

// The tray keeps its size whichever buttons it holds. Controls that cannot be used now stay in place, inert,
// and drop out of the Tab order, so Tab reaches what matters now first.
export function renderControls() {
  const seat = mySeat();
  const { state } = session;
  $('#tray').dataset.mode = seat ? trayMode() : 'none';
  $('#app').classList.toggle('counting', state?.phase === 'BETTING' && state.deadline > 0);
  if (!seat) return;
  for (const button of $$('#dock [data-action], #execute [data-action], #emotes [data-action=emote], [data-action=leave]')) {
    const inert = !canSend(intentOf(button));
    button.setAttribute('aria-disabled', String(inert));
    button.tabIndex = inert ? -1 : 0;
  }
  $('[data-action=leave]').classList.toggle('on', seat.leaving);
  for (const button of $$('#hats [data-hat]')) button.setAttribute('aria-pressed', String(Number(button.dataset.hat) === seat.hat));
}

// ---------------------------------------------------------------- my hand, once the room has dealt it

export function showMyHand(table) {
  const seat = mySeat(table);
  const balance = myBalance(table);
  countBalanceTo(balance);
  $('#balance').classList.toggle('broke', balance < CHIPS[0]);
  $('#hands').innerHTML = seat ? seat.hands.map((hand, h) => handHtml(hand, handClasses(table, seat, h))).join('') : '';
  showStake(table, seat);
}

// The hand in play is underlined, and the underline is its clock; the other half of a split steps back,
// and the cards of a hand that has lost dim.
function handClasses(table, seat, h) {
  const myTurn = table.phase === 'PLAYING' && table.turn?.seat === mySeatIndex(table);
  const hand = seat.hands[h];
  const playing = myTurn && table.turn.hand === h;
  const lost = hand.bust || hand.result === 'LOSE';
  return [playing && 'active', myTurn && !playing && 'aside', lost && 'lost'].filter(Boolean).join(' ');
}

function handHtml(hand, classes) {
  const cards = hand.cards.map((card) => `<img class="card" src="${faceOf(card)}" alt="${card.rank}" />`).join('');
  const total = hand.cards.length ? `<span class="total number ${totalKind(hand)}">${totalText(hand)}</span>` : '';
  return `<div class="hand ${classes}"><div class="cards">${cards}</div>${total}<i class="timer"></i></div>`;
}

const faces = new Map();
function faceOf({ rank, suit }) {
  const key = rank + suit;
  if (!faces.has(key)) faces.set(key, paintFace(rank, suit).toDataURL());
  return faces.get(key);
}

// The bet staged or in play; once the round is paid, what it won or lost, carried by its sign.
function showStake(table, seat) {
  const inPlay = seat?.hands.reduce((sum, hand) => sum + hand.bet, 0);
  const staked = table.phase === 'BETTING' ? seat?.bet : inPlay;
  const net = table.phase === 'ROUND_OVER' && staked ? netOf(seat) : 0;
  const stake = $('#stake');
  stake.className = `number ${net > 0 ? 'won' : net < 0 ? 'lost' : ''}`;
  stake.innerHTML = staked ? BANANA + stakeText(net, staked) : '';
}

function stakeText(net, staked) {
  if (net > 0) return `+${fmt(net)}`;
  if (net < 0) return `−${fmt(-net)}`;
  return fmt(staked);
}

// ---------------------------------------------------------------- my balance, which rolls to each new value

const roll = { from: 0, to: null, shown: 0, elapsed: Infinity };

function countBalanceTo(value) {
  if (value === roll.to) return;
  roll.from = roll.to === null ? value : roll.shown;
  roll.to = value;
  roll.elapsed = 0;
}

export function rollBalance(time, dt) {
  if (roll.elapsed >= INPUT.balanceRoll) return;
  roll.elapsed += dt;
  const k = Math.min(1, roll.elapsed / INPUT.balanceRoll);
  roll.shown = Math.round(roll.from + (roll.to - roll.from) * (1 - (1 - k) ** 3));
  $('#balance .number').textContent = fmt(roll.shown);
}

// The server said no (not enough bananas, over the table limit): the balance shakes its head.
export function shakeBalance() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyframes = still ? { opacity: [1, 0.3, 1] } : { transform: ['translateX(-6px)', 'translateX(6px)', 'translateX(-3px)', 'none'] };
  $('#balance').animate(keyframes, 220);
}

// ---------------------------------------------------------------- the time left, as bars that drain

export function tick() {
  const { state, clockOffset } = session;
  if (!state?.deadline) return;
  const span = state.phase === 'BETTING' ? BET_SECONDS : TURN_SECONDS;
  const left = Math.max(0, state.deadline - (Date.now() + clockOffset)) / 1000;
  for (const bar of $$('.timer')) bar.style.transform = `scaleX(${Math.min(1, left / span)})`;
}
