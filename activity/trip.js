// What the ketamine my horse has had does to my screen: the dark closing in round the edges, further with every line.

import { $ } from './view.js';

let shown = 0;

export function showTrip(numb, time) {
  const level = numb < 0.002 ? 0 : numb;
  if (!level && !shown) return;
  shown = level;
  const { style } = $('#trip');
  style.display = level ? 'block' : 'none';
  style.setProperty('--numb', level.toFixed(4));
  style.setProperty('--breath', Math.sin(time * 1.4).toFixed(3));
}
