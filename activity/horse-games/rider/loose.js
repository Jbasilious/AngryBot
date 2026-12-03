// What a horse loses on the way down: a helmet or a pair of goggles knocked off its head, bouncing down the hill by
// itself until the horse is put together again.

import { Quaternion, Vector3 } from 'three';
import { surface, surfaceNormal } from '../course.js';
import { GRAVITY } from '../tuning.js';

const REACH = 0.12;
const BOUNCE = 0.45;

export function createLoose(scene) {
  const gone = [];
  const normal = new Vector3();
  const axis = new Vector3();
  const turn = new Quaternion();

  return {
    // Sends `part` off at `velocity`, and a bit more, from wherever it is.
    lose(part, velocity) {
      const { parent } = part;
      const scale = part.scale.clone();
      scene.attach(part);
      const moving = velocity.clone().multiplyScalar(0.9);
      moving.x += 9 * (Math.random() - 0.5);
      moving.y += 5 + 6 * Math.random();
      const spin = new Vector3().randomDirection().multiplyScalar(14);
      gone.push({ part, parent, scale, moving, spin });
    },
    update(dt) {
      for (const { part, moving, spin } of gone) {
        moving.y -= GRAVITY * dt;
        part.position.addScaledVector(moving, dt);
        const round = spin.length();
        if (round > 0.01) part.quaternion.premultiply(turn.setFromAxisAngle(axis.copy(spin).divideScalar(round), round * dt));
        const { x, y, z } = part.position;
        const under = surface(x, z) + REACH - y;
        if (under <= 0) continue;
        part.position.y += under;
        surfaceNormal(x, z, normal);
        const into = -moving.dot(normal);
        if (into > 0) moving.addScaledVector(normal, into * (into > 1 ? 1 + BOUNCE : 1));
        moving.multiplyScalar(Math.exp(-0.9 * dt));
        spin.crossVectors(normal, moving).divideScalar(REACH * 2.5).clampLength(0, 25);
      }
    },
    // Puts `only` that part back, or all of them.
    restore(only = null) {
      for (const it of [...gone]) {
        const { part, parent, scale } = it;
        if (only && part !== only) continue;
        parent.add(part);
        part.position.set(0, 0, 0);
        part.quaternion.identity();
        part.scale.copy(scale);
        gone.splice(gone.indexOf(it), 1);
      }
    },
  };
}
