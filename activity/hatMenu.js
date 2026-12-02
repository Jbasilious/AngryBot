// The hat menu under the hat button: the six hats, the one my horse wears marked.

import { $ } from './view.js';

const menu = $('#hats');
const opener = $('[data-action=hats]');

export function toggleHats() {
  if (menu.hidden) openHats();
  else closeHats(true);
}

function openHats() {
  menu.hidden = false;
  opener.setAttribute('aria-expanded', 'true');
  (menu.querySelector('[aria-pressed=true]') ?? menu.querySelector('button')).focus();
}

export function closeHats(returnFocus) {
  if (menu.hidden) return;
  const hadFocus = menu.contains(document.activeElement);
  menu.hidden = true;
  opener.setAttribute('aria-expanded', 'false');
  if (returnFocus && hadFocus) opener.focus();
}
