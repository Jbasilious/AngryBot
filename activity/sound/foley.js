// Things touching things: cards, bananas, hooves, wood, glass. Each recipe plays into `out` at `t` and returns
// how long it lasts.

import { filter, noise, noiseSource, envelope, tone, vary, wobble } from './kit.js';

// ---- cards

export function cardOut(out, t) {
  noise(out, t, { freq: 2600 * vary(0.15), to: 5200, q: 0.9, peak: 0.6, attack: 0.012, decay: 0.07 });
  return noise(out, t, { type: 'highpass', freq: 6000, peak: 0.25, decay: 0.01 });
}

// A soft snap on felt, never quite the same twice.
export function cardLand(out, t) {
  const at = t + Math.random() * 0.01;
  noise(out, at, { freq: 1800 * vary(0.2), q: 0.8, peak: 0.9 * vary(0.25), decay: 0.03 * vary(0.3) });
  return noise(out, at, { type: 'lowpass', freq: 320, peak: 0.7 * vary(0.2), attack: 0.001, decay: 0.045 });
}

export function cardFlip(out, t) {
  noise(out, t, { freq: 3200, q: 1.2, peak: 0.35, decay: 0.02 });
  noise(out, t + 0.04, { freq: 1400, to: 2600, q: 0.7, peak: 0.12, attack: 0.08, decay: 0.12 });
  return 0.27 + cardLand(out, t + 0.27);
}

export function cardsSwept(out, t) {
  noise(out, t, { freq: 1300, to: 2400, q: 0.6, peak: 0.45, attack: 0.08, decay: 0.38 });
  for (let i = 0; i < 6; i++) {
    noise(out, t + 0.05 + Math.random() * 0.4, { freq: 2200 * vary(0.3), q: 1, peak: 0.25 * vary(0.4), decay: 0.02 });
  }
  return 0.55 + deckTap(out, t + 0.55);
}

export function deckTap(out, t, strength = 1) {
  noise(out, t, { freq: 1100 * vary(0.1), q: 1.5, peak: 0.6 * strength, decay: 0.025 });
  return tone(out, t, { freq: 230 * vary(0.05), to: 160, peak: 0.5 * strength, decay: 0.04 });
}

// ---- bananas

// A soft low thump, a touch higher for every banana already on the pile.
export function bananaLand(out, t, onPile = 0) {
  const lift = 2 ** (Math.min(onPile, 30) / 24);
  tone(out, t, { freq: 150 * lift * vary(0.05), to: 85 * lift, peak: 0.9, attack: 0.002, decay: 0.12 });
  return noise(out, t, { freq: 520 * lift, q: 1.2, peak: 0.5 * vary(0.2), decay: 0.05 });
}

export function bananasFly(out, t) {
  noise(out, t, { freq: 700, to: 2400, q: 0.7, peak: 0.6, attack: 0.12, decay: 0.45 });
  for (let i = 0; i < 14; i++) {
    const at = 0.85 + Math.random() * 0.5;
    const thump = new GainNode(out.context, { gain: 0.5 * vary(0.4) });
    thump.connect(out);
    bananaLand(thump, t + at, Math.floor(Math.random() * 12));
  }
  return 1.5;
}

// ---- hooves and wood

// A hoof on felt, with the wood of the table under it.
export function knock(out, t, strength = 1) {
  tone(out, t, { freq: 190 * vary(0.06), to: 115, peak: 0.9 * strength, decay: 0.09 });
  return noise(out, t, { freq: 950 * vary(0.1), q: 2, peak: 0.55 * strength, decay: 0.03 });
}

