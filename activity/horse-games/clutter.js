// What stands about at the bottom of the hill to be ploughed through: jerries and their skis, stacks of Malört, portable
// toilets and beach balls. Each thing is a box or a few balls stuck together, and sleeps where it was put until
// something hits it.

import { Euler, Quaternion, Vector3 } from 'three';
import { COURSE, halfWidth, surface, surfaceNormal } from './course.js';
import { GRAVITY } from './tuning.js';

const UP = new Vector3(0, 1, 0);

// `half` is a box's size from its middle, and then `radius` is only how it keeps off other things. `lumps` are the balls
// a thing is made of when it is not just one, each [x, y, z, radius]. Riding into a `solid` thing knocks a horse off its
// board. What `pops` jumps into the air, this fast, when its pile goes over.
export const KINDS = {
  jerry: {
    radius: 0.8, mass: 76, bounce: 0.35, grip: 0.45,
    lumps: [[0, 0, 0, 0.8], [0, 1.12, 0, 0.46], [0.36, -0.93, 0, 0.17], [-0.36, -0.93, 0, 0.17]],
  },
  ski: { radius: 0.1, half: [0.09, 0.03, 0.8], mass: 4, bounce: 0.3, grip: 0.15, pops: 7 },
  pole: { radius: 0.08, half: [0.09, 0.6, 0.03], mass: 2, bounce: 0.3, grip: 0.3, pops: 5 },
  malort: { radius: 0.48, half: [0.46, 1.05, 0.46], mass: 30, bounce: 0.25, grip: 0.4, solid: true },
  toilet: { radius: 0.75, half: [0.62, 1.2, 0.62], mass: 80, bounce: 0.15, grip: 0.5, solid: true },
  ball: { radius: 1.7, mass: 7, bounce: 0.8, grip: 0.3 },
};

const SLEEPS_AFTER = 0.5;
const AIMS_FROM = 60;
const AIMS_WITHIN = 9;
const THROWN = 0.22;        // how much of a knock also sends a thing upward

// A jerry and everything that comes off one: [kind, where its middle is from between the feet, how it is turned]. They
// face up the hill with their skis in a wedge.
const JERRY = [
  ['jerry', [0, 1.12, 0], [0, 0, 0]],
  ...[1, -1].flatMap((side) => [
    ['ski', [0.36 * side, 0.03, -0.1], [0, 0.24 * side, 0]],
    ['pole', [1.07 * side, 0.6, -0.5], [0, 0, 0.1 * side]],
  ]),
];

// Everything there is, pile by pile, the middle thing of each first.
function layout() {
  const piles = [];
  const pile = (name, things) => piles.push({ name, number: piles.length, things });
  const upright = (kind, x, up, z, yaw) => ({ kind, home: new Vector3(x, surface(x, z) + up, z), facing: new Quaternion().setFromAxisAngle(UP, yaw) });
  // Square to the snow under it, however steep that is.
  const jerry = (x, z) => {
    const foot = new Vector3(x, surface(x, z), z);
    const stance = new Quaternion().setFromAxisAngle(UP, 0.4 * Math.sin(x * 3 + z));
    stance.premultiply(new Quaternion().setFromUnitVectors(UP, surfaceNormal(x, z, new Vector3())));
    pile('jerry', JERRY.map(([kind, at, turned]) => ({
      kind,
      home: new Vector3(...at).applyQuaternion(stance).add(foot),
      facing: new Quaternion().setFromEuler(new Euler(...turned)).premultiply(stance),
    })));
  };
  // Walls of bottles one behind the other, each row standing on the caps of the one below.
  const stack = (x, z, wide, rows, deep) => {
    const things = [];
    for (let wall = 0; wall < deep; wall++) {
      for (let row = 0; row < rows; row++) {
        for (let i = 0; i < wide - row; i++) {
          things.push(upright('malort', x + (i - (wide - row - 1) / 2) * 0.97, 1.05 + row * 2.1, z + wall * 0.98, 0.08 * Math.sin(i * 5 + row * 3 + wall)));
        }
      }
    }
    pile('malort', [things[wide >> 1], ...things.filter((_, i) => i !== wide >> 1)]);
  };
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) jerry((i - row / 2) * 3, 708 + row * 2.6);
  }
  for (const side of [-1, 1]) {
    for (const [x, z] of [[13, 722], [11.5, 724.6], [14.5, 724.6]]) jerry(side * x, z);
  }
  for (const [x, z] of [[-24, 560], [25, 590], [-27, 625], [22, 652], [-20, 676], [28, 690]]) jerry(x, z);
  stack(-25, 606, 3, 3, 1);
  stack(26, 628, 3, 3, 1);
  for (const x of [-21, -14, -7, 0, 7, 14, 21]) jerry(x, 742);
  stack(0, 764, 5, 3, 2);
  stack(-10, 772, 5, 3, 2);
  stack(10, 772, 5, 3, 2);
  for (const x of [-18, -9, 0, 9, 18]) pile('ball', [upright('ball', x, 1.7, 806 + Math.abs(x) * 0.5, x)]);
  for (let i = -4; i <= 4; i++) pile('toilet', [upright('toilet', i * 2.7, 1.2, 850, Math.PI)]);
  for (const x of [-16, -8, 0, 8, 16]) jerry(x, 900);
  return piles;
}

