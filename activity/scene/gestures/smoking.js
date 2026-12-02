// A horse sparks up between hands. Besides the joints, a gesture here sets on the rig: `spliff.visible`, `ember`
// (how hard the joint is being drawn on, 0 to 1), `exhale` (how hard smoke is being blown out), `squint` (how shut
// the eyes are pressed) and `toke` (how high the horse has got so far, 0 to 1).

import { ARMS_FLOPPED, arm, arms, side } from './body.js';
import { keys, swell } from './curves.js';

// The right hoof with the joint at the lips, and held off to the side between drags.
export const SPLIFF_AT_LIPS = [0.34, 0.07, 0, -0.18, 1.8];
const SPLIFF_ASIDE = [0.05, 0.75, -0.1, 0.35, 1.2];

// How a seated horse lets itself go as it gets higher, `high` from 0 to 1: down in the chair and back against
// it, arms hanging, the head lolling round in slow circles, the ears out sideways and the tail limp. By the top it
// can barely hold its own head up, and lets it fall back with its glowing eyes on the ceiling.
export function stoned(rig, high, t) {
  if (high <= 0) return;
  const loll = Math.sin(t * 0.45);
  const roll = Math.cos(t * 0.45);
  rig.body.position.y -= 0.09 * high;
  rig.body.position.z += 0.1 * high;
  rig.body.rotation.x -= 0.32 * high;
  rig.body.rotation.z += 0.07 * high * loll;
  arms(rig, ARMS_FLOPPED, 0.9 * high);
  const back = high * high; // the head goes heavy first, and only falls back once the horse is well gone
  rig.neck.rotation.x += 0.35 * high - 0.95 * back + 0.12 * high * roll;
  rig.neck.rotation.z += 0.22 * high * loll;
  rig.head.rotation.x += 0.15 * high - 0.5 * back;
  rig.head.rotation.z += 0.38 * high * loll;
  rig.head.rotation.y += 0.15 * high * roll;
  rig.ears.forEach((ear, i) => {
    ear.rotation.x -= 0.7 * high;
    ear.rotation.z -= side(i) * 0.9 * high;
  });
  for (const segment of rig.tail) segment.rotation.z *= 1 - 0.8 * high;
}

export const SMOKING = {
  // A long drag, held in, blown up at the ceiling, and a second, shorter one.
  smoke(rig, k) {
    const raise = keys(k, [0, 0], [0.1, 1], [0.38, 1], [0.46, 0.35], [0.66, 0.35], [0.72, 1], [0.82, 1], [0.9, 0.35], [1, 0]);
    const lips = keys(k, [0.08, 0], [0.12, 1], [0.36, 1], [0.42, 0], [0.71, 0], [0.74, 1], [0.8, 1], [0.84, 0]);
    const hold = keys(k, [0.38, 0], [0.44, 1], [0.52, 1], [0.56, 0]);
    const blow = keys(k, [0.52, 0], [0.56, 1], [0.66, 1], [0.7, 0]) + 0.6 * keys(k, [0.84, 0], [0.86, 1], [0.94, 1], [0.97, 0]);
    const back = keys(k, [0.5, 0], [0.58, 1], [0.66, 1], [0.72, 0]);

    rig.spliff.visible = true;
    rig.ember = lips;
    rig.exhale = blow;
    rig.squint = 0.5 * lips + 0.35 * hold;
    rig.toke = keys(k, [0.12, 0], [0.5, 0.75], [0.8, 0.8], [0.95, 1]);

    arm(rig, 1, SPLIFF_ASIDE, raise * (1 - lips));
    arm(rig, 1, SPLIFF_AT_LIPS, lips);
    // Chest out while it holds the smoke in, then head back to blow it at the ceiling.
    rig.torso.scale.x *= 1 + 0.04 * hold;
    rig.torso.scale.z *= 1 + 0.05 * hold;
    rig.body.rotation.x -= 0.05 * hold + 0.1 * back;
    rig.neck.rotation.x -= 0.6 * back;
    rig.head.rotation.x -= 0.55 * back;
    rig.head.rotation.z += 0.06 * Math.sin(k * 60) * swell((k - 0.86) / 0.1);
    for (const ear of rig.ears) ear.rotation.x -= 0.4 * hold - 0.5 * back;
  },
};
