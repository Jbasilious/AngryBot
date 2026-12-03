// Jerry: whistled for, heard all the way down the mountain, and then through the window, the dealer and the wall, one straight
// after another. Each recipe plays into `out` at `t` and returns how long it lasts.

import { crack } from './brawl.js';
import { splatter, wet } from './execution.js';
import { glassClink, knock, woodClatter } from './foley.js';
import { envelope, filter, noise, noiseSource, tone, vary, wobble } from './kit.js';
import { quieter, shatter } from './scatter.js';

// With a hoof in the mouth: up, and round, and down.
export function whistle(out, t) {
  const context = out.context;
  const seconds = 0.6;
  const note = new OscillatorNode(context, { frequency: 1350 });
  note.frequency.setValueAtTime(1350, t);
  note.frequency.exponentialRampToValueAtTime(2700, t + 0.2);
  note.frequency.setValueAtTime(2700, t + 0.28);
  note.frequency.exponentialRampToValueAtTime(1500, t + 0.42);
  note.frequency.exponentialRampToValueAtTime(2900, t + seconds);
  note.connect(held(context, t, seconds, 0.6)).connect(out);
  note.start(t);
  note.stop(t + seconds);
  noise(out, t, { freq: 2600, q: 1.5, peak: 0.16, attack: 0.04, decay: seconds - 0.05 });
  return seconds;
}

// `seconds` of wind, skis and gates going by, and a man who has just found out that he cannot stop.
export function jerryComing(out, t, seconds = 3) {
  const context = out.context;
  const wind = new GainNode(context, { gain: 0.6 });
  wobble(context, wind.gain, t, t + seconds, 5.3, 0.25);
  wind.connect(out);
  hiss(wind, t, seconds, 'bandpass', 420, 900, 0.9);
  hiss(out, t, seconds, 'highpass', 3600, 5200, 0.18);
  for (let at = 0.1; at < seconds - 0.3; at += 0.214) noise(out, t + at, { freq: 700, to: 260, q: 0.8, peak: 0.4, attack: 0.05, decay: 0.1 });
  yell(out, t + 0.15, 0.46 * seconds, 330, 470);
  yell(out, t + 0.15 + 0.52 * seconds, 0.48 * seconds - 0.15, 430, 690);
  return seconds;
}

export function windowSmash(out, t) {
  noise(out, t, { type: 'highpass', freq: 1800, peak: 1, attack: 0.001, decay: 0.3 });
  tone(out, t, { freq: 140, to: 50, peak: 0.8, attack: 0.002, decay: 0.2 });
  crack(out, t);
  for (const after of [0, 0.03, 0.09]) shatter(out, t + after);
  for (let i = 0; i < 16; i++) glassClink(quieter(out, 0.5), t + 0.3 + 1.1 * Math.random(), 0.5);
  for (const after of [0.02, 0.35, 0.5]) woodClatter(quieter(out, 0.7), t + after, 0.8);
  return 1.6;
}

// Two bodies in one place, at that speed, and everything he was wearing coming down after.
export function jerryHit(out, t) {
  for (const at of [t, t + 0.02]) noise(out, at, { type: 'highpass', freq: 1700, peak: 0.9, attack: 0.001, decay: 0.06 });
  noise(out, t, { type: 'lowpass', freq: 6000, to: 120, peak: 1, attack: 0.001, decay: 0.8 });
  tone(out, t, { freq: 120, to: 22, peak: 1, attack: 0.002, decay: 1.3 });
  for (const after of [0, 0.03, 0.07, 0.12, 0.19]) wet(out, t + after, 1);
  for (const after of [0.01, 0.06]) crack(out, t + after);
  for (const after of [0.2, 0.55, 0.95]) splatter(out, t + after, 18);
  for (let i = 0; i < 13; i++) {
    const at = t + 0.45 + 1.2 * Math.random();
    const fallen = quieter(out, 0.5);
    if (i % 3) knock(fallen, at, vary(0.4));
    else pole(fallen, at);
  }
  return 2;
}

// Into the panelling up to the binding, and a long time coming to rest.
export function skiInWall(out, t) {
  const context = out.context;
  const seconds = 1.5;
  tone(out, t, { freq: 100, to: 40, peak: 0.9, attack: 0.002, decay: 0.3 });
  crack(out, t);
  woodClatter(out, t + 0.01, 1);
  const twang = new OscillatorNode(context, { type: 'triangle', frequency: 118 });
  wobble(context, twang.frequency, t, t + seconds, 8.4, 30);
  twang.connect(envelope(context, t + 0.02, 0.7, 0.01, seconds - 0.05)).connect(out);
  twang.start(t);
  twang.stop(t + seconds);
  return seconds;
}

// ---------------------------------------------------------------- what they are made of

function hiss(out, t, seconds, type, from, to, loud) {
  const context = out.context;
  const source = noiseSource(context);
  const shape = filter(context, type, from, 0.8);
  shape.frequency.setValueAtTime(from, t);
  shape.frequency.exponentialRampToValueAtTime(to, t + seconds);
  source.connect(shape).connect(held(context, t, seconds, loud)).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds);
}

// An open mouth and everything behind it, its pitch climbing from `from` to `to`.
function yell(out, t, seconds, from, to) {
  const context = out.context;
  const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: from });
  voice.frequency.setValueAtTime(from * 0.8, t);
  voice.frequency.exponentialRampToValueAtTime(from * 1.15, t + 0.12);
  voice.frequency.exponentialRampToValueAtTime(to, t + seconds);
  wobble(context, voice.detune, t, t + seconds, 7.5, 70);
  const throat = new GainNode(context, { gain: 0.75 });
  wobble(context, throat.gain, t, t + seconds, 64, 0.25);
  for (const [freq, q, level] of [[820, 6, 1], [1250, 7, 0.7], [2900, 8, 0.35]]) {
    voice.connect(filter(context, 'bandpass', freq, q)).connect(new GainNode(context, { gain: level })).connect(throat);
  }
  throat.connect(held(context, t, seconds, 0.9)).connect(out);
  voice.start(t);
  voice.stop(t + seconds);
}

// As loud at the end as at the beginning.
function held(context, t, seconds, loud) {
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + 0.05);
  gain.gain.setValueAtTime(loud, t + seconds - 0.05);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  return gain;
}

// Aluminium, on boards.
function pole(out, t) {
  for (const freq of [1250, 2680, 4100]) tone(out, t, { freq: freq * vary(0.04), peak: 0.4, attack: 0.001, decay: 0.22 });
  knock(out, t, 0.5);
}
