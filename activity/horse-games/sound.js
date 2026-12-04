// All the sound of Horse Games, made live with the Web Audio API: the ride's wind, snow and crowd and the one-shot
// effects. There is no music. The game calls `update` every frame, `play` for events and `scene` to set how much wind
// and crowd each screen wants.
// Audio starts on the first tap or key, as browsers insist.

import { settings } from '../settings.js';
import { createChain, masterLevel } from './sound/chain.js';
import * as effects from './sound/effects.js';
import { createRide } from './sound/ride.js';

// The mix. `level` is how loud each sound plays; `most` is how many of it may ring at once.
const MIX = {
  press: { level: 0.45, most: 2 },
  dropIn: { level: 1.1, most: 1 },
  gate: { level: 1.2, most: 3 },
  pop: { level: 0.8, most: 2 },
  grab: { level: 1, most: 2 },
  release: { level: 0.8, most: 2 },
  rotation: { level: 0.8, most: 4 },
  land: { level: 1, most: 2 },
  bail: { level: 1, most: 1 },
  thump: { level: 0.8, most: 4 },
  crunch: { level: 0.9, most: 3 },
  snap: { level: 0.8, most: 2 },
  squeal: { level: 0.7, most: 1 },
  buck: { level: 1, most: 2 },
  knock: { level: 0.9, most: 5 },
  cheer: { level: 1.7, most: 2 },
  ohh: { level: 2, most: 2 },
  record: { level: 1, most: 1 },
  whinny: { level: 1.2, most: 2 },
  firework: { level: 0.7, most: 3 },
  inject: { level: 2, most: 1 },
  smoke: { level: 1.7, most: 1 },
  malort: { level: 1.2, most: 1 },
  twist: { level: 1.6, most: 1 },
};

const SOUNDS = effects;
const BALANCE_NAMES = ['title', 'run', 'air'];

// Plays one sound into `out` at `t`, at its level in the mix. Returns the node it plays through and how long it rings.
function playInto(out, t, sound, detail) {
  const voice = new GainNode(out.context, { gain: MIX[sound].level });
  voice.connect(out);
  const seconds = SOUNDS[sound](voice, t, detail);
  return { voice, seconds };
}

// Renders one-shots, each [name, detail, seconds in], through the same chain as the game. They start RENDER_LEAD
// seconds in, because a fresh compressor holds everything down for its first moments.
export const RENDER_LEAD = 0.3;
const RATE = 44100;

export async function render(cues, seconds = 3) {
  const context = new OfflineAudioContext(1, Math.ceil(RATE * (RENDER_LEAD + seconds)), RATE);
  const chain = createChain(context);
  for (const [name, detail, at = 0] of cues) playInto(chain.effects, RENDER_LEAD + at, name, detail);
  return context.startRendering();
}

// Renders the ride's continuous layers: `frames` is [seconds in, frame] pairs, held until the next one.
export async function renderRide(frames, seconds) {
  const context = new OfflineAudioContext(1, Math.ceil(RATE * (RENDER_LEAD + seconds)), RATE);
  const chain = createChain(context);
  const ride = createRide(context, chain.effects);
  const dt = 1 / 60;
  for (let at = 0; at < seconds; at += dt) {
    const [, frame] = frames.filter(([from]) => from <= at).pop() ?? frames[0];
    ride.update(frame, dt, RENDER_LEAD + at);
  }
  return context.startRendering();
}

export function createSound() {
  let context = null;
  let chain = null;
  let ride = null;
  let wanted = null;
  let muted = false;
  const ringing = {};
  const current = { mode: 'gate', speed: 0, slip: 0, braking: 0, tuck: 0, load: 0, height: 0, landsIn: 99, crowd: 0 };

  function unlock() {
    if (!context) {
      context = new AudioContext();
      chain = createChain(context);
      ride = createRide(context, chain.effects);
      hearMute();
      if (wanted) ride.setScene(wanted);
    }
    if (context.state !== 'running' && !document.hidden) context.resume();
  }

  function hearMute() {
    muted = settings.muted;
    chain?.master.gain.setTargetAtTime(masterLevel(muted), context.currentTime, 0.01);
  }

  function update(frame, dt) {
    if (!context || context.state !== 'running') return;
    if (settings.muted !== muted) hearMute();
    for (const key of Object.keys(current)) current[key] = frame[key] ?? current[key];
    ride.update(current, dt);
  }

  function play(name, detail) {
    if (!context || context.state !== 'running' || settings.muted || !MIX[name]) return;
    if ((ringing[name] ?? 0) >= MIX[name].most) return;
    ringing[name] = (ringing[name] ?? 0) + 1;
    const { voice, seconds } = playInto(chain.effects, context.currentTime, name, detail);
    setTimeout(() => {
      voice.disconnect();
      ringing[name]--;
    }, (seconds + 0.1) * 1000);
  }

  function scene(name) {
    wanted = name;
    if (ride && BALANCE_NAMES.includes(name)) ride.setScene(name);
  }

  addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend();
    else context.resume();
  });

  return { unlock, update, play, scene, hearMute };
}
