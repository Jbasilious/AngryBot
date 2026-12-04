// The dealer rendered down: a hoof on a lever, a long way to fall, a vat on the boil, and then nothing louder than a match. Each
// recipe plays into `out` at `t` and returns how long it lasts.

import { steel, wet } from './execution.js';
import { glassClink, knock, thud, woodClatter } from './foley.js';
import { envelope, filter, noise, noiseSource, tone, vary, wobble } from './kit.js';
import { quieter } from './scatter.js';
import { whinny } from './voice.js';

// One hoof on floorboards with nothing under them.
export function stamp(out, t) {
  knock(out, t, 1.1);
  tone(out, t, { freq: 105, to: 48, peak: 1, attack: 0.002, decay: 0.45 });
  steel(out, t + 0.08, 0.5);
  return 0.5;
}

// Both leaves drop, and swing on their hinges over whatever is going on down there.
export function hatchOpen(out, t) {
  steel(out, t, 1);
  for (const [after, strength] of [[0.03, 1], [0.07, 0.8], [0.3, 0.45], [0.52, 0.25]]) woodClatter(out, t + after, strength);
  noise(out, t + 0.05, { type: 'lowpass', freq: 250, to: 900, peak: 0.6, attack: 0.15, decay: 0.7 });
  return 1;
}

// `seconds` of horse, going away.
export function fallDown(out, t, seconds = 1) {
  const far = filter(out.context, 'lowpass', 5000);
  far.frequency.setValueAtTime(5000, t);
  far.frequency.exponentialRampToValueAtTime(1100, t + seconds);
  far.connect(out);
  whinny(far, t, 0.7);
  noise(out, t, { freq: 300, to: 1400, q: 0.7, peak: 0.7, attack: 0.85 * seconds, decay: 0.15 * seconds });
  return Math.max(seconds, 1.2);
}

export function splash(out, t) {
  tone(out, t, { freq: 130, to: 34, peak: 1, attack: 0.003, decay: 0.5 });
  noise(out, t, { type: 'lowpass', freq: 3800, to: 260, peak: 1, attack: 0.004, decay: 0.75 });
  noise(out, t + 0.05, { type: 'highpass', freq: 2800, peak: 0.45, attack: 0.04, decay: 0.9 });
  wet(out, t + 0.04, 1);
  for (let i = 0; i < 14; i++) bubble(quieter(out, 0.9), t + 0.3 + 0.7 * Math.random(), vary(0.4));
  return 1.3;
}

// `seconds` of a horse coming apart in hot fat, most of the noise being the fat.
export function melting(out, t, seconds = 2.3) {
  boiling(out, t, seconds, 24, 0.8);
  sizzle(out, t, seconds, 0.4, 0.2);
  return seconds;
}

// The same with nobody in it, thicker and lower, as the steam comes off it.
export function reducing(out, t, seconds = 1) {
  boiling(out, t, seconds, 38, 0.55);
  sizzle(out, t, seconds, 0.3, 0.6);
  return seconds;
}

// Several hundredweight of iron going over on its axle.
export function vatTips(out, t) {
  const context = out.context;
  const seconds = 0.7;
  const groan = new OscillatorNode(context, { type: 'sawtooth', frequency: 62 });
  groan.frequency.linearRampToValueAtTime(96, t + seconds);
  wobble(context, groan.frequency, t, t + seconds, 17, 14);
  groan.connect(filter(context, 'bandpass', 520, 4)).connect(envelope(context, t, 1, 0.5, seconds - 0.5)).connect(out);
  groan.start(t);
  groan.stop(t + seconds);
  for (let at = 0.04; at < seconds - 0.1; at += 0.085) steel(quieter(out, 0.35), t + at, 0.6);
  return seconds;
}

// Into a jar, the note of it climbing as it fills.
export function pouring(out, t, seconds = 1.2) {
  const context = out.context;
  const from = t + 0.3;
  const source = noiseSource(context);
  const neck = filter(context, 'bandpass', 420, 5);
  neck.frequency.setValueAtTime(420, from);
  neck.frequency.exponentialRampToValueAtTime(1500, from + seconds);
  const flow = steady(context, from, seconds, 1);
  wobble(context, flow.gain, from + 0.1, from + seconds - 0.1, 11, 0.25);
  source.connect(neck).connect(flow).connect(out);
  source.start(from, Math.random());
  source.stop(from + seconds);
  for (let at = 0.05; at < seconds; at += 0.07 * vary(0.5)) bubble(quieter(out, 0.5), from + at, 0.9 + at / seconds);
  return 0.3 + seconds;
}

export function hatchShut(out, t) {
  woodClatter(out, t, 1);
  woodClatter(out, t + 0.04, 0.7);
  tone(out, t, { freq: 95, to: 45, peak: 0.7, attack: 0.002, decay: 0.3 });
  steel(out, t + 0.1, 0.6);
  return 0.4;
}

// Along the jaw, and up it goes.
export function matchStrike(out, t) {
  noise(out, t, { freq: 2600, to: 4800, q: 1.2, peak: 0.8, attack: 0.03, decay: 0.12 });
  noise(out, t + 0.1, { type: 'highpass', freq: 1900, to: 900, peak: 0.9, attack: 0.02, decay: 0.45 });
  noise(out, t + 0.1, { type: 'lowpass', freq: 500, peak: 0.6, attack: 0.03, decay: 0.3 });
  return 0.6;
}

export function candleLit(out, t) {
  noise(out, t, { type: 'lowpass', freq: 900, to: 260, peak: 1, attack: 0.05, decay: 0.35 });
  for (let i = 0; i < 5; i++) noise(out, t + 0.08 + 0.4 * Math.random(), { freq: 3200 * vary(0.3), q: 3, peak: 0.3, decay: 0.012 });
  return 0.55;
}

// Heavy glass, on felt.
export function jarDown(out, t) {
  thud(quieter(out, 0.3), t);
  knock(out, t, 0.6);
  glassClink(out, t, 0.8);
  return 0.4;
}

// ---------------------------------------------------------------- what they are made of

// `seconds` of it, `often` bubbles in each, `pitch` being how small they are.
function boiling(out, t, seconds, often, pitch) {
  const context = out.context;
  const source = noiseSource(context);
  const roll = steady(context, t, seconds, 0.8);
  wobble(context, roll.gain, t, t + seconds, 6.3, 0.2);
  source.connect(filter(context, 'lowpass', 260, 2)).connect(roll).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds);
  for (let i = 0; i < often * seconds; i++) bubble(quieter(out, 0.8), t + Math.random() * (seconds - 0.12), pitch * vary(0.45));
}

// One coming up and going.
function bubble(out, t, pitch) {
  tone(out, t, { freq: 210 * pitch, to: 520 * pitch, peak: 0.5, attack: 0.012, decay: 0.07 });
}

function sizzle(out, t, seconds, from, to) {
  const context = out.context;
  const source = noiseSource(context);
  const level = new GainNode(context, { gain: 0 });
  level.gain.setValueAtTime(0, t);
  level.gain.linearRampToValueAtTime(from, t + 0.08);
  level.gain.linearRampToValueAtTime(to, t + seconds - 0.1);
  level.gain.linearRampToValueAtTime(0, t + seconds);
  source.connect(filter(context, 'highpass', 4200)).connect(level).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds);
}

// As loud at the end as at the beginning.
function steady(context, t, seconds, loud) {
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + 0.05);
  gain.gain.setValueAtTime(loud, t + seconds - 0.08);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  return gain;
}
