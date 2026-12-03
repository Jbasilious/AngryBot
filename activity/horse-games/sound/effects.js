// The one-shot sounds: the board, the gates, the landings, the crashes and the fanfares. Each takes `out`, when to
// start and a detail, and returns how long it rings.

import { midiToHz, noise, tone, vary, wobble } from '../../sound/kit.js';
import { effort, squeal, whinny as horseWhinny, winded } from '../../sound/voice.js';
import { cheer, cowbell, horn, ohh } from './crowd.js';

export { cheer, ohh, squeal };
export { inject, malort, smoke, twist } from './habits.js';

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export function press(out, t) {
  tone(out, t, { type: 'square', freq: 1500, to: 1000, peak: 0.25, decay: 0.045 });
  noise(out, t, { freq: 4000, q: 1, peak: 0.1, decay: 0.02 });
  return 0.07;
}

// A shove off the gate: a hoof thump, a rush of air and the board scraping, and a small cheer behind it.
export function dropIn(out, t) {
  tone(out, t, { freq: 95, to: 45, peak: 0.9, decay: 0.18 });
  noise(out, t, { freq: 500, to: 2600, q: 0.9, peak: 0.7, attack: 0.05, decay: 0.55 });
  noise(out, t + 0.02, { type: 'highpass', freq: 3000, peak: 0.25, attack: 0.02, decay: 0.4 });
  return Math.max(0.7, 0.15 + cheer(out, t + 0.15, 0.25));
}

export function gate(out, t, { through = true, hit = 1 } = {}) {
  if (!through) {
    tone(out, t, { freq: 150, to: 80, peak: 0.8, decay: 0.22 });
    noise(out, t, { type: 'lowpass', freq: 500, peak: 0.6, decay: 0.2 });
    return 0.3;
  }
  const n = clamp(Math.round(hit), 1, 4);
  noise(out, t, { freq: 700, to: 5000, q: 0.9, peak: 0.8, attack: 0.04, decay: 0.32 });
  noise(out, t + 0.05, { freq: 2200 * 1.25 ** n, to: 6000 * 1.25 ** n, q: 3, peak: 0.5, attack: 0.01, decay: 0.15 + 0.05 * n });
  tone(out, t, { type: 'triangle', freq: 180, to: 720, peak: 0.25, attack: 0.02, decay: 0.3 });
  for (let i = 0; i < n; i++) cowbell(out, t + 0.1 + i * 0.07);
  return 0.6;
}

// The board snapping off the snow. A near-perfect pop gets a bright ping on top.
export function pop(out, t, quality = 0.5) {
  noise(out, t, { freq: 3000, to: 900, q: 1.4, peak: 0.9, attack: 0.001, decay: 0.07 });
  tone(out, t, { freq: 260, to: 90, peak: 1, decay: 0.12 });
  noise(out, t + 0.01, { type: 'highpass', freq: 2500, peak: 0.35, decay: 0.18 });
  if (quality <= 0.95) return 0.25;
  noise(out, t + 0.02, { freq: 5200, q: 8, peak: 0.6, decay: 0.35 });
  noise(out, t + 0.02, { type: 'highpass', freq: 7000, peak: 0.12, decay: 0.3 });
  return 0.7;
}

// A glove slapping the board and the cloth moving with it.
export function grab(out, t) {
  tone(out, t, { freq: 180, to: 110, peak: 0.5, decay: 0.07 });
  noise(out, t, { freq: 2000, q: 0.8, peak: 0.45, decay: 0.05 });
  noise(out, t, { freq: 1200, to: 700, q: 0.7, peak: 0.3, attack: 0.02, decay: 0.16 });
  noise(out, t + 0.03, { type: 'lowpass', freq: 3000, peak: 0.12, attack: 0.03, decay: 0.2 });
  return 0.3;
}

export function release(out, t) {
  noise(out, t, { freq: 1500, to: 800, q: 0.7, peak: 0.12, attack: 0.015, decay: 0.1 });
  return 0.15;
}

// The nth full turn done: a tick and a whoosh, a little higher each time up to the sixteenth.
export function rotation(out, t, n = 1) {
  const freq = midiToHz(67 + 1.5 * (clamp(n, 1, 16) - 1));
  tone(out, t, { type: 'triangle', freq, to: freq * 1.25, peak: 0.4, decay: 0.09 });
  tone(out, t, { freq: freq * 2, peak: 0.12, decay: 0.12 });
  noise(out, t, { freq: freq * 1.5, to: freq * 4, q: 2, peak: 0.35, decay: 0.1 });
  return 0.16;
}

