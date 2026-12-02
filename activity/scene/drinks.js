// A pint of Malört on the rail at each player's right hand. It goes down a pull at a time, and an empty glass
// is taken away and a full one set down in its place. Knocked flying, it shatters where it comes down, what was
// left in it spills among the shards, and it is replaced too.

import { CircleGeometry, CylinderGeometry, Group, LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { DRINK } from '../tuning.js';
import { TABLE, seatAngle } from './layout.js';
import { ease, hop, tween, wait } from './tween.js';

const TO_THE_RIGHT = 0.42;                          // from the horse's line of sight to the glass
const RAIL_MIDDLE = TABLE.radius - TABLE.rail / 2;
const RAIL_TOP = TABLE.height + 0.064;
const RAIL_END = Math.PI / 2 - 0.1;                 // the padded rail stops where the dealer's side begins

// A pint glass, in metres from the middle of its foot, made horse-sized by SIZE.
const SIZE = 1.35;
const BASE = 0.022;                                 // the thick glass bottom
const BRIM = 0.24;
const FILL_LINE = 0.222;                            // a fresh pint
const INSIDE_FOOT = 0.0455;
const INSIDE_BRIM = 0.065;

// How high the glass's foot sits when it lies on its side.
export const PINT_RADIUS = 0.069 * SIZE;

const GLASS = new LatheGeometry([
  [0, 0], [0.047, 0], [0.05, 0.006], [0.053, 0.03], [0.069, BRIM], [0.0665, BRIM + 0.002],
  [INSIDE_BRIM, BRIM], [INSIDE_FOOT, BASE + 0.004], [0.04, BASE], [0, BASE],
].map(([x, y]) => new Vector2(x, y)), 40);

const LOOKS = {
  glass: { color: '#e4f1f2', roughness: 0.04, opacity: 0.2 },
  malort: { color: '#e2cf63', roughness: 0.08, opacity: 0.72, emissive: '#4a3d08' },
};
const PUDDLE = { color: '#c9b44e', roughness: 0.05, opacity: 0.6, emissive: '#221c04' };
const PUDDLE_SHAPE = new CircleGeometry(1, 24).rotateX(-Math.PI / 2);
// Broken glass catches the light where the whole glass hardly shows.
const SHARD = { color: '#eef8f8', roughness: 0.02, metalness: 0.3, opacity: 0.7 };
const SHARD_SHAPE = new CircleGeometry(0.03, 3).rotateX(-Math.PI / 2);
const FOOT_SHAPE = new CylinderGeometry(0.05 * SIZE, 0.047 * SIZE, BASE * SIZE, 20).translate(0, BASE * SIZE / 2, 0);

export function createDrink(scene, seat) {
  const parts = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [
    name,
    new Mesh(name === 'glass' ? GLASS : undefined, new MeshStandardMaterial({ ...look, transparent: true, depthWrite: name !== 'glass' })),
  ]));
  parts.malort.renderOrder = 1;
  parts.glass.renderOrder = 2;
  parts.malort.castShadow = true;

  const pint = new Group();
  pint.add(parts.malort, parts.glass);
  pint.position.copy(spot(seat));
  pint.scale.setScalar(SIZE);
  pint.visible = false;
  const puddle = new Mesh(PUDDLE_SHAPE, new MeshStandardMaterial({ ...PUDDLE, transparent: true, depthWrite: false }));
  puddle.visible = false;
  const shardLook = new MeshStandardMaterial({ ...SHARD, transparent: true, depthWrite: false });
  const shards = new Group();
  shards.add(new Mesh(FOOT_SHAPE, shardLook));
  for (let i = 0; i < DRINK.shards; i++) shards.add(new Mesh(SHARD_SHAPE, shardLook));
  for (const shard of shards.children) shard.renderOrder = 2;
  shards.visible = false;
  scene.add(pint, puddle, shards);

  let level = 0;
  let here = false;
  let shown = 0;
  let standing = true;
  let broken = false;
  let swapping = false;
  let fallen = null; // the latest flight of a knocked-over glass

  function pour(to) {
    level = Math.max(0, to);
    const top = BASE + (FILL_LINE - BASE) * level;
    replace(parts.malort, level && new CylinderGeometry(insideAt(top), insideAt(BASE), top - BASE, 28).translate(0, (top + BASE) / 2, 0));
  }

  // Seen at `amount` from 0 (not there) to 1 (standing on the rail), so it is set down and lifted away.
  function show(amount) {
    shown = amount;
    pint.visible = amount > 0 && !broken;
    shards.visible = amount > 0 && broken;
    if (standing) pint.position.y = RAIL_TOP + (1 - amount) * DRINK.lift;
    for (const [name, part] of Object.entries(parts)) part.material.opacity = LOOKS[name].opacity * amount;
    puddle.material.opacity = PUDDLE.opacity * amount;
    shardLook.opacity = SHARD.opacity * amount;
  }

  function standOnTheRail() {
    standing = true;
    broken = false;
    fallen = null;
    puddle.visible = false;
    pint.rotation.set(0, 0, 0);
    pint.position.copy(spot(seat));
    show(shown);
  }

  // Where the glass comes down it shatters, the shards skittering out round its heavy foot, and what was left in
  // it spreads out among them. A full one is set down on the rail once there is a table under the rail again,
  // unless the glass has been sent flying again meanwhile.
  async function shatter(landed, tableStands) {
    const ground = pint.position.y - PINT_RADIUS;
    shards.position.set(pint.position.x, ground + 0.006, pint.position.z);
    const flights = shards.children.map((shard, i) => {
      const heading = Math.random() * Math.PI * 2;
      const reach = i ? DRINK.scatter * MathUtils.randFloat(0.25, 1) : 0.03;
      shard.scale.set(MathUtils.randFloat(0.6, 1.6), 1, MathUtils.randFloat(0.4, 1.2));
      return {
        shard,
        x: Math.sin(heading) * reach,
        z: Math.cos(heading) * reach,
        height: i ? MathUtils.randFloat(0.02, 0.08) : 0,
        turn: Math.random() * Math.PI * 2,
        spin: i ? MathUtils.randFloatSpread(6) : 0,
      };
    });
    const spilt = level;
    broken = true;
    pour(0);
    show(shown);
    const burst = tween({
      seconds: DRINK.burst,
      update: (k) => {
        for (const { shard, x, z, height, turn, spin } of flights) {
          shard.position.set(x * k, hop(k, height), z * k);
          shard.rotation.set(0, turn + spin * k, 0);
        }
      },
    });
    if (spilt > 0) {
      puddle.position.set(shards.position.x, ground + 0.004, shards.position.z);
      puddle.scale.setScalar(0);
      puddle.visible = true;
      const size = DRINK.puddle * Math.sqrt(spilt);
      await tween({ seconds: DRINK.spread, update: (k) => puddle.scale.setScalar(size * (0.2 + 0.8 * k)) });
    }
    await burst;
    await wait(DRINK.replace);
    if (fallen !== landed) return;
    await fade(0);
    await tableStands;
    if (fallen !== landed) return;
    standOnTheRail();
    pour(1);
    if (here) await fade(1);
  }

  function fade(to) {
    const from = shown;
    return tween({ seconds: DRINK.fade, easing: to ? ease.out : ease.inOut, update: (k) => show(from + (to - from) * k) });
  }

  async function swapForAFullOne() {
    await wait(DRINK.refill);
    if (!here || !standing) return;
    swapping = true;
    await fade(0);
    pour(1);
    if (here) await fade(1);
    swapping = false;
  }

  return {
    glass: pint,
    get full() {
      return here && standing && level > 0;
    },
    // On the rail where a slammed table can send it flying.
    get standing() {
      return here && standing;
    },
    // Whole and in plain sight, on the rail or lying where it was knocked, not on its way in or out.
    get throwable() {
      return here && pint.visible && shown === 1 && !swapping;
    },
    arrive(already) {
      here = true;
      standOnTheRail();
      pour(1);
      if (already) show(1);
      else fade(1);
    },
    leave() {
      here = false;
      fade(0);
    },
    sip() {
      pour(level - DRINK.sip);
      if (!level) swapForAFullOne();
    },
    // Sent flying: `landed` resolves when the glass lies still, unless it is sent flying again first, and
    // `tableStands` once the table it came off is back on its feet.
    knockOver(landed, tableStands) {
      standing = false;
      fallen = landed;
      landed.then(() => {
        if (fallen === landed) shatter(landed, tableStands);
      });
    },
  };
}

function spot(seat) {
  const angle = Math.min(seatAngle(seat) + Math.atan2(TO_THE_RIGHT, RAIL_MIDDLE), RAIL_END);
  return new Vector3(Math.sin(angle) * RAIL_MIDDLE, RAIL_TOP, Math.cos(angle) * RAIL_MIDDLE);
}

function insideAt(height) {
  return INSIDE_FOOT + (INSIDE_BRIM - INSIDE_FOOT) * (height - BASE) / (BRIM - BASE) - 0.001;
}

function replace(mesh, geometry) {
  mesh.visible = Boolean(geometry);
  if (!geometry) return;
  mesh.geometry.dispose();
  mesh.geometry = geometry;
}
