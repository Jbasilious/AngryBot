// Losses taken out on the table: one hoof brought down on it, or the horse's own head.

import { ARMS_FLOPPED, arm, arms, bendOver } from './body.js';
import { keys, startle } from './curves.js';

// The moments in each when it hits the table, and how hard, from 0 to 1.
export const OUTBURSTS = {
  hoofSlam: [{ at: 0.36, strength: 0.75 }],
  headSlam: [{ at: 0.34, strength: 1 }, { at: 0.52, strength: 0.35 }, { at: 0.62, strength: 0.45 }],
};
const [{ at: HOOF_DOWN }] = OUTBURSTS.hoofSlam;
const [{ at: HEAD_DOWN }, { at: FIRST_BONK }, { at: LAST_BONK }] = OUTBURSTS.headSlam;

const HOOF_HIGH = [2.2, 0.5, -0.3, 0.1, -0.3];
const PINNED = [0.1, -0.15, 0.1, 0, -0.1];
const BRACED = [0.12, 0.2, -0.25, 0.3, 0.1];

export const BANGING = {
  // One hoof raised right up over its head, shaking with rage, brought down on the table, and left there while the
  // horse leans over it glaring.
  hoofSlam(rig, k) {
    const raised = keys(k, [0, 0], [0.2, 1]) * (1 - fall(k, 0.28, HOOF_DOWN));
    const trembling = Math.sin(k * 230) * keys(k, [0.16, 0], [0.22, 1], [0.28, 1], [0.3, 0]);
    const down = fall(k, 0.28, HOOF_DOWN) * keys(k, [0.72, 1], [1, 0]);
    const jolt = startle(k - HOOF_DOWN);

    bendOver(rig, 0.24 * down - 0.12 * raised);
    arm(rig, 1, HOOF_HIGH, raised);
    arm(rig, 1, PINNED, down);
    arm(rig, 1, [0.05, 0.04, 0], trembling);
    rig.body.rotation.y += 0.18 * raised - 0.12 * down;
    rig.body.rotation.z += 0.015 * trembling;
    rig.body.position.y += 0.05 * jolt;
    rig.neck.rotation.x += 0.12 * down + 0.2 * jolt - 0.25 * raised;
    rig.head.rotation.x -= 0.2 * down + 0.1 * raised;
    rig.head.rotation.z += 0.05 * Math.sin(k * 70) * keys(k, [0.42, 0], [0.48, 1], [0.6, 1], [0.7, 0]);
    rig.hat.position.y += 0.12 * jolt;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.max(raised, down);
    rig.tail[0].rotation.x -= 0.5 * raised;
  },

  // The whole horse rears back with its face to the ceiling, hangs there, and brings its head down on the table as
  // hard as it can. It lies where it landed, bangs it twice more for good measure, and drags itself back up.
  headSlam(rig, k) {
    const reared = keys(k, [0, 0], [0.2, 1]) * (1 - fall(k, 0.27, HEAD_DOWN));
    const trembling = Math.sin(k * 260) * keys(k, [0.14, 0], [0.2, 1], [0.27, 1], [0.29, 0]);
    const lifted = 0.2 * bonk(k, HEAD_DOWN, 0.4) + 0.32 * bonk(k, 0.44, FIRST_BONK) + 0.4 * bonk(k, 0.53, LAST_BONK);
    const down = fall(k, 0.27, HEAD_DOWN) * keys(k, [0.8, 1], [1, 0]) * (1 - lifted);
    const braced = keys(k, [0, 0], [0.2, 1], [HEAD_DOWN, 1], [0.42, 0]);
    const flopped = keys(k, [HEAD_DOWN, 0], [0.42, 1], [0.82, 1], [0.97, 0]);
    const jolt = startle(k - HEAD_DOWN) + 0.4 * (startle(k - FIRST_BONK) + startle(k - LAST_BONK));

    bendOver(rig, 0.4 * down - 0.22 * reared);
    rig.neck.rotation.x += 0.5 * down - 0.65 * reared;
    rig.head.rotation.x -= 0.3 * down + 0.45 * reared;
    rig.head.rotation.z += 0.05 * trembling;
    rig.body.rotation.z += 0.015 * trembling;
    arms(rig, BRACED, braced);
    arms(rig, ARMS_FLOPPED, flopped);
    rig.body.position.y += 0.06 * jolt;
    // The hat is left behind in the air as the head goes down, and lands tipped over the ears.
    rig.hat.position.y += 0.22 * bonk(k, 0.32, 0.42) + 0.05 * jolt;
    rig.hat.rotation.x += 0.5 * down;
    rig.hat.position.z += 0.06 * down;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.max(reared, down);
    rig.tail[0].rotation.x += 0.3 * down - 0.6 * reared;
  },
};

// Down from `from`, faster and faster, to hit at `hit`, and staying there.
function fall(k, from, hit) {
  return Math.min(1, Math.max(0, (k - from) / (hit - from))) ** 2;
}

// Up slowly and back down hard, between `from` and `hit`.
function bonk(k, from, hit) {
  if (k <= from || k >= hit) return 0;
  const through = (k - from) / (hit - from);
  return through < 0.6 ? Math.sin((through / 0.6) * (Math.PI / 2)) : 1 - ((through - 0.6) / 0.4) ** 2;
}