// Touchdown. Every landing is a thump and a burst of snow; a stomp adds a huge sub under it, a sketchy one a skid.
export function land(out, t, kind = 'clean') {
  if (kind === 'sketchy') return sketchy(out, t);
  tone(out, t, { freq: 110, to: 45, peak: 1, decay: 0.28 });
  noise(out, t, { type: 'lowpass', freq: 1500, to: 300, peak: 0.9, attack: 0.002, decay: 0.3 });
  noise(out, t, { type: 'highpass', freq: 3500, peak: 0.3, decay: 0.2 });
  if (kind !== 'stomped') return 0.4;
  tone(out, t, { freq: 62, to: 32, peak: 1.6, decay: 0.7 });
  noise(out, t, { type: 'lowpass', freq: 600, peak: 0.7, attack: 0.002, decay: 0.5 });
  noise(out, t + 0.02, { freq: 4000, q: 0.7, peak: 0.35, attack: 0.03, decay: 0.45 });
  return 0.9;
}

function sketchy(out, t) {
  const context = out.context;
  tone(out, t, { freq: 100, to: 50, peak: 0.7, decay: 0.2 });
  noise(out, t, { type: 'lowpass', freq: 1500, to: 400, peak: 0.6, decay: 0.2 });
  const scrabble = new GainNode(context, { gain: 0.5 });
  wobble(context, scrabble.gain, t, t + 0.6, 22 * vary(0.15), 0.5);
  scrabble.connect(out);
  noise(scrabble, t + 0.05, { freq: 2200, to: 1200, q: 1.2, peak: 0.6, attack: 0.02, decay: 0.5 });
  return 0.7;
}

// A crash: a body slam, the horse winded and squealing, and the crowd's "ohhh".
export function bail(out, t) {
  const horse = new GainNode(out.context, { gain: 0.8 });
  horse.connect(out);
  tone(out, t, { freq: 120, to: 35, peak: 1.3, decay: 0.5 });
  noise(out, t, { type: 'lowpass', freq: 900, to: 200, q: 0.7, peak: 1, decay: 0.45 });
  noise(out, t, { type: 'highpass', freq: 2500, peak: 0.4, decay: 0.3 });
  winded(horse, t + 0.02, 1);
  squeal(horse, t + 0.14);
  return Math.max(0.8, 0.3 + ohh(out, t + 0.3, 0.7));
}

// A tumbling hit, harder with the impact speed in m/s.
export function thump(out, t, speed = 10) {
  const s = clamp(speed / 40);
  tone(out, t, { freq: 100, to: 45, peak: 0.4 + 0.8 * s, decay: 0.15 + 0.2 * s });
  noise(out, t, { type: 'lowpass', freq: 900, to: 250, peak: 0.3 + 0.5 * s, decay: 0.12 + 0.2 * s });
  noise(out, t, { type: 'highpass', freq: 3000, peak: 0.1 + 0.2 * s, decay: 0.1 });
  return 0.4;
}

// Something in the horse giving way: a handful of dry cracks on top of each other, more of them the harder it was.
export function crunch(out, t, speed = 15) {
  const s = clamp(speed / 40);
  const cracks = 3 + Math.round(5 * s);
  for (let i = 0; i < cracks; i++) {
    const at = t + 0.11 * Math.random() ** 1.6;
    noise(out, at, { freq: 1500 + 2600 * Math.random(), q: 7, peak: 1.1 + s, attack: 0.001, decay: 0.018 + 0.02 * Math.random() });
  }
  tone(out, t, { type: 'triangle', freq: 320 * vary(0.2), to: 90, peak: 0.5, decay: 0.06 });
  return 0.2;
}

// A strap or a buckle letting go.
export function snap(out, t) {
  tone(out, t, { type: 'square', freq: 1100 * vary(0.1), to: 180, peak: 0.35, decay: 0.05 });
  noise(out, t, { type: 'highpass', freq: 3500, peak: 0.6, attack: 0.001, decay: 0.04 });
  noise(out, t + 0.03, { freq: 900, to: 2600, q: 1.2, peak: 0.35, attack: 0.02, decay: 0.2 });
  return 0.25;
}

// A grunt, a kick, and up it goes again.
export function buck(out, t) {
  tone(out, t, { freq: 130, to: 50, peak: 0.9, decay: 0.16 });
  tone(out, t + 0.02, { type: 'triangle', freq: 150, to: 520, peak: 0.5, attack: 0.02, decay: 0.26 });
  noise(out, t, { freq: 600, to: 3200, q: 0.9, peak: 0.6, attack: 0.03, decay: 0.3 });
  return Math.max(0.35, effort(out, t, 0.8));
}

