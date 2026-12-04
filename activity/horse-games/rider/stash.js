// What the horse takes things with: a syringe for its neck, a joint for its lips and a bottle of Malört for its teeth.
// Its right hoof brings each one up, leaves it where it goes, and once it is done with, it is thrown away on the hill.

import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { keys, swell } from '../../scene/gestures/curves.js';
import { painted } from '../../scene/sculpt.js';
import { createSmoke, createSpliff } from '../../scene/smoke.js';
import { KINDS } from '../clutter.js';
import { bottle, bottleMaterial } from '../scene/malort.js';
import { ARM, HEAD_SIZE } from './skeleton.js';

const UP = new Vector3(0, 1, 0);
const BOTTLE = 0.2;                  // of the size of the ones on the hill
const BOTTLE_HALF = KINDS.malort.half[1] * BOTTLE;
const JOINT = 1.4;
const SYRINGE = 1.6;
const PLUNGE = 0.13;                 // how far the plunger goes in, before that
const TWISTS = 9;                    // there and back, in one go
const EMPTIED = 0.6;                 // how far through a shot the bottle is spat out

// Every one of them is modelled standing up along +Y. `bone` is what it ends up stuck in, with its origin `at` there and
// its top `toward`; `held` is the same for the hoof bringing it; and `grip` is where along it the hoof pushes.
const THINGS = {
  inject: {
    bone: 'neck', at: new Vector3(-0.185, 0.2, 0.07), toward: new Vector3(-0.8, 0.6, 0.12),
    held: { at: new Vector3(0, -ARM.hoof - 0.43 * SYRINGE, 0.03), toward: new Vector3(0, 1, 0) }, grip: 0.43 * SYRINGE,
  },
  smoke: {
    bone: 'head', at: new Vector3(0.03, -0.078, 0.645).multiplyScalar(HEAD_SIZE), toward: new Vector3(0.12, -0.22, 1),
    held: { at: new Vector3(0, -ARM.hoof - 0.02, -0.08), toward: new Vector3(0, -0.1, 1) }, grip: 0.13,
  },
  malort: {
    bone: 'head', at: new Vector3(0, -0.07, 0.62).multiplyScalar(HEAD_SIZE).setZ(0.62 * HEAD_SIZE + BOTTLE_HALF), toward: new Vector3(0, -0.05, -1),
    held: { at: new Vector3(0, -ARM.hoof - 0.02, 0.06), toward: new Vector3(0, 0.1, 1) }, grip: -0.6 * BOTTLE_HALF,
  },
};

