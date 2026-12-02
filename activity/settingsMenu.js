// The settings menu under the sliders button: mute, and how much the camera shakes and bananas fly.

import { change, settings } from './settings.js';
import { $ } from './view.js';

const menu = $('#settings');
const opener = $('[data-action=settings]');

export function setUpSettings() {
  $('#effects-level').value = settings.effects;
  $('#effects-level').addEventListener('input', (e) => change('effects', Number(e.target.value)));
  menu.addEventListener('focusout', (e) => {
    if (!e.relatedTarget?.closest('#settings, [data-action=settings]')) closeSettings();
  });
  showMute();
}

export function toggleSettings() {
  if (menu.hidden) openSettings();
  else closeSettings(true);
}

function openSettings() {
  menu.hidden = false;
  opener.setAttribute('aria-expanded', 'true');
  $('[data-action=mute]').focus();
}

export function closeSettings(returnFocus) {
  if (menu.hidden) return;
  const hadFocus = menu.contains(document.activeElement);
  menu.hidden = true;
  opener.setAttribute('aria-expanded', 'false');
  if (returnFocus && hadFocus) opener.focus();
}

export function toggleMute() {
  change('muted', !settings.muted);
  showMute();
}

function showMute() {
  const button = $('[data-action=mute]');
  button.setAttribute('aria-pressed', String(settings.muted));
  button.querySelector('use').setAttribute('href', settings.muted ? '#muted' : '#sound');
}