// `say` hears knock { kind, speed } whenever the horse hits something, and smash { name } the first time each pile goes
// over, whatever it was that hit it.
export function createClutter(say) {
  const piles = layout();
  const things = piles.flatMap((pile) => pile.things.map((thing) => ({ pile, ...thing }))).map((thing, index) => ({
    index, lumps: [[0, 0, 0, KINDS[thing.kind].radius]], ...KINDS[thing.kind], ...thing,
    at: new Vector3(), moving: new Vector3(), turned: new Quaternion(), spin: new Vector3(),
    awake: false, moved: true, still: 0,
  }));
  // How hard it is to set turning, for something of its mass and size.
  for (const thing of things) thing.stubborn = thing.mass * (thing.half ? Math.hypot(...thing.half) ** 2 / 3 : 0.4 * thing.radius ** 2);

  const normal = new Vector3();
  const contact = new Vector3();
  const going = new Vector3();
  const push = new Vector3();
  const local = new Vector3();
  const turn = new Quaternion();
  const unturn = new Quaternion();
  let close = [];

  function reset() {
    for (const thing of things) {
      thing.at.copy(thing.home);
      thing.turned.copy(thing.facing);
      thing.moving.set(0, 0, 0);
      thing.spin.set(0, 0, 0);
      thing.awake = false;
      thing.moved = true;
    }
    for (const pile of piles) pile.down = false;
  }

  function wake({ pile }) {
    const first = !pile.down;
    if (first) say('smash', pile);
    pile.down = true;
    for (const thing of things) {
      if (thing.pile !== pile) continue;
      thing.awake = true;
      thing.still = 0;
      if (!first || !thing.pops) continue;
      const luck = Math.sin(thing.index * 2.4);
      thing.moving.set(3 * luck, thing.pops * (1 + 0.4 * luck), 4);
      thing.spin.set(9, 7 * luck, 5 * luck);
    }
  }

  // An impulse of `size` along `way` at `contact`, which is measured from the thing's middle.
  function kick(thing, way, size) {
    thing.moving.addScaledVector(way, size / thing.mass);
    thing.spin.addScaledVector(push.crossVectors(contact, way), size / thing.stubborn);
  }

  // Which way out of a thing is `point`, and how far is it out? Writes the way to `normal`.
  function outOf(thing, point) {
    if (!thing.half) {
      let least = Infinity;
      for (const [x, y, z, radius] of thing.lumps) {
        local.set(x, y, z).applyQuaternion(thing.turned).add(thing.at).subVectors(point, local);
        const apart = local.length() - radius;
        if (apart >= least) continue;
        least = apart;
        normal.copy(local);
      }
      normal.normalize();
      return least;
    }
    local.subVectors(point, thing.at).applyQuaternion(unturn.copy(thing.turned).invert());
    const [x, y, z] = thing.half;
    normal.set(local.x - Math.min(x, Math.max(-x, local.x)), local.y - Math.min(y, Math.max(-y, local.y)), local.z - Math.min(z, Math.max(-z, local.z)));
    let far = normal.length();
    if (far > 0) {
      normal.divideScalar(far);
    } else {
      const deep = [x - Math.abs(local.x), y - Math.abs(local.y), z - Math.abs(local.z)];
      const axis = deep.indexOf(Math.min(...deep));
      normal.setComponent(axis, Math.sign(local.getComponent(axis)) || 1);
      far = -deep[axis];
    }
    normal.applyQuaternion(thing.turned);
    return far;
  }

  // Runs something `mass` heavy, { at, radius, moving }, into whatever is in its way. Returns how fast the hardest knock
  // was, and whether it was something solid. `shift(it, way, by)` moves it out again.
  const knocked = { speed: 0, solid: false };
  function knock(it, mass, shift) {
    knocked.speed = 0;
    knocked.solid = false;
    for (const thing of close) {
      const apart = outOf(thing, it.at) - it.radius;
      if (apart >= 0) continue;
      shift?.(it, normal, -apart);
      contact.copy(it.at).addScaledVector(normal, -it.radius).sub(thing.at);
      const closing = going.crossVectors(thing.spin, contact).add(thing.moving).sub(it.moving).dot(normal);
      if (closing <= 0) continue;
      if (!thing.awake) wake(thing);
      const size = ((1 + thing.bounce) * closing) / (1 / mass + 1 / thing.mass);
      it.moving.addScaledVector(normal, size / mass);
      kick(thing, normal, -size);
      thing.moving.y += (THROWN * size) / thing.mass;
      knocked.speed = Math.max(knocked.speed, closing);
      knocked.solid ||= !!thing.solid;
      say('knock', { kind: thing.kind, speed: closing });
    }
    return knocked;
  }

  // The lowest point of a thing, from its middle.
  function lowest(thing) {
    if (!thing.half) {
      let least = Infinity;
      for (const [x, y, z, radius] of thing.lumps) {
        local.set(x, y, z).applyQuaternion(thing.turned).addScaledVector(normal, -radius);
        const up = local.dot(normal);
        if (up >= least) continue;
        least = up;
        contact.copy(local);
      }
      return contact;
    }
    local.copy(normal).applyQuaternion(unturn.copy(thing.turned).invert());
    const [x, y, z] = thing.half;
    return contact.set(-Math.sign(local.x) * x, -Math.sign(local.y) * y, -Math.sign(local.z) * z).applyQuaternion(thing.turned);
  }

  function land(thing) {
    const { at, moving, spin } = thing;
    surfaceNormal(at.x, at.z, normal);
    lowest(thing);
    const under = (surface(at.x + contact.x, at.z + contact.z) - at.y - contact.y) * normal.y;
    if (under <= 0) return;
    at.addScaledVector(normal, under);
    going.crossVectors(spin, contact).add(moving);
    const into = -going.dot(normal);
    if (into <= 0) return;
    const turned = push.crossVectors(contact, normal).lengthSq() / thing.stubborn;
    const size = ((into > 1.5 ? 1 + thing.bounce : 1) * into) / (1 / thing.mass + turned);
    kick(thing, normal, size);
    going.addScaledVector(normal, into);
    const sliding = going.length();
    if (sliding < 1e-4) return;
    going.divideScalar(sliding);
    const dragged = push.crossVectors(contact, going).lengthSq() / thing.stubborn;
    kick(thing, going, -Math.min(thing.grip * size, sliding / (1 / thing.mass + dragged)));
  }

  function keepIn({ at, moving, radius }) {
    const beside = halfWidth(at.z) + 1.6 - radius;
    if (Math.abs(at.x) > beside) {
      at.x = Math.sign(at.x) * beside;
      if (at.x * moving.x > 0) moving.x *= -0.5;
    }
    if (at.z > COURSE.fence - radius) {
      at.z = COURSE.fence - radius;
      if (moving.z > 0) moving.z *= -0.5;
    }
  }

  function collide(one, other) {
    normal.subVectors(one.at, other.at);
    const apart = one.radius + other.radius;
    const squared = normal.lengthSq();
    if (squared >= apart * apart || squared === 0) return;
    const far = Math.sqrt(squared);
    normal.divideScalar(far);
    const closing = going.subVectors(other.moving, one.moving).dot(normal);
    const heft = 1 / (1 / one.mass + 1 / other.mass);
    if (closing > 1 && !other.awake) wake(other);
    if (one.awake) one.at.addScaledVector(normal, (0.25 * (apart - far) * heft) / one.mass);
    if (other.awake) other.at.addScaledVector(normal, (-0.25 * (apart - far) * heft) / other.mass);
    if (closing <= 0) return;
    const size = (1 + Math.max(one.bounce, other.bounce)) * closing * heft;
    one.moving.addScaledVector(normal, size / one.mass);
    other.moving.addScaledVector(normal, -size / other.mass);
  }

  function step(dt) {
    const awake = things.filter((thing) => thing.awake);
    for (const thing of awake) {
      const { at, moving, spin, turned } = thing;
      thing.moved = true;
      moving.y -= GRAVITY * dt;
      at.addScaledVector(moving, dt);
      const round = spin.length();
      if (round > 0) turned.premultiply(turn.setFromAxisAngle(push.copy(spin).divideScalar(round), round * dt)).normalize();
      land(thing);
      keepIn(thing);
      const calm = moving.lengthSq() + 0.3 * spin.lengthSq() < 0.5;
      const kept = Math.exp(-(calm ? 5 : 0.25) * dt);
      moving.multiplyScalar(kept);
      spin.multiplyScalar(kept);
      thing.still = calm ? thing.still + dt : 0;
      if (thing.still > SLEEPS_AFTER) thing.awake = false;
    }
    for (const thing of awake) {
      for (const other of things) {
        if ((thing.index < other.index || !other.awake) && Math.abs(other.at.z - thing.at.z) < 3.5) collide(thing, other);
      }
    }
  }

  // The next pile down the hill from `point` that still stands, as { aside, on }, if one is near enough to aim for.
  function next(point) {
    let nearest = null;
    for (const { down, things: [{ home }] } of piles) {
      const [aside, on] = [home.x - point.x, home.z - point.z];
      if (down || on < 2 || on > AIMS_FROM || Math.abs(aside) > AIMS_WITHIN) continue;
      const far = on + 2 * Math.abs(aside);
      if (!nearest || far < nearest.far) nearest = { aside, on, far };
    }
    return nearest;
  }

  reset();
  return {
    things, reset, step, knock, next,
    // Only what is near `point` can be hit, until this is next called.
    near(point) {
      close = things.filter(({ at }) => Math.abs(at.z - point.z) < 5 && Math.abs(at.x - point.x) < 5);
    },
  };
}
