// The ways to have the dealer killed, down the left side: mine to pick from once I have lost enough hands in a row.

import { WAYS } from './scene/execution.js';
import { owedExecution } from './session.js';
import { $ } from './view.js';

const LABELS = { gun: 'Revolver', katana: 'Katana', banana: 'Banana', meteor: 'Meteor', microphone: 'Microphone', jerry: 'Jerry Missile', candle: 'Candle', telAviv: 'Call Tel Aviv' };

const menu = $('#execute');

export function buildExecutions() {
  menu.innerHTML = WAYS.map((way) => `<button class="action" data-action="execute" data-way="${way}" aria-disabled="true" tabindex="-1">${LABELS[way] ?? way}</button>`).join('');
}

// Offered once the room has shown the loss that earns it, and to nobody while a dealer is already being killed.
export function showExecutions(game, shown) {
  menu.hidden = game.executing || !owedExecution() || !owedExecution(shown);
}