// `scene` is where the smoke hangs, and `bones` and `body` are the rider's.
export function createStash({ body, bones, loose, scene }) {
  const syringe = createSyringe();
  const joint = createSpliff();
  joint.scale.setScalar(JOINT);
  const shot = new Mesh(bottle().scale(BOTTLE, BOTTLE, BOTTLE), bottleMaterial());
  const parts = { inject: syringe.part, smoke: joint, malort: shot };
  const where = { inject: 'away', smoke: 'away', malort: 'away' }; // away, here or lost
  const stuck = { inject: 0, smoke: 0, malort: 0 };                // from the hoof to where it goes, 0 to 1
  for (const part of Object.values(parts)) {
    part.visible = false;
    part.traverse((mesh) => { mesh.castShadow = true; });
    body.add(part);
  }
  const air = new Group();
  scene.add(air);
  const smoke = createSmoke(air);

  // What the rest of the horse has to do about it: how far its hoof is up, or both of them are at the twist and which
  // way that has `turned` just now, -1 to 1; its head down (or thrown back, below 0) and
  // its jaw open, how hard it shudders, and how much it has to pull itself together for this.
  const stash = { reach: 0, twist: 0, turned: 0, nod: 0, jaw: 0, shudder: 0, steady: 0, update, grip, draw, settle, dispose };
  let name = null;
  let ember = 0;
  let blow = 0;

  const GESTURES = {
    inject(k) {
      stash.reach = keys(k, [0, 0], [0.22, 1], [0.7, 1], [0.95, 0]);
      stash.nod = 0.3 * keys(k, [0.05, 0], [0.25, 1], [0.65, 1], [0.8, 0]);
      stash.jaw = 0.5 * keys(k, [0.34, 0], [0.4, 1], [0.7, 0]);
      syringe.push(keys(k, [0.42, 0], [0.64, 1]));
      return keys(k, [0.2, 0], [0.36, 1]);
    },
    smoke(k) {
      const back = keys(k, [0.46, 0], [0.6, 1], [0.8, 1], [1, 0]);
      stash.reach = keys(k, [0, 0], [0.16, 1], [0.4, 1], [0.58, 0]);
      stash.nod = 0.55 * keys(k, [0, 0], [0.16, 1], [0.38, 1], [0.5, 0]) - 0.6 * back;
      stash.steady = keys(k, [0, 0], [0.14, 1], [0.8, 1], [1, 0]);
      stash.jaw = 0.4 * back;
      ember = keys(k, [0.18, 0], [0.26, 1], [0.4, 1], [0.48, 0]);
      blow = keys(k, [0.52, 0], [0.58, 1], [0.8, 1], [0.92, 0]);
      return keys(k, [0.1, 0], [0.2, 1]);
    },
    // The hoof only brings the bottle to its teeth: the head goes back with it, and then the taste arrives.
    malort(k) {
      const gag = swell((k - EMPTIED) / (1 - EMPTIED));
      stash.reach = keys(k, [0, 0], [0.14, 1], [0.24, 1], [0.36, 0]);
      stash.nod = 0.55 * keys(k, [0, 0], [0.14, 1], [0.22, 1], [0.32, 0]) - 1.15 * keys(k, [0.22, 0], [0.34, 1], [0.54, 1], [0.64, 0]) + 0.5 * gag;
      stash.steady = keys(k, [0, 0], [0.12, 1], [0.8, 1], [1, 0]);
      stash.jaw = 0.25 * keys(k, [0.12, 0], [0.2, 1], [0.5, 1], [0.56, 0]) + gag;
      stash.shudder = gag;
      return keys(k, [0.1, 0], [0.18, 1]);
    },
    twist(k) {
      stash.twist = stash.steady = keys(k, [0, 0], [0.1, 1], [0.9, 1], [1, 0]);
      stash.turned = Math.sin(k * TWISTS * 2 * Math.PI);
      stash.nod = 0.25 * stash.twist;
      return 0;
    },
  };

  // Comes before the horse is posed; `velocity` is how fast whatever it throws away is already going.
  function update(habits, velocity) {
    stash.reach = stash.twist = stash.nod = stash.jaw = stash.shudder = stash.steady = ember = blow = 0;
    name = habits.doing;
    const getting = name ? GESTURES[name](habits.far) : 0;
    for (const each in parts) {
      const using = each === name && !(each === 'malort' && habits.far > EMPTIED);
      if (using || habits.kept[each] > 0) {
        if (where[each] === 'lost') loose.restore(parts[each]);
        where[each] = 'here';
        parts[each].visible = true;
        stuck[each] = using ? Math.max(stuck[each], getting) : 1;
      } else if (where[each] === 'here') {
        loose.lose(parts[each], velocity);
        where[each] = 'lost';
        stuck[each] = 0;
      }
    }
  }

  const spot = new Vector3();
  const way = new Vector3();
  const drift = new Vector3();
  const turn = new Quaternion();
  const held = { at: new Vector3(), turn: new Quaternion() };

  function stand({ at, toward }, bone, outAt, outTurn) {
    outAt.copy(at).applyQuaternion(bone.quaternion).add(bone.position);
    outTurn.copy(bone.quaternion).multiply(turn.setFromUnitVectors(UP, way.copy(toward).normalize()));
  }

  // Where on the horse's own body the right hoof has to be. The head and neck are posed by now.
  function grip(out) {
    const thing = THINGS[name];
    const { bone, at, toward } = thing;
    const along = thing.grip - (name === 'inject' ? PLUNGE * SYRINGE * syringe.pushed : 0);
    return out.copy(toward).normalize().multiplyScalar(along).add(at).applyQuaternion(bones[bone].quaternion).add(bones[bone].position);
  }

  // Comes after the horse is posed.
  function draw(going, time, dt) {
    for (const each in parts) {
      if (where[each] !== 'here') continue;
      const part = parts[each];
      const thing = THINGS[each];
      stand(thing, bones[thing.bone], part.position, part.quaternion);
      if (stuck[each] === 1) continue;
      stand(thing.held, bones.rightHoof, held.at, held.turn);
      part.position.lerp(held.at, 1 - stuck[each]);
      part.quaternion.slerp(held.turn, 1 - stuck[each]);
    }
    if (where.smoke === 'here' && stuck.smoke === 1) {
      joint.userData.ember.emissiveIntensity = 1.4 + 6 * ember + 0.4 * Math.sin(time * 13);
      joint.updateWorldMatrix(true, false);
      joint.localToWorld(spot.copy(joint.userData.tip));
      letOut(spot, 12 + 20 * ember, 0.05, 0.3, 1.3, drift.copy(going).multiplyScalar(0.97), dt);
    }
    if (blow > 0) {
      bones.head.updateWorldMatrix(true, false);
      bones.head.localToWorld(spot.set(0, -0.09, 0.68).multiplyScalar(HEAD_SIZE));
      way.set(0, -0.15, 1).transformDirection(bones.head.matrixWorld);
      letOut(spot, 70 * blow, 0.09, 0.5, 2.2, drift.copy(going).addScaledVector(way, 2.4), dt);
    }
    smoke.update(dt, time);
  }

  let owed = 0;
  function letOut(from, rate, size, thick, seconds, at, dt) {
    for (owed += rate * dt; owed > 1; owed--) smoke.puff(from, at, size, thick, seconds);
  }

  // Everything back in its pockets, after `loose` has picked it all up.
  function settle() {
    for (const each in parts) {
      parts[each].visible = false;
      where[each] = 'away';
      stuck[each] = 0;
    }
  }

  function dispose() {
    scene.remove(air);
    air.traverse((cloud) => cloud.geometry?.dispose());
  }

  return stash;
}

