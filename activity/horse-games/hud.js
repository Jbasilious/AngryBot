// The graphics over the hill: the title, the speed and the trick while riding, the vet's bill while not, and the calls.

import { Color } from 'three';
import { settings } from '../settings.js';
import { COURSE, onKicker } from './course.js';
import { POP } from './tuning.js';

const $ = (selector) => document.querySelector(selector);
const app = $('#app');
const TIMING_FROM = 100; // metres of kicker the timing bar covers
const BIG_ITEM = 1000;   // something that costs this much shakes the bill

export const points = (n) => Math.round(n).toLocaleString('en-US');
export const dollars = (n) => `$${points(n)}`;

export const controls = {
  pad: $('#pad'), knob: $('#pad .knob'), button: $('#button'), rolls: [...document.querySelectorAll('.roll')],
};

// `press(name)` hears the buttons on the screen.
export function createHud(press) {
  const shown = new Map();

  function write(element, text) {
    if (shown.get(element) === text) return;
    shown.set(element, text);
    element.textContent = text;
  }

  // Starts an animation again, which a browser only does once it has seen the element without it.
  function replay(element, name) {
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  }

  for (const button of document.querySelectorAll('.step')) button.addEventListener('click', () => press(button.dataset.step < 0 ? 'left' : 'right'));
  for (const button of document.querySelectorAll('[data-press]')) button.addEventListener('click', () => press(button.dataset.press));
  for (const button of document.querySelectorAll('button')) button.addEventListener('click', () => button.blur());
  controls.button.addEventListener('pointerdown', () => press('go'));
  $('#limp').addEventListener('pointerdown', () => press('limp'));
  const habitButtons = [...document.querySelectorAll('[data-habit]')];
  for (const button of habitButtons) button.addEventListener('pointerdown', () => press(button.dataset.habit));

  const speed = $('#speed b');
  const height = $('#height b');
  const trick = $('#trick');
  const timing = $('#timing');
  const loadBar = $('#timing .load');
  const nowMark = $('#timing .now');
  const hint = $('#hint');
  const call = $('#call');
  const tab = $('#bill');
  const tabTotal = $('#bill b');
  const tabLast = $('#bill small');
  let lastItem = null;

  // The button says what it would do now.
  function buttonFor({ mode, doll }) {
    if (mode === 'gate') return 'Drop in';
    if (mode === 'tumble') return `Buck ${doll.bucks}`;
    return mode === 'air' ? 'Grab' : 'Pop';
  }

  function showTiming({ mode, load, position: { x, z } }) {
    const far = (z - COURSE.lip + TIMING_FROM) / TIMING_FROM;
    const on = mode === 'snow' && far > 0 && far < 1 && onKicker(x, z);
    timing.classList.toggle('on', on);
    if (!on) return;
    loadBar.style.transform = `scaleX(${load * far})`;
    nowMark.style.left = `${far * 100}%`;
    timing.classList.toggle('let-go', COURSE.lip - z < POP.sweetSpot);
  }

  function showBill({ total, last }, mode) {
    tab.classList.toggle('on', total > 0 && mode !== 'rest');
    if (last === lastItem) return;
    lastItem = last;
    if (!last) return;
    write(tabTotal, dollars(total));
    write(tabLast, `${last.name} ${dollars(last.cost)}`);
    if (last.cost > BIG_ITEM) replay(tab, 'ouch');
  }

  return {
    get phase() { return app.dataset.phase; },
    set phase(name) {
      app.dataset.phase = name;
    },

    touching(on) {
      app.classList.toggle('touching', on);
    },

    mute() {
      const button = $('[data-press="mute"]');
      button.setAttribute('aria-pressed', settings.muted);
      button.querySelector('use').setAttribute('href', settings.muted ? '#muted' : '#sound');
    },

    habits({ busy }) {
      for (const button of habitButtons) button.classList.toggle('on', busy(button.dataset.habit));
    },

    look({ name, number, skiPants }) {
      const { r, g, b } = new Color(skiPants);
      app.style.setProperty('--accent', skiPants);
      app.style.setProperty('--on-accent', 0.3 * r + 0.59 * g + 0.11 * b > 0.32 ? '#0c1230' : '#fff');
      write($('#name'), name);
      write($('#number'), number);
    },

    records({ best, bestTrick, worst }) {
      write($('#best'), best ? `Best jump ${points(best)} (${bestTrick})` : '');
      write($('#worst'), worst ? `Biggest vet bill ${dollars(worst)}` : '');
      write($('#bug span'), [best && `Best ${points(best)}`, worst && `Worst ${dollars(worst)}`].filter(Boolean).join(' / ') || 'Big Air');
    },

    ride(ride, { name = '', sure = '', advice, bill, over = false }) {
      write(speed, String(Math.round(ride.speed * 3.6)));
      write(height, String(Math.max(0, Math.round(ride.air?.height ?? 0))));
      write(controls.button, buttonFor(ride));
      app.classList.toggle('over', over);
      app.classList.toggle('flying', ride.mode === 'air' && ride.air.big);
      app.classList.toggle('limp', ride.mode === 'tumble' || ride.mode === 'rest');
      app.classList.toggle('riding', ride.mode === 'snow' || ride.mode === 'air');
      write(trick, name);
      trick.className = sure;
      write(hint, advice);
      hint.classList.toggle('now', advice === 'Let go!');
      showTiming(ride);
      showBill(bill, ride.mode);
    },

    // A word across the screen. `kind` colours it as a landing; `brief` ones are small and soon gone, and one that
    // `stays` is there until the next.
    call(text, { kind = '', under = '', brief = false, stays = false } = {}) {
      call.replaceChildren(text);
      if (under) call.append(Object.assign(document.createElement('small'), { textContent: under }));
      call.dataset.kind = kind;
      call.classList.toggle('brief', brief);
      call.classList.toggle('stays', stays);
      replay(call, 'show');
    },
    hush() {
      call.classList.remove('show');
    },
  };
}
