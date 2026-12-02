// Gestures a player makes when its hand is settled: winning, pushing, and losing from a little to a lot.

import { ARMS_FLOPPED, arm, arms, bendOver } from './body.js';
import { keys, smooth, startle, swell, taps } from './curves.js';
import { armsFolded } from './moods.js';

// The moments in the `tantrum` gesture when the hooves hit the table, in order.
export const TANTRUM_SLAMS = [0.15, 0.33, 0.55];

// Each slam rears up from `from`, has the hooves highest at `top`, and hits at its moment, `force` hard.
const SLAMS = [
  { from: 0, top: 0.1, hit: TANTRUM_SLAMS[0], force: 0.75 },
  { from: 0.19, top: 0.27, hit: TANTRUM_SLAMS[1], force: 0.9 },
  { from: 0.37, top: 0.48, hit: TANTRUM_SLAMS[2], force: 1.15 },
];

const ARM_UP = [2.3, 0.2, -0.35];
const HOOF_OVER_EYES = [0.46, 0.81, 0.4, 0, 0.98];

export const RESULTS = {
  // A win: punches the air, then pulls it down.
  pump(rig, k) {
    const up = keys(k, [0, 0], [0.18, 1], [0.32, 0], [0.48, 1], [0.62, 0], [0.75, 1], [0.92, 0]);
    const cocked = keys(k, [0, 0], [0.12, 1], [0.92, 1], [1, 0]);
    arm(rig, 1, [1.0, 2.2, -0.3], cocked * (1 - up));
    arm(rig, 1, ARM_UP, cocked * up);
    rig.neck.rotation.x -= 0.25 * up * cocked;
    rig.body.rotation.x -= 0.06 * cocked;
    rig.body.position.y += 0.03 * up;
  },

  // A big win: raise the roof, then the lasso.
  dance(rig, k) {
    const roof = keys(k, [0, 0], [0.08, 1], [0.6, 1], [0.7, 0]);
    const lasso = keys(k, [0.6, 0], [0.7, 1], [0.92, 1], [1, 0]);
    const beat = Math.sin(k * Math.PI * 14);
    const swing = k * Math.PI * 16;
    arms(rig, [2.0 + 0.35 * beat, 1.1, -0.45], roof);
    arm(rig, 1, [2.4, 0.3, -0.2 + 0.35 * Math.cos(swing), 0.45 * Math.sin(swing)], lasso);
    arm(rig, 0, [0.5, 1.6, -0.9, 0.3], lasso);
    rig.body.rotation.z += 0.12 * Math.sin(k * Math.PI * 7) * (roof + lasso);
    rig.body.position.y += 0.05 * Math.abs(beat) * roof;
    rig.neck.rotation.x += 0.15 * Math.abs(beat) * roof;
    rig.head.rotation.z += 0.2 * Math.sin(k * Math.PI * 7) * lasso;
    rig.hat.position.y += 0.06 * Math.abs(beat) * roof;
  },

  // Blackjack: up out of the chair, arms to the sky, the hat thrown spinning.
  touchdown(rig, k) {
    const up = keys(k, [0, 0], [0.12, 1], [0.75, 1], [0.95, 0]);
    arms(rig, [2.3 + 0.25 * Math.sin(k * Math.PI * 10), 0.2, -0.5], up);
    rig.body.position.y += 0.22 * taps(k, 0.12, 0.32, 0.52);
    rig.neck.rotation.x -= 0.4 * up;
    rig.head.rotation.x -= 0.3 * up;
    rig.head.rotation.z += 0.12 * up * Math.sin(k * Math.PI * 12);
    rig.hat.position.y += 0.45 * taps(k, 0.1, 0.55);
    rig.hat.rotation.y += Math.PI * 4 * keys(k, [0.1, 0], [0.55, 1]);
    rig.tail[0].rotation.x -= 0.9 * up;
  },

  // A push: well, what can you do.
  shrug(rig, k) {
    arms(rig, [0.45, 1.0, -0.55, 0.35, -0.4], swell(k));
    rig.head.rotation.z += 0.3 * swell(k);
    rig.neck.rotation.x -= 0.1 * swell(k);
  },

  // A small loss, or the dealer busting: a hoof to the face, a slow shake of the head.
  facepalm(rig, k) {
    const palm = keys(k, [0, 0], [0.22, 1], [0.75, 1], [0.92, 0]);
    const shaking = keys(k, [0.22, 0], [0.3, 1], [0.7, 1], [0.8, 0]);
    rig.neck.rotation.x += 0.2 * palm;
    rig.head.rotation.x += 0.15 * palm;
    arm(rig, 1, HOOF_OVER_EYES, palm);
    rig.neck.rotation.y += 0.12 * Math.sin((k - 0.22) * Math.PI * 5) * shaking;
  },

  // Busted: arms to the sky, then the slump.
  despair(rig, k) {
    const fling = keys(k, [0, 0], [0.12, 1], [0.45, 1], [0.6, 0]);
    const slump = keys(k, [0.45, 0], [0.62, 1], [0.86, 1], [1, 0]);
    arms(rig, [2.2, 0.3, -0.6], fling);
    arms(rig, ARMS_FLOPPED, slump);
    bendOver(rig, 0.2 * slump);
    rig.neck.rotation.x += 0.5 * slump - 0.5 * fling;
    rig.head.rotation.z += 0.1 * Math.sin(k * Math.PI * 12) * fling + 0.2 * slump;
    rig.body.rotation.z += 0.06 * slump;
  },

  // A big loss: face down on the table.
  thunk(rig, k) {
    const down = faceplant(k);
    bendOver(rig, 0.4 * down);
    rig.neck.rotation.x += 0.5 * down;
    rig.head.rotation.x -= 0.3 * down;
    arms(rig, ARMS_FLOPPED, down);
    rig.hat.rotation.x += 0.5 * down;
    rig.hat.position.z += 0.06 * down;
    rig.tail[0].rotation.x += 0.3 * down;
  },

  // A huge loss: three slams on the table, each harder than the last, a fit, and then it sits there fuming with
  // its arms folded, exactly as the `angry` mood holds it.
  tantrum(rig, k) {
    const raised = windUp(k);
    const lunge = impact(k);
    const bounce = SLAMS.reduce((sum, { hit, force }) => sum + force * startle(k - hit), 0);
    const fit = keys(k, [0.56, 0], [0.62, 1], [0.8, 1], [0.9, 0]);
    const fold = keys(k, [0.8, 0], [1, 1]);

    arms(rig, [1.5, 1.1, -0.2], raised);
    bendOver(rig, 0.25 * lunge - 0.15 * raised);
    rig.neck.rotation.x += 0.45 * lunge - 0.3 * raised;
    rig.head.rotation.x -= 0.2 * raised;
    rig.body.position.y += 0.05 * bounce;
    rig.hat.position.y += 0.14 * bounce;
    for (const ear of rig.ears) ear.rotation.x -= 0.5 * Math.min(1, raised + lunge);

    throwFit(rig, k, fit);
    armsFolded(rig, rig.time, fold);
  },

  // Lost everything: out cold on its back, legs still going.
  twitch(rig, k) {
    const left = (1 - k) * Math.sin(k * 61) * Math.max(0, Math.sin(k * 23));
    const right = (1 - k) * Math.sin(k * 53 + 1) * Math.max(0, Math.sin(k * 19 + 2));
    rig.hips[0].rotation.x -= 0.4 * left;
    rig.hips[1].rotation.x -= 0.4 * right;
    rig.shins[0].rotation.x += 0.5 * right;
    rig.shins[1].rotation.x += 0.5 * left;
    rig.elbows[0].rotation.x -= 0.3 * right;
    rig.elbows[1].rotation.x -= 0.3 * left;
    rig.head.rotation.y += 0.15 * left * right;
  },
};

