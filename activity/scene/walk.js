// How a horse walks on its hind legs: an easy stroll with a bit of swagger, chest out, arms swinging, the head
// bobbing like a pigeon's; and how it runs. The swing of each stride is added to the standing pose, with a cue at
// every footfall.

import { WALK } from '../tuning.js';
import { cue } from './cues.js';
import { side } from './gestures/body.js';

// `step` is metres a stride; the rest are how big each part of the walk is.
const STROLL = {
  step: 0.8,
  legSwing: 0.42, kneeLift: 0.7, armSwing: 0.32, armOut: 0.12, elbow: 0.3,
  bounce: 0.035, lean: -0.06, sway: 0.06, headBob: 0.12, neck: -0.05,
};

// Returns `walk(dt, going)`, which moves the horse on through its stride by `dt` seconds and adds the walk to its
// joints at `going` of its full size. Each leg swings through the stride, the knee lifting as it comes through;
// each arm swings against the leg on its side.
export function createWalk(rig) {
  let stride = 0;

  return function walk(dt, going) {
    const footfallsBefore = footfalls(stride);
    stride += dt * Math.PI * (WALK.speed / STROLL.step) * going;
    if (footfalls(stride) > footfallsBefore && going > 0.5) cue('step');

    rig.body.position.y += STROLL.bounce * Math.cos(2 * stride) * going;
    rig.body.rotation.x += STROLL.lean * going;
    rig.body.rotation.z += STROLL.sway * Math.sin(stride) * going;
    rig.neck.rotation.x += (STROLL.neck + STROLL.headBob * Math.cos(2 * stride)) * going;
    rig.neck.rotation.z -= 0.6 * STROLL.sway * Math.sin(stride) * going;
    rig.head.rotation.x -= STROLL.lean * going;
    rig.hat.position.y += 0.02 * Math.max(0, -Math.cos(2 * stride)) * going;
    for (const i of [0, 1]) {
      const swing = Math.sin(stride + i * Math.PI);
      const through = Math.max(0, Math.cos(stride + i * Math.PI));
      rig.hips[i].rotation.x -= STROLL.legSwing * swing * going;
      rig.shins[i].rotation.x += STROLL.kneeLift * through ** 2 * going;
      rig.shoulders[i].rotation.x += STROLL.armSwing * swing * going;
      rig.shoulders[i].rotation.z -= side(i) * STROLL.armOut * going;
      rig.elbows[i].rotation.x -= STROLL.elbow * (0.6 + 0.4 * Math.max(0, -swing)) * going;
    }
  };
}

// A flat-out run at the dealer: leaning into it, head down, ears pinned, the knees driving up and the heels
// kicking up behind, the forelegs pumping. A foot lands `landing` of a turn past the front of its swing, so that
// it is planted while it sweeps back fastest, at the speed the horse is going.
const RUN = {
  step: 1.9, landing: 0.5,
  legSwing: 0.47, kneeDrive: 0.55, kneeLift: 1.9, armSwing: 0.7, armBack: 0.45, elbow: 1.7,
  bounce: 0.06, lean: 0.25, neck: 0.35, head: -0.25, ears: -0.9, tail: -0.6,
};

// Returns `run(dt, going)`, which does for the run what `walk` does for the walk.
export function createRun(rig) {
  let stride = 0;

  return function run(dt, going) {
    const footfallsBefore = footfalls(stride - RUN.landing);
    stride += dt * Math.PI * (WALK.charge / RUN.step) * going;
    if (footfalls(stride - RUN.landing) > footfallsBefore && going > 0.5) cue('step');

    rig.body.position.y -= RUN.bounce * Math.cos(2 * stride) * going;
    rig.body.rotation.x += RUN.lean * going;
    rig.body.rotation.y += 0.08 * Math.sin(stride) * going;
    rig.neck.rotation.x += (RUN.neck + 0.08 * Math.cos(2 * stride)) * going;
    rig.neck.rotation.y -= 0.06 * Math.sin(stride) * going;
    rig.head.rotation.x += RUN.head * going;
    rig.hat.position.y += 0.03 * Math.max(0, Math.cos(2 * stride)) * going;
    for (const ear of rig.ears) ear.rotation.x += RUN.ears * going;
    rig.tail[0].rotation.x += RUN.tail * going;
    for (const segment of rig.tail) segment.rotation.z += 0.15 * Math.sin(2 * stride) * going;
    for (const i of [0, 1]) {
      const swing = Math.sin(stride + i * Math.PI);
      const through = Math.max(0, Math.cos(stride + i * Math.PI));
      rig.hips[i].rotation.x -= (RUN.lean + RUN.legSwing * swing + RUN.kneeDrive * through) * going;
      rig.shins[i].rotation.x += RUN.kneeLift * through ** 1.5 * going;
      rig.shoulders[i].rotation.x += (RUN.armBack + RUN.armSwing * swing) * going;
      rig.elbows[i].rotation.x -= RUN.elbow * going;
    }
  };
}

// A foot lands each time a leg reaches the front of its swing, every half turn of the stride.
function footfalls(stride) {
  return Math.floor(stride / Math.PI - 0.5);
}
