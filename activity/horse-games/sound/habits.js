// What the horse's habits sound like, each timed to its gesture in rider/stash.js.

import { glassClink, gulp } from '../../sound/foley.js';
import { noise, tone, vary } from '../../sound/kit.js';
import { gag, groan, yawn } from '../../sound/voice.js';

// A cap flicked off, the needle, the plunger, and a long breath let go.
export function inject(out, t) {
  noise(out, t + 0.12, { freq: 3200, q: 4, peak: 0.5, attack: 0.001, decay: 0.03 });
  tone(out, t + 0.7, { type: 'triangle', freq: 900, to: 500, peak: 0.25, attack: 0.001, decay: 0.05 });
  noise(out, t + 0.86, { freq: 2600, to: 900, q: 2.5, peak: 0.4, attack: 0.05, decay: 0.4 });
  return 1.35 + groan(out, t + 1.35);
}

// Two goes at the lighter, a long crackling drag, and all of it blown out again.
export function smoke(out, t) {
  for (const at of [0.1, 0.28]) noise(out, t + at, { freq: 4200 * vary(0.1), q: 2, peak: 0.6, attack: 0.001, decay: 0.05 });
  noise(out, t + 0.45, { freq: 900, to: 2400, q: 1.2, peak: 0.35, attack: 0.35, decay: 0.4 });
  for (let i = 0; i < 9; i++) noise(out, t + 0.5 + 0.7 * Math.random(), { type: 'highpass', freq: 5200, peak: 0.16, attack: 0.001, decay: 0.012 });
  noise(out, t + 1.5, { freq: 1500, to: 500, q: 0.8, peak: 0.5, attack: 0.12, decay: 0.85 });
  return 2.5;
}

// Glass on teeth, three swallows, and then it can taste it.
export function malort(out, t) {
  glassClink(out, t + 0.45);
  for (let i = 0; i < 3; i++) gulp(out, t + 0.85 + 0.24 * i);
  return 1.85 + gag(out, t + 1.85);
}

// Hooves rubbing round and back, a squeak each way.
export function twist(out, t) {
  for (let i = 0; i < 16; i++) {
    const at = t + 0.2 + 0.144 * i;
    const back = i % 2;
    tone(out, at, { type: 'triangle', freq: (back ? 760 : 520) * vary(0.04), to: back ? 540 : 740, peak: 0.22, attack: 0.02, decay: 0.09 });
    noise(out, at, { freq: back ? 1700 : 1200, q: 1.6, peak: 0.4, attack: 0.03, decay: 0.09 });
  }
  return 2.6;
}