// Both hooves come down on the table, a hair apart, and everything on it jumps: the pints on the rail too.
// `strength` from 0 to 1; at 1 it is the biggest sound in the game.
export function slam(out, t, strength = 1) {
  const force = 0.45 + 0.55 * strength;
  const ring = 0.25 + 0.25 * strength;
  for (const at of [t, t + 0.014]) {
    tone(out, at, { freq: 100 - 15 * strength, to: 38, peak: force, attack: 0.002, decay: ring + 0.1 });
    noise(out, at, { type: 'lowpass', freq: 450 + 300 * strength, peak: 0.9 * force, decay: ring });
    noise(out, at, { freq: 1200, q: 1, peak: 0.6 * force, decay: 0.08 });
  }
  for (let i = 0; i < 6 + 10 * strength; i++) {
    const at = t + 0.04 + Math.random() * 0.35;
    const fading = 1 - (at - t) / 0.45;
    noise(out, at, { freq: 1800 * vary(0.4), q: 3, peak: 0.35 * force * fading, decay: 0.025 });
  }
  for (let i = 0; i < 1 + 3 * strength; i++) glassClink(out, t + 0.05 + Math.random() * 0.12, 0.4 * force);
  return ring + 0.3;
}

// Wooden legs juddering across floorboards.
export function chairScrape(out, t, seconds = 0.42) {
  const context = out.context;
  const end = t + seconds;
  const judder = new GainNode(context, { gain: 0.5 });
  wobble(context, judder.gain, t, end, 28 * vary(0.15), 0.45);
  const source = noiseSource(context);
  source.connect(filter(context, 'bandpass', 650 * vary(0.1), 3)).connect(judder);
  const groan = new OscillatorNode(context, { type: 'sawtooth', frequency: 120 * vary(0.1) });
  groan.frequency.setValueAtTime(groan.frequency.value, t);
  groan.frequency.linearRampToValueAtTime(95, end);
  groan.connect(new GainNode(context, { gain: 0.25 })).connect(filter(context, 'bandpass', 800, 5)).connect(judder);
  judder.connect(envelope(context, t, 0.8, 0.04, seconds)).connect(out);
  source.start(t, Math.random());
  groan.start(t);
  source.stop(end + 0.05);
  groan.stop(end + 0.05);
  return seconds + 0.05;
}

export function chairFall(out, t) {
  chairScrape(out, t, 0.25);
  woodClatter(out, t + 0.42, 1);
  woodClatter(out, t + 0.53, 0.45);
  return 0.42 + woodClatter(out, t + 0.6, 0.25);
}

// Wood knocking on wood: a chair hitting the floor, or banging about under a horse.
export function woodClatter(out, t, strength = 1) {
  tone(out, t, { freq: 130 * vary(0.08), to: 75, peak: strength, decay: 0.16 });
  return noise(out, t, { freq: 620 * vary(0.1), q: 1.4, peak: 0.8 * strength, decay: 0.1 });
}

// A wooden chair taking the weight of a horse shifting in it.
export function chairCreak(out, t, strength = 1) {
  const context = out.context;
  const creak = new OscillatorNode(context, { type: 'sawtooth', frequency: 110 * vary(0.25) });
  wobble(context, creak.frequency, t, t + 0.2, 60, 25);
  creak.connect(filter(context, 'bandpass', 750 * vary(0.2), 6))
    .connect(envelope(context, t, 0.7 * strength, 0.04, 0.14))
    .connect(out);
  creak.start(t);
  creak.stop(t + 0.2);
  return 0.2;
}

// A hoof on a wooden floor, walking upright: a hard click and the board under it.
// `weight` above 1 is a heavier landing, as from a jump.
export function step(out, t, weight = 1) {
  noise(out, t, { freq: 1500 * vary(0.15), q: 1.5, peak: 0.5 * vary(0.2), decay: 0.022 });
  return tone(out, t, { freq: (190 - 45 * weight) * vary(0.08), to: 80, peak: 0.6 * weight, decay: 0.07 * weight });
}

// A hoof driven into the boards at a run: the floor booms under it.
export function charge(out, t) {
  noise(out, t, { freq: 1300 * vary(0.15), q: 1.2, peak: 0.6 * vary(0.15), decay: 0.025 });
  noise(out, t, { type: 'lowpass', freq: 500, peak: 0.6, decay: 0.08 });
  return tone(out, t, { freq: 110 * vary(0.1), to: 55, peak: 1, decay: 0.12 });
}

