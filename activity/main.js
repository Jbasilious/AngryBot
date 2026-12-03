// Banana Blackjack: Discord Activity client. The table is a 3D room (scene/); over it floats a wordless HUD
// of numbers, cards and buttons. This file starts everything and passes the server's news to the room and
// the HUD.

import { close, connect, send } from './connection.js';
import { buildChips, renderControls, rollBalance, shakeBalance, showMyHand, tick } from './hud.js';
import { forgetEarlyPress, listenForInput, sendEarlyPress } from './input.js';
import { pinLabels, setUpLabels } from './labels.js';
import { setUpPicking } from './picking.js';
import { createGame } from './scene/game.js';
import { cue } from './scene/cues.js';
import { mySeat, mySeatIndex, owedExecution, session } from './session.js';
import { toggleHats } from './hatMenu.js';
import { setUpSettings, toggleMute, toggleSettings } from './settingsMenu.js';
import './sound.js';
import { showTrip } from './trip.js';
import { $ } from './view.js';

const params = new URLSearchParams(location.search);
let autoSeat = params.has('seat') ? Number(params.get('seat')) : null; // dev.html seats its players this way

const app = $('#app');
const game = createGame($('#room'), showTable);
if (import.meta.env.DEV) window.game = game;

const connection = {
  message: handle,
  offline: () => setOnline(false),
  closed: closeTable,
  compact: (isCompact) => app.classList.toggle('compact', isCompact),
};

// The camera keeps the room clear of my hand and the buttons, however tall they are in this window.
new ResizeObserver(() => {
  const dock = $('#dock');
  game.reserveBottom(dock.offsetParent ? innerHeight - dock.getBoundingClientRect().top : 0);
}).observe($('#dock'));

game.everyFrame.push(rollBalance, showRecenter, showExecute, (time) => showTrip(game.numbness(mySeatIndex()), time));
setUpLabels(game, $('#room'));
setUpPicking(game, $('#room'));
buildChips();
setUpSettings();
listenForInput({ settings: toggleSettings, mute: toggleMute, hats: toggleHats, recenter: () => game.resetView() });
setInterval(tick, 200);
connect(connection);

function handle(msg) {
  switch (msg.type) {
    case 'welcome':
      session.me = { userId: msg.userId, name: msg.name, balance: msg.balance };
      setOnline(true);
      break;
    case 'state':
      session.clockOffset = msg.now - Date.now();
      session.state = msg;
      if (msg.phase === 'BETTING' && mySeat()?.bet) session.lastBet = mySeat().bet;
      render();
      sendEarlyPress();
      sitWhereAsked();
      break;
    case 'emote':
      game.emote(msg.seat, msg.action, msg.banana);
      break;
    case 'execute':
      game.execute(msg.seat);
      break;
    case 'pickedUp':
      game.pickUp(msg.seat, msg.banana);
      break;
    case 'error':
      console.warn(msg.message);
      cue('refuse');
      shakeBalance();
      break;
    case 'fatal':
      close(connection, msg.message);
      break;
  }
}

// The buttons answer at once. The room plays the change out, and my hand and the labels pinned to the room
// (showTable) follow once the cards have landed.
function render() {
  const seat = mySeat();
  app.classList.toggle('seated', Boolean(seat));
  renderControls();
  game.focusOn(seat ? mySeatIndex() : null);
  game.sync(session.state);
}

let shown = null; // the table as the room last showed it
function showTable(table) {
  shown = table;
  showMyHand(table);
  pinLabels(table);
  tick();
}

function sitWhereAsked() {
  if (autoSeat === null || mySeat() || session.state.seats[autoSeat] !== null) return;
  send({ type: 'sit', seat: autoSeat });
  autoSeat = null;
}

let recenterShown = false;
function showRecenter() {
  if (Boolean(game.viewMoved) === recenterShown) return;
  recenterShown = Boolean(game.viewMoved);
  $('[data-action=recenter]').hidden = !recenterShown;
}

// Offered once the room has shown the loss that earns it, and to nobody while a dealer is already being killed.
function showExecute() {
  $('#execute').hidden = game.executing || !owedExecution() || !owedExecution(shown);
}

// ---------------------------------------------------------------- wordless states

function setOnline(isOnline) {
  session.online = isOnline;
  if (!isOnline) forgetEarlyPress();
  app.classList.toggle('offline', !isOnline);
  renderControls();
}

function closeTable(reason) {
  console.error(reason);
  app.className = 'closed';
}
