// The stadium crowd: a roar with whistles, cowbells, air horns and the odd horse in it, and the groan when it goes wrong.

import { envelope, filter, noise, noiseSource, tone, vary, wobble } from '../../sound/kit.js';
import { whinny } from '../../sound/voice.js';

const clamp = (value) => Math.min(1, Math.max(0, value));

// A roar that lasts about a second at 0 and four at 1.
export function cheer(out, t, strength = 1) {
  const s = clamp(strength);
  const seconds = 0.9 + 3.1 * s;
  roar(out, t, s, seconds);
  for (let i = 0; i < Math.round(3 * s); i++) whistle(out, t + 0.15 + Math.random() * seconds * 0.6);
  if (s > 0.2) {
    for (let i = 0; i < Math.round(11 * s); i++) cowbell(out, t + 0.1 + Math.random() * seconds * 0.8);
  }
  if (s > 0.5) {
    for (let i = 0; i < (s > 0.85 ? 2 : 1); i++) horn(out, t + 0.1 + Math.random() * seconds * 0.5);
  }
  if (s > 0.3) {
    for (let i = 0; i < (s > 0.7 ? 2 : 1); i++) horseInTheCrowd(out, t + 0.2 + Math.random() * seconds * 0.55);
  }
  return seconds + 0.1;
}

function roar(out, t, s, seconds) {
  const context = out.context;
  const loud = 0.4 + 0.6 * s;
  noise(out, t, { freq: 300, q: 0.8, peak: 0.55 * loud, attack: 0.3, decay: seconds - 0.3 });
  noise(out, t, { freq: 650, to: 950, q: 0.7, peak: 0.9 * loud, attack: 0.25, decay: seconds - 0.25 });
  noise(out, t, { freq: 1700, to: 1200, q: 1.1, peak: 0.45 * loud, attack: 0.22, decay: seconds - 0.22 });
  const voices = new GainNode(context, { gain: 0.65 });
  wobble(context, voices.gain, t, t + seconds, 6.5 * vary(0.15), 0.35);
  const source = noiseSource(context);
  source.connect(filter(context, 'bandpass', 1000, 2.5)).connect(voices).connect(envelope(context, t, 0.5 * loud, 0.2, seconds - 0.2)).connect(out);
  source.start(t, Math.random() * 1.8);
  source.stop(t + seconds);
}

function whistle(out, t) {
  const freq = 2400 * vary(0.2);
  tone(out, t, { freq, to: freq * 1.18, peak: 0.12, attack: 0.02, decay: 0.3 * vary(0.3) });
}

export function cowbell(out, t) {
  const pitch = vary(0.05);
  tone(out, t, { type: 'square', freq: 587 * pitch, peak: 0.1, decay: 0.09 });
  tone(out, t, { type: 'square', freq: 845 * pitch, peak: 0.08, decay: 0.07 });
}

// An air horn: three saws in a chord, blared flat.
export function horn(out, t, seconds = 0.5 + Math.random() * 0.4) {
  const context = out.context;
  const end = t + seconds;
  const dull = filter(context, 'lowpass', 1800);
  dull.connect(envelope(context, t, 0.2, 0.04, seconds)).connect(out);
  for (const freq of [233, 311, 370]) {
    const oscillator = new OscillatorNode(context, { type: 'sawtooth', frequency: freq * vary(0.01) });
    oscillator.connect(dull);
    oscillator.start(t);
    oscillator.stop(end + 0.05);
  }
  return seconds;
}

function horseInTheCrowd(out, t) {
  const far = new GainNode(out.context, { gain: 0.3 });
  far.connect(filter(out.context, 'lowpass', 3200)).connect(out);
  whinny(far, t, 0.8);
}

// The crowd going "ohhh": a handful of voices sagging together under the vowel.
export function ohh(out, t, strength = 1) {
  const context = out.context;
  const seconds = 1.1;
  const voices = new GainNode(context);
  for (let i = 0; i < 5; i++) {
    const from = 240 * vary(0.15);
    const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: from });
    voice.frequency.setValueAtTime(from, t);
    voice.frequency.exponentialRampToValueAtTime(from * 0.72, t + seconds);
    voice.connect(voices);
    voice.start(t);
    voice.stop(t + seconds + 0.05);
  }
  const shaped = envelope(context, t, 0.16 * strength, 0.14, seconds - 0.14);
  for (const [freq, q, level] of [[520, 4, 1], [1000, 5, 0.5]]) {
    voices.connect(filter(context, 'bandpass', freq, q)).connect(new GainNode(context, { gain: level })).connect(shaped);
  }
  shaped.connect(out);
  noise(out, t, { freq: 420, to: 300, q: 0.9, peak: 0.4 * strength, attack: 0.12, decay: seconds - 0.12 });
  return seconds + 0.1;
}
