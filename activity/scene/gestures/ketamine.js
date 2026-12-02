// A horse does a bump, and what ten of them do to it. Besides the joints, the gesture sets on the rig: `powder` (how
// much is left on the hoof, by its scale), `squint` and `snorted` (whether the bump is up its nose yet).

import { arm, side } from './body.js';
import { keys, smooth, swell } from './curves.js';

const HOOF_AT_NOSE = [0.34, 0.07, 0, -0.18, 1.8];
export const SNORT_AT = 0.36; // how far through the bump it goes up the nose

// How far each joint may end up turned about x, y and z, in radians, for the left side: a horse picks its own way to
// be contorted within these. The limbs go up and out, clear of the table.
const CONTORTED = {
  shoulders: [[-2.9, -1.8], [0.2, 1.3], [-1.1, 0.2]],
  elbows: [[-2.4, 2.1], [-1.4, 1.4], [-1.6, 1.6]],
  knees: [[-2.6, 2.2], [-1.4, 1.4], [-1.6, 1.6]],
  hips: [[-2.5, -1.7], [0.3, 1.1], [-0.4, 0.5]],
  shins: [[-1.6, 1.9], [-0.8, 0.8], [-1.3, 1.3]],
};

// A fresh way for a horse to be contorted. Every turn is a good part of the way to one end of its range or the other.
export function contortion() {
  const pick = ([low, high]) => {
    const along = 0.35 * Math.random();
    return Math.random() < 0.5 ? low + (high - low) * along : high - (high - low) * along;
  };
  const wander = () => ({ rate: 0.6 + 1.1 * Math.random(), phase: Math.random() * Math.PI * 2 });
  const limbs = Object.entries(CONTORTED).flatMap(([joints, ranges]) => [0, 1].map((i) => ({
    joints, i, legs: joints === 'hips' || joints === 'shins', turn: ranges.map(pick), ...wander(),
  })));
  return { limbs, lean: Math.random() < 0.5 ? 1 : -1 };
}

// How a seated horse comes apart over `lines` of ketamine, up to 10: its body sags down into the chair and its limbs
// twist off in whatever directions `twist` has them, a little more each line. The tenth does more than the other
// nine together.
export function melted(rig, lines, twist, t) {
  if (lines <= 0) return;
  const far = Math.min(lines, 9) / 9;
  const gone = smooth(lines - 9);
  const { body, torso, neck, head, hat, tail, shoulders, hips } = rig;

  const squash = 1 - 0.28 * far - 0.27 * gone;
  const bulge = 1 + 0.18 * far + 0.44 * gone;
  torso.scale.x *= bulge;
  torso.scale.y *= squash;
  torso.scale.z *= bulge;
  for (const { position } of [neck, tail[0], ...shoulders, ...hips]) {
    position.x *= bulge;
    position.y *= squash;
    position.z *= bulge;
  }
  for (const limb of [...shoulders, ...hips]) limb.scale.setScalar(1 + 0.1 * far + 0.5 * gone);
  body.position.y -= 0.1 * far + 0.06 * gone;
  body.rotation.x -= 0.15 * far + 0.1 * gone;
  body.rotation.z += twist.lean * (0.22 * far + 0.2 * gone + (0.03 * far + 0.12 * gone) * Math.sin(t * 0.9));

  for (const { joints, i, legs, turn, rate, phase } of twist.limbs) {
    const { rotation } = rig[joints][i];
    const amount = (legs ? 0.14 : 0.48) * far ** 1.3 + (legs ? 0.86 : 0.52) * gone;
    const writhe = (0.12 * far + 0.45 * gone) * Math.sin(t * rate * (1 + gone) + phase);
    rotation.x += turn[0] * amount + writhe;
    rotation.y += side(i) * (turn[1] * amount + 0.6 * writhe);
    rotation.z += side(i) * (turn[2] * amount - 0.6 * writhe);
  }

  const round = t * (0.5 + 1.1 * gone);
  const loll = 0.12 * far + 0.5 * gone;
  neck.rotation.x += 0.25 * far - 0.5 * gone + loll * Math.cos(round);
  neck.rotation.z += twist.lean * 0.45 * far + loll * Math.sin(round);
  neck.scale.setScalar(1 + 0.08 * far + 0.55 * gone);
  head.rotation.x += 0.2 * far - 0.5 * gone;
  head.rotation.y += twist.lean * (0.35 * far + 1.1 * gone);
  head.rotation.z += twist.lean * (0.5 * far + 1.9 * gone) + loll * Math.sin(round * 1.7);
  hat.position.y += 0.1 * gone * (1 + Math.sin(t * 3));
  hat.rotation.y += gone * t * 2;

  rig.ears.forEach((ear, i) => {
    ear.rotation.x -= 0.5 * far;
    ear.rotation.z -= side(i) * (0.9 * far + 0.6 * gone * Math.sin(t * 5 + i));
  });
  for (const segment of tail) {
    segment.rotation.x += 0.7 * gone;
    segment.rotation.z += 0.5 * gone * Math.sin(t * 2.3);
  }
}

export const BUMPING = {
  // The hoof comes up with the bump on it, one long snort, the head thrown back, and a shudder.
  bump(rig, k) {
    const raise = keys(k, [0, 0], [0.24, 1], [0.46, 1], [0.62, 0]);
    const dip = keys(k, [0.1, 0], [0.28, 1], [SNORT_AT + 0.06, 1], [0.5, 0]);
    const back = keys(k, [SNORT_AT + 0.06, 0], [0.54, 1], [0.72, 1], [0.95, 0]);
    const shudder = Math.sin(k * 90) * swell((k - 0.6) / 0.3);

    rig.powder.visible = k < SNORT_AT + 0.06;
    rig.powder.scale.setScalar(Math.max(0.01, keys(k, [0, 0.4], [0.06, 1], [SNORT_AT - 0.06, 1], [SNORT_AT + 0.06, 0])));
    rig.snorted = k >= SNORT_AT;
    rig.squint = Math.max(0.6 * dip, keys(k, [0.46, 0], [0.52, 1], [0.64, 1], [0.7, 0]));

    arm(rig, 1, HOOF_AT_NOSE, raise);
    rig.head.rotation.x += 0.12 * dip - 0.55 * back;
    rig.neck.rotation.x += 0.1 * dip - 0.5 * back;
    rig.body.rotation.x -= 0.08 * back;
    rig.head.rotation.y += 0.16 * shudder;
    rig.head.rotation.z += 0.1 * shudder;
    for (const ear of rig.ears) ear.rotation.x += 0.7 * dip - 0.6 * back;
  },
};
