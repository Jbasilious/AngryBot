// A call to Tel Aviv: the phone, the order, the satellite winding up, and what comes down on the dealer. Each recipe plays into
// `out` at `t` and returns how long it lasts.

import { crack } from './brawl.js';
import { splatter, wet } from './execution.js';
import { glassClink, knock, woodClatter } from './foley.js';
import { filter, noise, noiseSource, tone, wobble } from './kit.js';
import { quieter } from './scatter.js';

// Out of wherever a horse keeps one.
export function phoneOut(out, t) {
  noise(out, t, { freq: 1500, to: 4200, q: 1.2, peak: 0.6, attack: 0.07, decay: 0.12 });
  click(out, t + 0.2, 0.5);
  return 0.4;
}

// Three keys, `gap` seconds apart, each its own pair of notes.
export function phoneDial(out, t, gap = 0.2) {
  [[697, 1336], [852, 1209], [770, 1477]].forEach(([low, high], n) => {
    for (const freq of [low, high]) tone(out, t + (n + 1) * gap, { freq, peak: 0.3, attack: 0.005, decay: 0.11 });
  });
  return 4 * gap;
}

// Heard from the ear it is held to.
export function phoneRing(out, t) {
  const small = filter(out.context, 'bandpass', 1100, 1.2);
  small.connect(out);
  for (const from of [0, 0.36]) {
    for (const freq of [400, 450]) held(new OscillatorNode(out.context, { frequency: freq }), t + from, 0.26, 0.5).connect(small);
  }
  return 0.7;
}

// Picked up: the line opening, and somebody breathing on it.
export function phoneAnswered(out, t) {
  click(out, t, 1);
  noise(out, t + 0.08, { freq: 1300, q: 3, peak: 0.25, attack: 0.1, decay: 0.5 });
  for (const [after, freq] of [[0.18, 150], [0.36, 132], [0.5, 118]]) tone(out, t + after, { type: 'sawtooth', freq, to: freq * 0.8, peak: 0.16, attack: 0.02, decay: 0.12 });
  return 0.8;
}

// A hoof on the button, the desk under it, and the alarm it sets off.
export function orderGiven(out, t) {
  const context = out.context;
  const seconds = 0.55;
  knock(out, t, 1.4);
  tone(out, t, { freq: 95, to: 40, peak: 0.9, attack: 0.002, decay: 0.3 });
  click(out, t + 0.01, 1);
  const horn = new OscillatorNode(context, { type: 'sawtooth', frequency: 520 });
  for (let at = 0; at < seconds; at += 0.18) {
    horn.frequency.setValueAtTime(520, t + 0.05 + at);
    horn.frequency.setValueAtTime(390, t + 0.14 + at);
  }
  held(horn, t + 0.05, seconds, 0.3).connect(filter(context, 'lowpass', 1800, 2)).connect(out);
  return 0.05 + seconds;
}

// It comes round on its motors, and something in it winds up over `seconds`.
export function satelliteCharge(out, t, seconds = 1.6) {
  const context = out.context;
  const motor = new OscillatorNode(context, { type: 'sawtooth', frequency: 70 });
  motor.frequency.linearRampToValueAtTime(105, t + 0.5 * seconds);
  held(motor, t, 0.55 * seconds, 0.4).connect(filter(context, 'lowpass', 600, 2)).connect(out);
  click(out, t + 0.55 * seconds, 1);
  for (const detune of [0, 28]) tone(out, t + 0.4 * seconds, { type: 'triangle', freq: 180, to: 3400, detune, peak: 0.3, attack: 0.6 * seconds - 0.02, decay: 0.05 });
  noise(out, t + 0.4 * seconds, { freq: 500, to: 5200, q: 2, peak: 0.4, attack: 0.6 * seconds - 0.02, decay: 0.05 });
  return seconds + 0.05;
}

export function laserFire(out, t) {
  noise(out, t, { type: 'highpass', freq: 2400, peak: 0.9, attack: 0.001, decay: 0.07 });
  for (const detune of [0, 40]) tone(out, t, { type: 'sawtooth', freq: 2600, to: 120, detune, peak: 0.4, attack: 0.002, decay: 0.4 });
  tone(out, t, { freq: 110, to: 34, peak: 1, attack: 0.004, decay: 0.7 });
  return 0.7;
}

// The beam for `seconds`: the crack of it landing, the roar of it, a horse boiling off in it, and the rest of the horse coming
// down afterward.
export function laserStrike(out, t, seconds = 1.2) {
  const context = out.context;
  for (const at of [t, t + 0.03]) noise(out, at, { type: 'highpass', freq: 1800, peak: 1, attack: 0.001, decay: 0.07 });
  noise(out, t, { type: 'lowpass', freq: 7000, to: 120, peak: 1, attack: 0.001, decay: 0.9 });
  tone(out, t, { freq: 115, to: 22, peak: 1, attack: 0.002, decay: 1.8 });
  crack(out, t);
  for (const after of [0.02, 0.2]) woodClatter(quieter(out, 0.7), t + after, 0.9);

  const roar = new OscillatorNode(context, { type: 'sawtooth', frequency: 58 });
  wobble(context, roar.frequency, t, t + seconds, 31, 6);
  held(roar, t, seconds, 0.6).connect(filter(context, 'lowpass', 900, 3)).connect(out);
  const whine = new OscillatorNode(context, { type: 'square', frequency: 1900 });
  wobble(context, whine.frequency, t, t + seconds, 47, 140);
  held(whine, t, seconds, 0.09).connect(filter(context, 'bandpass', 2100, 3)).connect(out);
  const sizzle = held(noiseSource(context), t, seconds, 0.4);
  wobble(context, sizzle.gain, t, t + seconds, 23, 0.15);
  sizzle.connect(filter(context, 'highpass', 3200)).connect(out);

  for (const after of [0, 0.04, 0.1, 0.18]) wet(out, t + after, 1);
  for (const after of [0.3, 0.7, 1.1, 1.5]) splatter(quieter(out, 1 - 0.4 * after), t + after, 16);
  for (let i = 0; i < 5; i++) glassClink(out, t + 0.1 + Math.random() * 0.5, 0.25);
  return Math.max(seconds, 2.1);
}

export function phoneShut(out, t) {
  tone(out, t, { freq: 620, to: 410, peak: 0.25, attack: 0.004, decay: 0.12 });
  click(out, t + 0.16, 0.8);
  return 0.3;
}

// ---------------------------------------------------------------- what they are made of

function click(out, t, strength) {
  noise(out, t, { type: 'highpass', freq: 3200, peak: 0.7 * strength, attack: 0.001, decay: 0.012 });
  tone(out, t, { freq: 1700, to: 900, peak: 0.2 * strength, attack: 0.001, decay: 0.03 });
}

// `source` for `seconds`, as loud at the end as at the beginning. Returns what it comes out of, to be sent on.
function held(source, t, seconds, loud) {
  const gain = new GainNode(source.context, { gain: 0 });
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + 0.03);
  gain.gain.setValueAtTime(loud, t + seconds - 0.05);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  source.connect(gain);
  if (source instanceof AudioBufferSourceNode) source.start(t, Math.random());
  else source.start(t);
  source.stop(t + seconds);
  return gain;
}
