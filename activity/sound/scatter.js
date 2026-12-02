// Everything on the table sent flying at once and coming down over a second and a half: cards fluttering onto
// felt and floor, bananas thumping and rolling, pints going over, and one of them breaking.

import { bananaLand, cardLand, glassClink, knock } from './foley.js';
import { filter, noise, noiseSource, envelope, tone, vary, wobble } from './kit.js';

const SECONDS = 1.5;

export function scatter(out, t) {
  noise(out, t, { freq: 600, to: 2200, q: 0.6, peak: 0.7, attack: 0.03, decay: 0.35 });
  flutter(out, t + 0.05, 0.7);
  for (let i = 0; i < 12; i++) cardLand(quieter(out, 0.6), t + 0.25 + Math.random() * (SECONDS - 0.35));
  for (let i = 0; i < 10; i++) bananaLand(quieter(out, 0.8), t + 0.3 + Math.random() * 0.9, Math.floor(Math.random() * 8));
  roll(out, t + 0.5, 0.6);
  roll(out, t + 0.75, 0.5);
  for (const at of [0.18, 0.32]) spill(out, t + at);
  shatter(out, t + 0.55);
  return SECONDS + 0.3;
}

export function quieter(out, level) {
  const gain = new GainNode(out.context, { gain: level * vary(0.3) });
  gain.connect(out);
  return gain;
}

// Cards in the air: a papery flapping that thins out as they come down.
export function flutter(out, t, seconds) {
  const context = out.context;
  const flap = new GainNode(context, { gain: 0.5 });
  wobble(context, flap.gain, t, t + seconds, 22, 0.45);
  const source = noiseSource(context);
  source.connect(filter(context, 'bandpass', 3000, 0.8)).connect(flap).connect(envelope(context, t, 0.5, 0.05, seconds)).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds + 0.06);
}

// A banana rolling away across the boards.
function roll(out, t, seconds) {
  const context = out.context;
  const tumble = new GainNode(context, { gain: 0.5 });
  wobble(context, tumble.gain, t, t + seconds, 9 * vary(0.2), 0.45);
  const source = noiseSource(context);
  source.connect(filter(context, 'lowpass', 380)).connect(tumble).connect(envelope(context, t, 1.2, 0.04, seconds)).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds + 0.05);
}

// A pint going over: the glass on the wood, and the beer going everywhere.
function spill(out, t) {
  glassClink(out, t, 0.9);
  knock(out, t + 0.01, 0.6);
  noise(out, t + 0.04, { freq: 900, to: 400, q: 0.7, peak: 0.45, attack: 0.03, decay: 0.4 });
}

// A pint glass breaking on the floor: a bright crack, then the pieces skittering.
export function shatter(out, t) {
  noise(out, t, { type: 'highpass', freq: 2500, peak: 1, decay: 0.2 });
  tone(out, t, { freq: 160, to: 90, peak: 0.6, decay: 0.08 });
  for (let i = 0; i < 5; i++) tone(out, t, { freq: 3000 + Math.random() * 6000, peak: 0.25, decay: 0.08 + Math.random() * 0.15 });
  for (let i = 0; i < 9; i++) {
    tone(out, t + 0.06 + Math.random() * 0.45, { freq: 4000 + Math.random() * 5000, peak: 0.15 * vary(0.5), decay: 0.04 });
  }
}
