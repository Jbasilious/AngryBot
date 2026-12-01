// Small helpers for writing the HUD: finding elements, icons, and how numbers and totals are written.

export const $ = (sel) => document.querySelector(sel);
export const $$ = (sel) => document.querySelectorAll(sel);

export const BANANA = '<svg class="banana"><use href="#banana" /></svg>';

export function icon(name) {
  return `<svg class="icon"><use href="#${name}" /></svg>`;
}

export function fmt(n) {
  return Number(n).toLocaleString();
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// A soft hand still being played reads both ways, as 7/17. Works for the dealer too.
export function totalText(hand) {
  return hand.soft && hand.total < 21 && !hand.done ? `${hand.total - 10}/${hand.total}` : String(hand.total);
}

export function totalKind(hand) {
  return hand.bust ? 'bust' : hand.blackjack ? 'blackjack' : '';
}
