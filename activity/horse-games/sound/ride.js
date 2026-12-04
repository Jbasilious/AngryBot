// The sounds that run the whole ride: wind, the board gliding on the snow, the edge biting in a carve and the crowd.
// Every layer is a few nodes made once; each frame only moves their targets, so nothing clicks and nothing is built.

import { filter, noiseSource, wobble } from '../../sound/kit.js';

const FOREVER = 1e9;
const REFRESH = 1 / 30;
const BED_LEVEL = 0.5;

// How much wind and crowd each scene wants: little wind on the title screen, the most in the air.
const BALANCE = {
  title: { wind: 0.4, crowd: 0.8 },
  run: { wind: 1, crowd: 1 },
  air: { wind: 1.15, crowd: 1.25 },
};

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function aim(param, value, now, seconds = 0.12) {
  param.setTargetAtTime(value, now, seconds);
}

// Noise through a run of nodes. Returns the last one.
function hiss(context, nodes) {
  const source = noiseSource(context);
  let last = source;
  for (const node of nodes) last = last.connect(node);
  source.start(0, Math.random() * 1.8);
  return last;
}

function gain(context, value = 0) {
  return new GainNode(context, { gain: value });
}

// How far into the air the rider is, 0 to 1.
function airborne({ mode, height }) {
  if (mode === 'air') return 1;
  return mode === 'tumble' ? clamp(height / 6) : 0;
}

// How much of the board is on the snow: on a run, none while it is in a hop, and half of it while tumbling.
function grounded({ mode, height }) {
  if (mode === 'snow') return clamp(1 - height / 1.5);
  return mode === 'tumble' ? 0.5 * clamp(1 - height / 1.5) : 0;
}

function createWind(context, out, balance) {
  const gust = gain(context, 1);
  wobble(context, gust.gain, 0, FOREVER, 0.8, 0.08);
  gust.connect(out);
  const body = filter(context, 'bandpass', 600, 0.6);
  const hollow = filter(context, 'bandpass', 300, 4);
  const low = filter(context, 'lowpass', 300, 0.7);
  const bodyLevel = hiss(context, [body, gain(context)]);
  const hollowLevel = hiss(context, [hollow, gain(context)]);
  const lowLevel = hiss(context, [low, gain(context)]);
  for (const level of [bodyLevel, hollowLevel, lowLevel]) level.connect(gust);
  let nextGust = 0;

  return (frame, now) => {
    const { speed, tuck } = frame;
    const wind = (0.03 + 0.55 * (clamp(speed, 0, 90) / 50) ** 1.7) * (1 - 0.1 * tuck) * balance.wind;
    const air = airborne(frame);
    aim(body.frequency, 260 + 28 * speed, now, 0.15);
    aim(hollow.frequency, 160 + 6 * speed, now, 0.15);
    aim(low.frequency, 250 + 3 * speed, now, 0.15);
    aim(bodyLevel.gain, wind * (1 - 0.25 * air), now, 0.15);
    aim(hollowLevel.gain, wind * (0.1 + 0.9 * air) * 0.8, now, 0.3);
    aim(lowLevel.gain, wind * (0.15 + 0.85 * air) * 0.7, now, 0.3);
    if (now >= nextGust) {
      aim(gust.gain, 0.6 + 0.55 * Math.random(), now, 0.6);
      nextGust = now + 0.7 + 1.8 * Math.random();
    }
  };
}

