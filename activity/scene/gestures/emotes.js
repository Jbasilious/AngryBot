// What a player can have its horse do at the press of a button, for no reason but to make a point. Besides the
// joints, a gesture here sets `finger.visible` and how far the opposable digit is out, by `finger.scale.z`.

import { arm } from './body.js';
import { keys, taps } from './curves.js';

// The right arm up high for the dealer to see, hoof turned up, and the digit out of it.
const HOOF_RAISED = [1.5, -0.5, 0.1, 0.1, 1.3];
// An overhand throw: the hoof cocked back behind the ear, then whipped out across the table.
const WOUND_UP = [2.5, 1.2, -0.25, 0.35, -0.4];
const LET_GO = [1.15, -0.2, 0.05, 0, 0.35];
export const BANANA_RELEASE = 0.42; // how far through the throw the banana leaves the hoof

export const EMOTING = {
  throwBanana(rig, k) {
    const wind = keys(k, [0, 0], [0.3, 1], [0.38, 1], [BANANA_RELEASE, 0]);
    const out = keys(k, [0.36, 0], [BANANA_RELEASE + 0.04, 1], [0.66, 1], [1, 0]);
    arm(rig, 1, WOUND_UP, wind);
    arm(rig, 1, LET_GO, out);
    rig.body.rotation.y += 0.3 * wind - 0.25 * out;
    rig.body.rotation.x -= 0.08 * wind - 0.12 * out;
    rig.neck.rotation.x -= 0.1 * wind;
    for (const ear of rig.ears) ear.rotation.x += 0.6 * (wind + out);
  },

  flipOff(rig, k) {
    const up = keys(k, [0, 0], [0.18, 1], [0.82, 1], [1, 0]);
    const out = keys(k, [0.16, 0], [0.24, 1], [0.78, 1], [0.84, 0]);
    const jab = taps(k, 0.34, 0.48, 0.62);
    rig.finger.visible = out > 0;
    rig.finger.scale.set(1.4, 1.4, 1.4 * Math.max(0.01, out));
    arm(rig, 1, HOOF_RAISED, up);
    arm(rig, 1, [0.15, -0.1, 0, 0, 0], jab);
    rig.body.rotation.x += 0.06 * jab;
    rig.body.rotation.z -= 0.08 * up;
    rig.neck.rotation.x -= 0.12 * up;
    rig.head.rotation.z += 0.18 * up;
    rig.head.rotation.x -= 0.1 * up;
    for (const ear of rig.ears) ear.rotation.x += 0.7 * up;
  },
};
