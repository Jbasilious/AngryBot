// Gestures a horse makes to pass the time while nothing is asked of it.

import { HOOF_AT_BRIM, HOOF_UNDER_CHIN, arm, arms, bendOver } from './body.js';
import { keys, plateau, taps } from './curves.js';

const ARM_OUT = [1.05, -0.25, -1.1, 0.2, -0.3];
const HOOF_AT_MOUTH = [0.16, 0.56, 0.24, -0.2, 1.43];
const HOOF_OVER_MOUTH = [-0.06, 1.45, 0.08, -0.27, 0.3]; // with the head thrown back, as after a pull of Malört
const HOOF_UNDER_HAT =[0.08, 0.46, 1.52, 1.25, 0.88];

export const FIDGETING = {
  // Hooves drumming the felt.
  drum(rig, k) {
    const going = keys(k, [0, 0], [0.1, 1], [0.9, 1], [1, 0]);
    arm(rig, 0, [0.05, 0.2, 0, 0, 0.5], taps(k, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85) * going);
    arm(rig, 1, [0.05, 0.2, 0, 0, 0.5], taps(k, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8) * going);
    rig.head.rotation.z += 0.2 * going;
    rig.neck.rotation.y += 0.15 * going;
  },

  // A hoof up under the hat.
  scratch(rig, k) {
    const up = plateau(k);
    arm(rig, 0, HOOF_UNDER_HAT, up);
    arm(rig, 0, [0, 0.12 * Math.sin(k * Math.PI * 14), 0, 0, 0], up);
    rig.head.rotation.z += 0.15 * up;
    rig.hat.rotation.z -= (0.2 + 0.08 * Math.sin(k * Math.PI * 14)) * up;
    rig.hat.position.y += 0.04 * up;
  },

  // Arms up, then wide, with a back arch.
  stretch(rig, k) {
    const up = keys(k, [0, 0], [0.25, 1], [0.45, 1], [0.6, 0]);
    const wide = keys(k, [0.45, 0], [0.6, 1], [0.8, 1], [1, 0]);
    arms(rig, [2.6, 0.1, 0.1], up);
    arms(rig, ARM_OUT, wide);
    rig.body.rotation.x -= 0.14 * (up + wide);
    rig.neck.rotation.x -= 0.3 * up + 0.1 * wide;
    rig.head.rotation.x -= 0.2 * up;
    rig.body.rotation.y += 0.15 * Math.sin(k * Math.PI * 2) * wide;
  },

  peekLeft(rig, k) {
    peek(rig, k, 1);
  },

  peekRight(rig, k) {
    peek(rig, k, -1);
  },

  // Those bananas smell good.
  sniff(rig, k) {
    const down = keys(k, [0, 0], [0.3, 1], [0.7, 1], [0.85, 0]);
    const toss = keys(k, [0.75, 0], [0.85, 1], [1, 0]);
    bendOver(rig, 0.4 * down);
    rig.neck.rotation.x += 0.42 * down - 0.3 * toss;
    rig.head.rotation.x -= (0.45 + 0.05 * Math.sin(k * Math.PI * 36)) * down;
    rig.neck.rotation.y += 0.15 * Math.sin(k * Math.PI * 3) * down;
  },

  // Lifts a corner of its cards for another look.
  checkCards(rig, k) {
    const reach = keys(k, [0, 0], [0.22, 1], [0.78, 1], [0.95, 0]);
    const corner = keys(k, [0.25, 0], [0.38, 1], [0.6, 1], [0.68, 0]);
    bendOver(rig, 0.28 * reach);
    arm(rig, 0, [0.55, -0.35, 0.25, -0.1, -0.2], reach);
    arm(rig, 0, [0, 0, 0, 0, 0.6], corner + 0.6 * taps(k, 0.68, 0.74));
    rig.neck.rotation.x += 0.35 * reach;
    rig.neck.rotation.y += 0.25 * corner;
    rig.head.rotation.z += 0.35 * corner;
  },

  // A huge yawn, patted shut.
  yawn(rig, k) {
    const back = keys(k, [0, 0], [0.3, 1], [0.6, 1], [0.8, 0]);
    const pat = keys(k, [0.3, 0], [0.4, 1], [0.65, 1], [0.75, 0]);
    const shudder = keys(k, [0.75, 0], [0.8, 1], [0.95, 0]);
    rig.neck.rotation.x -= 0.4 * back;
    rig.head.rotation.x -= 0.35 * back;
    rig.body.rotation.x -= 0.06 * back;
    arm(rig, 0, ARM_OUT, back * (1 - pat) * 0.6);
    arm(rig, 1, HOOF_AT_MOUTH, pat);
    arm(rig, 1, [0, 0.2, 0, 0, 0], taps(k, 0.42, 0.5, 0.58));
    rig.body.position.y += 0.01 * Math.sin(k * Math.PI * 30) * shudder;
  },

  // Head over one way, crack, the other way, crack, and a roll of the shoulders.
  crackNeck(rig, k) {
    const tilt = keys(k, [0, 0], [0.28, 1], [0.3, 1.2], [0.4, 1], [0.48, -1], [0.6, -1], [0.62, -1.2], [0.72, -1], [0.85, 0]);
    const roll = keys(k, [0.72, 0], [0.8, 1], [0.9, 0]);
    rig.neck.rotation.z += 0.35 * tilt;
    rig.head.rotation.z += 0.25 * tilt;
    for (const shoulder of rig.shoulders) shoulder.position.y += 0.05 * roll;
  },

  // Shakes its head, and the hat keeps going until a hoof steadies it.
  hatShake(rig, k) {
    const shake = Math.sin(k * Math.PI * 9) * keys(k, [0, 0], [0.08, 1], [0.35, 1], [0.45, 0]);
    const rock = Math.sin((k - 0.15) * Math.PI * 12) * keys(k, [0.15, 0], [0.3, 1], [0.7, 0.6], [0.8, 0]);
    const steady = keys(k, [0.62, 0], [0.78, 1], [0.88, 1], [1, 0]);
    rig.neck.rotation.y += 0.3 * shake;
    rig.head.rotation.y += 0.2 * shake;
    rig.hat.rotation.z += 0.35 * rock;
    rig.hat.rotation.x += 0.1 * rock;
    arm(rig, 1, HOOF_AT_BRIM, steady);
  },

  // A fly: ears, tail, then a hoof at its own neck.
  swatFly(rig, k) {
    const follow = Math.sin(k * Math.PI * 5) * keys(k, [0, 0], [0.1, 1], [0.4, 1], [0.48, 0]);
    const pester = k < 0.5 ? 1 : 0;
    const swat = keys(k, [0.38, 0], [0.5, 1.15], [0.55, 1], [0.75, 1], [0.9, 0]);
    const look = keys(k, [0.55, 0], [0.65, 1], [0.8, 1], [0.95, 0]);
    rig.neck.rotation.y += 0.3 * follow + 0.35 * look;
    rig.neck.rotation.x += 0.2 * look;
    rig.head.rotation.x -= 0.15 * Math.abs(follow);
    for (const ear of rig.ears) ear.rotation.x -= 0.5 * Math.max(0, Math.sin(k * 70)) * pester;
    for (const segment of rig.tail) segment.rotation.z += 0.5 * Math.sin(k * 40) * pester;
    arm(rig, 0, HOOF_UNDER_CHIN, swat);
  },

  // Counts its pile, one hoof at a time.
  countBananas(rig, k) {
    const over = keys(k, [0, 0], [0.18, 1], [0.75, 1], [0.9, 0]);
    const count = taps(k, 0.2, 0.29, 0.38, 0.47, 0.56, 0.65);
    const along = keys(k, [0.2, -0.25], [0.65, 0.3]);
    bendOver(rig, 0.2 * over);
    rig.neck.rotation.x += (0.35 + 0.06 * count) * over;
    arm(rig, 0, [0.1, 0.25, 0.15, along, 0.5 * count], over);
    rig.body.rotation.x -= 0.1 * keys(k, [0.75, 0], [0.85, 1], [1, 0]);
  },

  // Dozes off, and jerks awake.
  nodOff(rig, k) {
    const droop = keys(k, [0, 0], [0.25, 0.4], [0.32, 0.25], [0.6, 1], [0.63, 0]);
    const jolt = keys(k, [0.6, 0], [0.63, 1], [0.7, 0.4], [0.9, 0]);
    const look = Math.sin((k - 0.65) * Math.PI * 4) * keys(k, [0.65, 0], [0.7, 1], [0.92, 0]);
    rig.neck.rotation.x += 0.8 * droop - 0.25 * jolt;
    rig.head.rotation.x += 0.3 * droop;
    bendOver(rig, 0.12 * droop - 0.08 * jolt);
    for (const ear of rig.ears) ear.rotation.x += 0.6 * droop - 0.4 * jolt;
    arms(rig, [0.8, 0.4, -0.7, 0.3], jolt);
    rig.neck.rotation.y += 0.4 * look;
  },

  // A player's pull at the pint of Malört on the rail at its right, and what it does to the horse: a recoil, ears
  // pinned, a hoof clamped over its mouth and a shudder from head to tail.
  slurp(rig, k) {
    const lean = keys(k, [0, 0], [0.2, 1], [0.5, 1], [0.6, 0]);
    const recoil = keys(k, [0.55, 0], [0.62, 1], [0.88, 0.8], [1, 0]);
    const cover = keys(k, [0.6, 0], [0.67, 1], [0.85, 1], [0.95, 0]);
    const shudder = Math.sin(k * Math.PI * 46) * keys(k, [0.64, 0], [0.68, 1], [0.84, 1], [0.92, 0]);
    bendOver(rig, 0.25 * lean);
    rig.body.rotation.z += 0.26 * lean;
    rig.neck.rotation.x += (0.38 + 0.03 * Math.sin(k * Math.PI * 18)) * lean - 0.35 * recoil;
    rig.neck.rotation.y -= 0.32 * lean;
    rig.head.rotation.x -= 0.25 * recoil;
    rig.head.rotation.y += 0.22 * shudder;
    rig.body.rotation.z += 0.04 * shudder;
    rig.body.position.y += 0.012 * Math.abs(shudder);
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * recoil;
    arm(rig, 1, [0.08, 0, 0], lean);
    arm(rig, 0, HOOF_OVER_MOUTH, cover);
  },
};

// A slow look at the neighbour's cards (`toward` 1 for the one on its left, -1 its right), leaning over, then a
// quick look away as if nothing happened.
function peek(rig, k, toward) {
  const look = keys(k, [0, 0], [0.3, 1], [0.65, 1.15], [0.72, 0]);
  const innocent = keys(k, [0.68, 0], [0.76, 1], [0.92, 1], [1, 0]);
  rig.body.rotation.z -= toward * 0.12 * look;
  rig.neck.rotation.y += toward * 0.4 * look - toward * 0.3 * innocent;
  rig.head.rotation.y += toward * 0.45 * look;
  rig.neck.rotation.x -= 0.25 * innocent;
}
