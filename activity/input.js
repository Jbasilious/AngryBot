// The player's presses, by pointer or key, turned into moves sent to the server. A button answers on
// pointer-down, and a press a moment too early is held until it can be sent.

import { send } from './connection.js';
import { cue } from './scene/cues.js';
import { closeHats } from './hatMenu.js';
import { closeSettings } from './settingsMenu.js';
import { CHIPS, canSend, mySeat, session } from './session.js';
import { INPUT } from './tuning.js';
import { $, $$ } from './view.js';

const KEY_ACTIONS = { h: 'hit', s: 'stand', d: 'double', p: 'split', ' ': 'ready', enter: 'ready', backspace: 'clearBet' };

let localActions = {};
let early = null; // { intent, button, timer }: a press waiting for its moment

// `actions` are the buttons that act here rather than at the table, by their data-action.
export function listenForInput(actions) {
  localActions = actions;
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#settings, [data-action=settings]')) closeSettings();
    if (!e.target.closest('#hats, [data-action=hats]')) closeHats();
    const button = e.button === 0 && e.target.closest('[data-action]');
    if (button) activate(button);
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  document.addEventListener('keyup', release);
  document.addEventListener('keydown', onKey);
}

function onKey(e) {
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    closeSettings(true);
    closeHats(true);
    return;
  }
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

  const focused = e.target.closest('[data-action]');
  const activatesFocused = (key === ' ' || key === 'enter') && focused?.matches(':focus-visible');
  const button = activatesFocused ? focused : !e.target.closest('input, #settings') && mySeat() && buttonForKey(key);
  if (!button) return;
  e.preventDefault();
  activate(button);
}

function buttonForKey(key) {
  const chip = CHIPS[Number(key) - 1];
  if (chip) return $(`#chips [data-amount="${chip}"]`);
  return KEY_ACTIONS[key] && $(`#tray [data-action="${KEY_ACTIONS[key]}"]`);
}

function activate(button) {
  const local = localActions[button.dataset.action];
  if (!local && !session.online) return;
  button.classList.add('pressed');
  cue('press');
  if (local) local();
  else press(intentOf(button), button);
  if (button.closest('#hats')) closeHats(true);
}

function release() {
  for (const button of $$('.pressed')) button.classList.remove('pressed');
}

export function intentOf(button) {
  const { action, amount, seat } = button.dataset;
  if (action === 'bet') return { type: 'bet', amount: Number(amount) };
  if (action === 'sit') return { type: 'sit', seat: Number(seat) };
  if (action === 'emote') return { type: 'emote', action: button.dataset.emote };
  if (action === 'hat') return { type: 'hat', hat: Number(button.dataset.hat) };
  if (action === 'execute') return { type: 'execute', way: button.dataset.way };
  return { type: action };
}

// A press a moment too early (my turn is about to start, the round is about to open for bets) is kept
// and sent as soon as it becomes possible. Only the latest press is kept, and not for long.
function press(intent, button) {
  forgetEarlyPress();
  if (canSend(intent)) return carryOut(intent);
  const staking = intent.type === 'bet' || intent.type === 'ready';
  const life = staking ? INPUT.earlyBet : INPUT.earlyPress;
  early = { intent, button, timer: setTimeout(forgetEarlyPress, life * 1000) };
  button.classList.add('early');
}

export function sendEarlyPress() {
  if (early && canSend(early.intent)) {
    carryOut(early.intent);
    forgetEarlyPress();
  }
}

export function forgetEarlyPress() {
  if (!early) return;
  clearTimeout(early.timer);
  early.button.classList.remove('early');
  early = null;
}

// Deal with nothing staged puts the last bet back down first.
function carryOut(intent) {
  if (intent.type === 'ready' && !mySeat().bet) send({ type: 'bet', amount: session.lastBet });
  send(intent);
}