// Down onto the table fast, a bounce, a long lie there, and slowly back up.
function faceplant(k) {
  if (k < 0.18) return (k / 0.18) ** 2;
  if (k < 0.4) return 1 - 0.16 * Math.sin(((k - 0.18) / 0.22) * Math.PI);
  if (k < 0.8) return 1;
  return 1 - smooth((k - 0.8) / 0.2);
}

// How high the hooves are over its head: each slam rears up to its height, then comes down faster and faster to
// hit the table at its moment.
function windUp(k) {
  for (const { from, top, hit, force } of SLAMS) {
    if (k >= from && k < top) return force * smooth((k - from) / (top - from));
    if (k >= top && k < hit) return force * (1 - ((k - top) / (hit - top)) ** 2);
  }
  return 0;
}

// How far the horse throws itself into each slam: faster and faster down onto the hooves, then a shudder that
// dies away, as hard as the slam was.
function impact(k) {
  let lunge = 0;
  for (const { top, hit, force } of SLAMS) {
    if (k >= top && k < hit) lunge += force * ((k - top) / (hit - top)) ** 2;
    if (k >= hit) lunge += force * Math.exp(-(k - hit) / 0.04);
  }
  return lunge;
}

// Arms thrashing out to the sides, head tossing, bouncing in the chair, heels kicking, the hat hopping.
function throwFit(rig, k, amount) {
  const beat = k * Math.PI * 26;
  for (const i of [0, 1]) {
    const flail = Math.sin(beat + i * Math.PI);
    arm(rig, i, [1.1 + 0.8 * flail, 0.7 - 0.4 * flail, -1.0 + 0.3 * flail, 0.3 * Math.cos(beat)], amount);
    rig.hips[i].rotation.x -= 0.35 * Math.max(0, flail) * amount;
    rig.shins[i].rotation.x += 0.5 * Math.max(0, -flail) * amount;
  }
  rig.neck.rotation.y += 0.45 * Math.sin(beat * 0.5) * amount;
  rig.neck.rotation.x -= 0.25 * Math.abs(Math.sin(beat * 0.5)) * amount;
  rig.head.rotation.z += 0.3 * Math.sin(beat * 0.75) * amount;
  rig.body.position.y += 0.06 * Math.abs(Math.sin(beat)) * amount;
  rig.body.rotation.z += 0.08 * Math.sin(beat * 0.5) * amount;
  rig.hat.position.y += 0.1 * Math.abs(Math.sin(beat * 1.5)) * amount;
  rig.hat.rotation.z += 0.3 * Math.sin(beat * 0.75 + 1) * amount;
  for (const segment of rig.tail) segment.rotation.z += 0.6 * Math.sin(beat * 1.25) * amount;
}