// Edges running over groomed corduroy: a hiss, a rumble, and a ridge ticking past faster the faster it goes.
function createGlide(context, out) {
  const hissing = filter(context, 'bandpass', 3000, 0.5);
  const ridges = gain(context, 0.65);
  const ticking = new OscillatorNode(context, { type: 'triangle', frequency: 30 });
  const depth = gain(context, 0.35);
  ticking.connect(depth).connect(ridges.gain);
  ticking.start();
  const hissLevel = hiss(context, [hissing, filter(context, 'highpass', 1500), ridges, gain(context)]);
  const rumbleLevel = hiss(context, [filter(context, 'lowpass', 180), gain(context)]);
  hissLevel.connect(out);
  rumbleLevel.connect(out);

  return (frame, now) => {
    const { speed, tuck } = frame;
    const ground = grounded(frame);
    const run = clamp(speed / 50) ** 0.9 * ground;
    aim(hissing.frequency, 2200 + 40 * speed, now);
    aim(ticking.frequency, 14 + 0.9 * speed, now);
    aim(hissLevel.gain, 0.5 * run * (1 + 0.25 * tuck), now);
    aim(rumbleLevel.gain, 0.3 * run, now);
  };
}

// The edge digging in: gritty spray and a scrape, from sliding sideways and from braking.
function createCarve(context, out) {
  const grit = filter(context, 'bandpass', 2600, 1.2);
  const crackle = gain(context, 0.6);
  for (const rate of [38, 59]) {
    const flutter = new OscillatorNode(context, { type: 'sawtooth', frequency: rate });
    flutter.connect(gain(context, 0.25)).connect(crackle.gain);
    flutter.start();
  }
  const gritLevel = hiss(context, [grit, crackle, gain(context)]);
  const sprayLevel = hiss(context, [filter(context, 'highpass', 4500), gain(context)]);
  const scrapeLevel = hiss(context, [filter(context, 'bandpass', 900, 2), gain(context)]);
  for (const level of [gritLevel, sprayLevel, scrapeLevel]) level.connect(out);

  return (frame, now) => {
    const { speed, slip, braking } = frame;
    const side = clamp(Math.abs(slip) / 8);
    const amount = clamp(side + 0.8 * braking) * clamp(speed / 12) * grounded(frame);
    aim(grit.frequency, 1800 + 250 * Math.abs(slip), now);
    aim(gritLevel.gain, 0.4 * amount ** 0.8, now);
    aim(sprayLevel.gain, 0.3 * amount, now);
    aim(scrapeLevel.gain, 0.22 * amount ** 1.5, now);
  };
}

// A stadium of people a long way off, closer as `crowd` rises, swelling as the landing comes.
function createCrowd(context, out, balance) {
  const swell = gain(context, 1);
  wobble(context, swell.gain, 0, FOREVER, 0.11, 0.25);
  swell.connect(out);
  const murmur = filter(context, 'bandpass', 420, 0.8);
  const voices = filter(context, 'bandpass', 1400, 1.6);
  const murmurLevel = hiss(context, [murmur, filter(context, 'lowpass', 900), gain(context)]);
  const voicesLevel = hiss(context, [voices, filter(context, 'lowpass', 3000), gain(context)]);
  murmurLevel.connect(swell);
  voicesLevel.connect(swell);

  return ({ mode, crowd, landsIn }, now) => {
    const near = clamp(crowd);
    const anticipation = mode === 'air' ? clamp(1 - landsIn / 3.5) ** 1.6 * (0.3 + 0.7 * near) : 0;
    const level = (0.04 * near + 0.9 * near ** 1.4 + anticipation) * balance.crowd;
    aim(murmur.frequency, 380 + 500 * level, now, 0.3);
    aim(voices.frequency, 1000 + 600 * near + 1500 * anticipation, now, 0.3);
    aim(murmurLevel.gain, 0.5 * level, now, 0.25);
    aim(voicesLevel.gain, level * (0.25 + 0.6 * anticipation), now, 0.25);
  };
}

export function createRide(context, out) {
  const bed = gain(context, BED_LEVEL);
  bed.connect(out);
  const balance = { ...BALANCE.run };
  const layers = [createWind, createGlide, createCarve, createCrowd].map((create) => create(context, bed, balance));
  let waited = REFRESH;
  return {
    setScene(name) {
      Object.assign(balance, BALANCE[name]);
    },
    update(frame, dt, now = context.currentTime) {
      waited += dt;
      if (waited < REFRESH) return;
      waited = 0;
      for (const layer of layers) layer(frame, now);
    },
  };
}