// A horse going down on the boards, chair and all.
export function thud(out, t) {
  tone(out, t, { freq: 72, to: 34, peak: 1, attack: 0.004, decay: 0.5 });
  noise(out, t, { type: 'lowpass', freq: 320, peak: 1, decay: 0.3 });
  woodClatter(out, t + 0.01, 0.6);
  noise(out, t + 0.2, { type: 'lowpass', freq: 400, peak: 0.35, decay: 0.12 });
  return 0.55;
}

// The head meeting the table: a dull knock, cushioned.
export function headDown(out, t, strength = 1) {
  tone(out, t, { freq: 120 * vary(0.05), to: 70, peak: strength, decay: 0.15 });
  return noise(out, t, { type: 'lowpass', freq: 600, peak: 0.6 * strength, decay: 0.07 });
}

export function lowThud(out, t) {
  tone(out, t, { freq: 85, to: 48, peak: 1, attack: 0.004, decay: 0.3 });
  return noise(out, t, { type: 'lowpass', freq: 380, peak: 0.6, decay: 0.12 });
}

export function clap(out, t, strength = 1) {
  noise(out, t, { freq: 1700 * vary(0.15), q: 1.2, peak: strength, decay: 0.04 * vary(0.2) });
  return noise(out, t, { freq: 3600, q: 1.5, peak: 0.4 * strength, decay: 0.012 });
}

// Hoof struck on hoof: a hard, hollow clack.
export function hoofClap(out, t, strength = 1) {
  noise(out, t, { freq: 2200 * vary(0.1), q: 2, peak: 0.8 * strength, decay: 0.03 });
  return tone(out, t, { freq: 620 * vary(0.08), to: 480, peak: 0.4 * strength, decay: 0.05 });
}

export function feltBrush(out, t, strength = 1) {
  return noise(out, t, { freq: 1500 * vary(0.15), q: 0.7, peak: 0.5 * strength, attack: 0.05, decay: 0.16 });
}

export function pat(out, t, strength = 1) {
  return noise(out, t, { type: 'lowpass', freq: 450, peak: strength, decay: 0.05 });
}

export function rasp(out, t, strength = 1) {
  return noise(out, t, { freq: 3200 * vary(0.2), q: 1.5, peak: 0.35 * strength, attack: 0.02, decay: 0.06 });
}

// A hoof slapped on a horse's own neck: flesh, not wood.
export function slap(out, t) {
  noise(out, t, { freq: 900 * vary(0.1), q: 1, peak: 0.9, decay: 0.05 });
  return tone(out, t, { freq: 140, to: 90, peak: 0.4, decay: 0.06 });
}

// A neck cracking: a few dry ticks almost on top of each other.
export function neckCrack(out, t) {
  for (const after of [0, 0.012, 0.03]) noise(out, t + after * vary(0.3), { freq: 2600 * vary(0.2), q: 3, peak: 0.8, decay: 0.012 });
  return 0.05;
}

// ---- the pint

export function glassClink(out, t, strength = 1) {
  tone(out, t, { freq: 2750 * vary(0.03), peak: 0.25 * strength, decay: 0.18 });
  return tone(out, t, { freq: 4130 * vary(0.03), peak: 0.12 * strength, decay: 0.1 });
}

// Beer drawn through the lips over `seconds`.
export function sip(out, t, seconds) {
  return noise(out, t, { freq: 1300, to: 700, q: 1.5, peak: 0.35, attack: 0.05, decay: seconds });
}

export function gulp(out, t) {
  tone(out, t, { freq: 240 * vary(0.1), to: 120, peak: 0.7, attack: 0.01, decay: 0.08 });
  return noise(out, t, { freq: 420, q: 2, peak: 0.3, attack: 0.01, decay: 0.06 });
}

// ---- the interface

export function press(out, t) {
  noise(out, t, { type: 'highpass', freq: 4000, peak: 0.5, decay: 0.008 });
  return tone(out, t, { freq: 2200, peak: 0.3, decay: 0.012 });
}

export function refuse(out, t) {
  tone(out, t, { freq: 165, to: 120, peak: 0.9, decay: 0.1 });
  return noise(out, t, { type: 'lowpass', freq: 500, peak: 0.6, decay: 0.045 });
}