// Far too big for anybody. It stands on the point of its needle.
function createSyringe() {
  const part = new Group();
  part.scale.setScalar(SYRINGE);
  const tube = (radius, from, to, color, top = radius) => painted(new CylinderGeometry(top, radius, to - from, 18).translate(0, (from + to) / 2, 0), color);
  const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
  const glass = new MeshStandardMaterial({ color: '#dfeefa', roughness: 0.08, transparent: true, opacity: 0.34, depthWrite: false });
  const liquid = new Mesh(new CylinderGeometry(0.023, 0.023, 1, 18).translate(0, 0.5, 0), new MeshStandardMaterial({ color: '#b5651d', roughness: 0.2 }));
  liquid.position.y = 0.118;
  const plunger = new Mesh(mergeGeometries([
    tube(0.023, 0.255, 0.272, '#17181c'), tube(0.009, 0.272, 0.42, '#f1f3f6'), tube(0.032, 0.42, 0.432, '#f1f3f6'),
  ]), solid);
  const marks = [0.15, 0.18, 0.21, 0.24].map((y) => tube(0.0275, y, y + 0.003, '#1c2340'));
  part.add(
    new Mesh(mergeGeometries([tube(0.003, -0.02, 0.09, '#c9ced6', 0.004), tube(0.012, 0.085, 0.118, '#ff5a1f', 0.02), tube(0.04, 0.278, 0.286, '#e9edf2'), ...marks]), solid),
    liquid, plunger, new Mesh(tube(0.027, 0.116, 0.28, '#ffffff'), glass),
  );
  const syringe = {
    part,
    pushed: 0,
    push(amount) {
      syringe.pushed = amount;
      plunger.position.y = -PLUNGE * amount;
      liquid.scale.y = 0.137 - PLUNGE * amount;
    },
  };
  syringe.push(0);
  return syringe;
}