// Running into something. A jerry is a thump on a puffy jacket and an oof, its skis and poles clatter, a bottle clinks, a
// portable toilet booms and rattles, and a beach ball boings.
export function knock(out, t, { kind = 'jerry', speed = 15 } = {}) {
  const s = 0.4 + 0.6 * clamp(speed / 30);
  if (kind === 'toilet') {
    tone(out, t, { type: 'triangle', freq: 118 * vary(0.08), to: 92, peak: 1.2 * s, decay: 0.3 });
    tone(out, t, { type: 'triangle', freq: 263 * vary(0.08), to: 210, peak: 0.5 * s, decay: 0.16 });
    for (let i = 0; i < 5; i++) noise(out, t + 0.05 * i + 0.04 * Math.random(), { freq: 1100 + 900 * Math.random(), q: 4, peak: 0.6 * s, attack: 0.001, decay: 0.04 });
    noise(out, t + 0.18, { type: 'lowpass', freq: 700, to: 250, q: 3, peak: 0.5 * s, attack: 0.05, decay: 0.3 });
    return 0.55;
  }
  if (kind === 'ball') {
    tone(out, t, { freq: 140, to: 330, peak: s, attack: 0.004, decay: 0.12 });
    tone(out, t + 0.09, { freq: 330, to: 190, peak: 0.6 * s, attack: 0.01, decay: 0.25 });
    return 0.4;
  }
  if (kind === 'malort') {
    tone(out, t, { freq: 190 * vary(0.1), to: 120, peak: 0.6 * s, decay: 0.09 });
    const glass = 1500 * vary(0.2);
    for (const [partial, peak, decay] of [[1, 0.5, 0.3], [2.32, 0.4, 0.22], [4.25, 0.25, 0.12]]) {
      tone(out, t, { freq: glass * partial, to: glass * partial * 0.995, peak: peak * s, attack: 0.001, decay });
    }
    for (let i = 0; i < 3; i++) tone(out, t + 0.04 + 0.05 * i + 0.03 * Math.random(), { freq: 2600 * vary(0.3), peak: 0.3 * s, attack: 0.001, decay: 0.1 });
    noise(out, t, { type: 'highpass', freq: 5000, peak: 0.35 * s, attack: 0.001, decay: 0.05 });
    return 0.32;
  }
  if (kind === 'ski' || kind === 'pole') {
    for (let i = 0; i < 3; i++) {
      const at = t + 0.045 * i + 0.02 * Math.random();
      tone(out, at, { type: 'triangle', freq: (kind === 'ski' ? 620 : 1150) * vary(0.15), to: kind === 'ski' ? 420 : 900, peak: 0.5 * s, attack: 0.001, decay: 0.05 });
      noise(out, at, { freq: 2800 * vary(0.2), q: 3, peak: 0.5 * s, attack: 0.001, decay: 0.03 });
    }
    return 0.25;
  }
  tone(out, t, { freq: 110, to: 45, peak: 0.9 * s, decay: 0.16 });
  noise(out, t, { type: 'lowpass', freq: 1100, to: 300, peak: 0.9 * s, attack: 0.002, decay: 0.2 });
  const oof = 430 * vary(0.15);
  tone(out, t + 0.02, { type: 'triangle', freq: oof, to: oof * 0.5, peak: 0.6 * s, attack: 0.012, decay: 0.2 });
  noise(out, t + 0.02, { freq: 1300, to: 600, q: 1.5, peak: 0.45 * s, attack: 0.015, decay: 0.2 });
  return 0.35;
}

// A new personal best: horn blasts, cowbells and shimmer over a cheer.
export function record(out, t) {
  horn(out, t, 0.4);
  horn(out, t + 0.5, 0.8);
  for (let i = 0; i < 10; i++) cowbell(out, t + 0.05 + i * 0.1);
  noise(out, t, { type: 'highpass', freq: 6000, peak: 0.2, attack: 0.3, decay: 0.8 });
  return Math.max(1.7, 0.2 + cheer(out, t + 0.2, 0.6));
}

export function whinny(out, t) {
  return horseWhinny(out, t, 0.9);
}

// A rocket whistling up, a bang and a crackle falling.
export function firework(out, t) {
  tone(out, t, { freq: 600, to: 2200, peak: 0.12, attack: 0.05, decay: 0.5 });
  const bang = t + 0.55;
  noise(out, bang, { type: 'lowpass', freq: 3000, to: 200, peak: 0.8, decay: 0.5 });
  tone(out, bang, { freq: 80, to: 40, peak: 0.9, decay: 0.4 });
  for (let i = 0; i < 8; i++) {
    noise(out, bang + 0.1 + Math.random() * 0.6, { type: 'highpass', freq: 5000 * vary(0.2), peak: 0.2, attack: 0.001, decay: 0.03 });
  }
  return 1.4;
}
