// Fish, an absurd amount of it, round the top of every wall as in a lake cabin: a plate rail loaded with
// fish plates, bait tins, tackle and jarred fish; trophy fish on plaques above it, with stringers, life
// rings and fish skeletons between them; rods on hooks and a net slung under the ceiling with its corks,
// glass floats and starfish; and under the rail a string of little painted fish and bobbers on their lines.
// Wordless, like the rest of the room, and fixed to its wall so the cutaway hides it with the wall.

import {
  CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, Float32BufferAttribute, MathUtils, Matrix4,
  MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { box, cylinder, lathe, placer, rod, tint, wallPlacement } from './kit.js';
import { DOOR, ROOM } from './layout.js';
import { seededRandom } from './random.js';

const RAIL = { y: 2.98, depth: 0.15, thickness: 0.03, bracketStep: 0.9 };
const RAIL_TOP = RAIL.y + RAIL.thickness / 2;
const MOUNT_Y = 3.27;   // the middle of the band of mounts between the rail and the ceiling
const MOUNT_HEIGHT = 0.5; // what fits under the ends of the ceiling beams on the side walls
const NET = { top: 3.67, drop: 0.24, sag: 0.1, tile: 0.16 };
const ROD_HEIGHTS = [3.47, 3.55, 3.62];
const CORNER = 0.17; // kept clear at each end of a wall, where the next wall's rail and net come in
const THIN = 0.42;   // a fish's thickness against its depth

// The barn door's track runs along the south wall from just west of the doorway to the east corner, with
// the slid-open panel under it: everything here stays west of it. In the south wall's own x, which runs east to west.
const BLOCKED = { south: [-ROOM.east, -(DOOR.x - DOOR.width / 2 - 0.3)] };

const SPECIES = {
  bass: { ratio: 0.3, lengths: [0.42, 0.58], back: 0x34421d, belly: 0xd8d09a, mark: 0x1e2610, pattern: 'band', fin: 0x4a5428 },
  trout: { ratio: 0.23, lengths: [0.45, 0.62], back: 0x45573a, belly: 0xece4d4, mark: 0xc8687a, pattern: 'rainbow', fin: 0x7a6a50 },
  pike: { ratio: 0.16, lengths: [0.75, 0.95], back: 0x2c3d1a, belly: 0xe2ddb0, mark: 0xcfcf8a, pattern: 'beans', fin: 0x7a5a2a },
  sunfish: { ratio: 0.52, lengths: [0.24, 0.32], back: 0x34485a, belly: 0xdc8a2c, mark: 0x22303c, pattern: 'bars', fin: 0x3a4a50 },
  perch: { ratio: 0.28, lengths: [0.3, 0.4], back: 0x5a5a1e, belly: 0xe0d27a, mark: 0x2a2a10, pattern: 'bars', fin: 0xc0602a },
  catfish: { ratio: 0.19, lengths: [0.6, 0.78], back: 0x3e3a34, belly: 0xcdc4b2, mark: 0x1e1c18, pattern: 'spots', fin: 0x3a3630, whiskers: true },
  salmon: { ratio: 0.22, lengths: [0.65, 0.8], back: 0x2f4050, belly: 0xe8ecec, mark: 0x1a2028, pattern: 'spots', fin: 0x4a5a64 },
  marlin: { ratio: 0.15, lengths: [1.35, 1.35], back: 0x15254a, belly: 0xd6dde2, mark: 0x4a78b0, pattern: 'bars', fin: 0x1a2a50, bill: true, sail: true },
};
const TROPHIES = ['bass', 'trout', 'pike', 'sunfish', 'perch', 'catfish', 'salmon', 'bass', 'trout', 'perch'];
const PANFISH = ['perch', 'sunfish', 'trout', 'bass'];
const PLAQUE_WOODS = [0x4a2e1c, 0x6b4428, 0x3a2416, 0x7a5434, 0x2e1e14];
const BRIGHTS = [0xc8402a, 0xe0b030, 0x2a8a8a, 0xd87a2a, 0x3a5aa8, 0x6aa84a, 0xe8e0c8];
const TINS = [0xa8322a, 0x2f6a3a, 0xc9a23a, 0x2a4a7a, 0xb8bcc0];
const FLOATS = [0x2f7a5a, 0x3a6a8a, 0x8a6a2a, 0x4a8a6a, 0x5a3a7a];
const TWINE = 0xcab48a;
const BRASS = 0xb08a3a;
const BONE = 0xe6dcc0;

export function addFishing(kit, walls) {
  const m = {
    ...kit.materials,
    varnish: new MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }),
    net: new MeshStandardMaterial({
      map: kit.texture(128, 128, paintNet, { repeat: true }),
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      roughness: 1,
    }),
    plate: new MeshStandardMaterial({ map: kit.texture(512, 512, paintPlates), roughness: 0.25 }),
  };
  walls.forEach(({ surface, length, middle }, index) => {
    const wall = placer(kit.on(surface), wallPlacement(surface, middle));
    const random = seededRandom(70 + index);
    for (const [left, right] of clear(-length / 2 + CORNER, length / 2 - CORNER, BLOCKED[surface])) {
      const brackets = addRail(wall, m, left, right);
      addRailClutter(wall, m, left, right, random);
      addGarland(wall, m, brackets, random);
      if (surface === 'north') {
        addMarlin(wall, m, 0, random);
        addMounts(wall, m, left, -1.05, random);
        addMounts(wall, m, 1.05, right, random);
      } else {
        addMounts(wall, m, left, right, random);
      }
      addRods(wall, m, left, right, random);
      addNet(wall, m, left, right, random);
    }
  });
}

// The stretches of [left, right] either side of a blocked span.
function clear(left, right, blocked) {
  if (!blocked) return [[left, right]];
  return [[left, blocked[0]], [blocked[1], right]].filter(([a, b]) => b - a > 0.6).map(([a, b]) => [Math.max(a, left), Math.min(b, right)]);
}

// ---- the rail ------------------------------------------------------------------------------------------

function addRail(wall, m, left, right) {
  const length = right - left;
  const middle = (left + right) / 2;
  wall.put(m.wood, tint(box(length, RAIL.thickness, RAIL.depth, middle, RAIL.y, RAIL.depth / 2), 0x4a3324));
  wall.put(m.wood, tint(box(length, 0.025, 0.012, middle, RAIL_TOP + 0.0125, RAIL.depth - 0.006), 0x3d2a1e));
  const count = Math.max(2, Math.round(length / RAIL.bracketStep) + 1);
  const brackets = [];
  for (let i = 0; i < count; i++) {
    const x = left + 0.08 + (i * (length - 0.16)) / (count - 1);
    brackets.push(x);
    wall.put(m.wood, tint(box(0.03, 0.16, 0.025, x, RAIL.y - 0.095, 0.0125), 0x3d2a1e));
    wall.put(m.wood, tint(rod(new Vector3(x, RAIL.y - 0.16, 0.02), new Vector3(x, RAIL.y - 0.02, RAIL.depth * 0.8), 0.012, 5), 0x3d2a1e));
  }
  return brackets;
}

// Plates leaning on the wall, and between them whatever a fisherman puts on a shelf, end to end.
function addRailClutter(wall, m, left, right, random) {
  const things = [
    [0.34, plateOnRail], [0.1, baitTins], [0.1, tackleBox], [0.08, reel], [0.1, jarOfFish],
    [0.1, bobberPile], [0.1, figurine], [0.08, sardines],
  ];
  let x = left + 0.06;
  while (x < right - 0.3) {
    let pick = random();
    const [, thing] = things.find(([weight]) => (pick -= weight) < 0) ?? things[0];
    x += thing(wall, m, x, random) + 0.015 + random() * 0.06;
  }
}

function plateOnRail(wall, m, x, random) {
  const radius = 0.1 + random() * 0.045;
  const tilt = 0.22;
  const design = Math.floor(random() * 4);
  const matrix = new Matrix4().makeRotationX(-tilt)
    .setPosition(x + radius, RAIL_TOP + radius * Math.cos(tilt) + 0.003, 0.075 - radius * Math.sin(tilt));
  const face = new CircleGeometry(radius * 0.97, 28).translate(0, 0, 0.0065);
  const { uv } = face.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5 + (design % 2) * 0.5, uv.getY(i) * 0.5 + (design < 2 ? 0.5 : 0));
  wall.put(m.plate, face.applyMatrix4(matrix));
  wall.put(m.painted, tint(new CylinderGeometry(radius, radius * 0.85, 0.012, 28).rotateX(Math.PI / 2).applyMatrix4(matrix), 0xe2d8c0));
  return radius * 2;
}

function baitTins(wall, m, x, random) {
  const count = 1 + Math.floor(random() * 3);
  let y = RAIL_TOP;
  for (let i = 0; i < count; i++) {
    const colour = TINS[Math.floor(random() * TINS.length)];
    const cx = x + 0.045 + (random() - 0.5) * 0.008;
    wall.put(m.painted, tint(cylinder(0.04, 0.042, cx, y + 0.021, 0.07, 14), colour));
    wall.put(m.painted, tint(cylinder(0.042, 0.006, cx, y + 0.045, 0.07, 14), new Color(colour).multiplyScalar(0.6)));
    y += 0.048;
  }
  return 0.09;
}

function tackleBox(wall, m, x, random) {
  const colour = [0x2f5a3a, 0x8a2a22, 0x4a4e52, 0x2a3a5a][Math.floor(random() * 4)];
  wall.put(m.painted, tint(box(0.2, 0.07, 0.1, x + 0.1, RAIL_TOP + 0.035, 0.07), colour));
  wall.put(m.painted, tint(box(0.205, 0.025, 0.105, x + 0.1, RAIL_TOP + 0.08, 0.07), new Color(colour).multiplyScalar(0.8)));
  wall.put(m.steel, box(0.03, 0.02, 0.004, x + 0.1, RAIL_TOP + 0.07, 0.123));
  wall.put(m.iron, rod(new Vector3(x + 0.06, RAIL_TOP + 0.093, 0.07), new Vector3(x + 0.14, RAIL_TOP + 0.093, 0.07), 0.006, 5));
  return 0.2;
}

function reel(wall, m, x, random) {
  const y = RAIL_TOP + 0.055;
  wall.put(m.steel, new CylinderGeometry(0.042, 0.042, 0.032, 16).rotateX(Math.PI / 2).translate(x + 0.045, y, 0.08));
  wall.put(m.painted, tint(new CylinderGeometry(0.03, 0.03, 0.034, 14).rotateX(Math.PI / 2).translate(x + 0.045, y, 0.08), random() < 0.5 ? 0x8a2a22 : 0x1a1a1a));
  wall.put(m.steel, box(0.05, 0.01, 0.03, x + 0.045, RAIL_TOP + 0.005, 0.08));
  wall.put(m.steel, box(0.008, 0.02, 0.008, x + 0.045, RAIL_TOP + 0.015, 0.08));
  wall.put(m.steel, box(0.05, 0.008, 0.006, x + 0.06, y + 0.01, 0.1));
  wall.put(m.painted, tint(cylinder(0.008, 0.02, x + 0.083, y + 0.01, 0.11, 6).rotateX(Math.PI / 2), 0x1a1a1a));
  return 0.09;
}

function jarOfFish(wall, m, x, random) {
  const cx = x + 0.05;
  wall.put(m.glass, lathe([[0, 0], [0.045, 0], [0.047, 0.01], [0.047, 0.12], [0.038, 0.135], [0.038, 0.145]], 16).translate(cx, RAIL_TOP, 0.07));
  wall.put(m.painted, tint(cylinder(0.04, 0.018, cx, RAIL_TOP + 0.152, 0.07, 16), random() < 0.5 ? 0xb08a3a : 0xc0c4c8));
  const count = 2 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const kind = PANFISH[Math.floor(random() * PANFISH.length)];
    const matrix = new Matrix4().makeRotationZ((random() - 0.5) * 1.2)
      .setPosition(cx + (random() - 0.5) * 0.03, RAIL_TOP + 0.03 + random() * 0.08, 0.06 + random() * 0.02);
    putFish(wall, m, fish(kind, 0.05 + random() * 0.015), matrix, random() < 0.5);
  }
  return 0.1;
}

function bobberPile(wall, m, x, random) {
  const count = 4 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const layer = i < 3 ? 0 : 1;
    const centre = new Vector3(x + 0.025 + (layer ? 0.022 + (i - 3) * 0.04 : i * 0.04), RAIL_TOP + 0.022 + layer * 0.036, 0.06 + random() * 0.04);
    const turn = new Matrix4().makeRotationFromEuler(new Euler(random() * 3, random() * 3, random() * 3));
    for (const g of bobber(0.022)) wall.put(m.varnish, g.applyMatrix4(turn).translate(centre.x, centre.y, centre.z));
  }
  return 0.13;
}

function figurine(wall, m, x, random) {
  const kind = PANFISH[Math.floor(random() * PANFISH.length)];
  const length = 0.18 + random() * 0.06;
  const height = length * SPECIES[kind].ratio;
  const cx = x + length / 2 + 0.02;
  wall.put(m.wood, tint(cylinder(0.04, 0.015, cx, RAIL_TOP + 0.0075, 0.075, 14), 0x3a2416));
  wall.put(m.wood, tint(cylinder(0.005, 0.06, cx, RAIL_TOP + 0.045, 0.075, 6), 0x3a2416));
  const matrix = new Matrix4().makeRotationZ((random() - 0.5) * 0.3).setPosition(cx, RAIL_TOP + 0.07 + height / 2, 0.075);
  putFish(wall, m, fish(kind, length, 0.12), matrix, random() < 0.5);
  return length + 0.04;
}

function sardines(wall, m, x, random) {
  const count = 2 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const colour = i % 2 ? 0xb8bcc0 : [0xa8322a, 0x2a4a7a, 0xc9a23a][Math.floor(random() * 3)];
    const geometry = box(0.1, 0.024, 0.06, 0, 0, 0).rotateY((random() - 0.5) * 0.4).translate(x + 0.055, RAIL_TOP + 0.012 + i * 0.025, 0.075);
    wall.put(m.painted, tint(geometry, colour));
  }
  return 0.11;
}

// A string of little painted fish swagged between the rail's brackets, and bobbers and spoons hanging off its edge.
function addGarland(wall, m, brackets, random) {
  const z = RAIL.depth * 0.92;
  for (let b = 0; b + 1 < brackets.length; b++) {
    const from = brackets[b];
    const to = brackets[b + 1];
    const dip = 0.08 + random() * 0.05;
    const at = (t) => new Vector3(from + (to - from) * t, RAIL.y - 0.025 - dip * (1 - (2 * t - 1) ** 2), z);
    for (let s = 0; s < 10; s++) wall.put(m.painted, tint(rod(at(s / 10), at((s + 1) / 10), 0.0025, 3), TWINE));
    const count = Math.max(3, Math.round((to - from) / 0.12));
    for (let i = 1; i < count; i++) {
      const point = at(i / count);
      const matrix = new Matrix4().makeRotationZ((random() - 0.5) * 0.5).setPosition(point.x, point.y - 0.03, z + 0.004);
      wall.put(m.varnish, tint(cutout(random() < 0.5).applyMatrix4(matrix), BRIGHTS[Math.floor(random() * BRIGHTS.length)]));
    }
    const hangs = 1 + Math.floor(random() * 3);
    for (let i = 0; i < hangs; i++) {
      const x = from + (to - from) * (0.15 + random() * 0.7);
      const drop = 0.06 + random() * 0.16;
      const top = new Vector3(x, RAIL.y - RAIL.thickness / 2, RAIL.depth - 0.012);
      const end = top.clone().setY(top.y - drop);
      wall.put(m.iron, rod(top, end, 0.0015, 3));
      if (random() < 0.65) {
        for (const g of bobber(0.024)) wall.put(m.varnish, g.translate(end.x, end.y - 0.024, end.z));
      } else {
        wall.put(m.steel, new SphereGeometry(1, 8, 6).scale(0.014, 0.036, 0.005).translate(end.x, end.y - 0.036, end.z));
        wall.put(m.varnish, tint(box(0.006, 0.04, 0.012, end.x, end.y - 0.036, end.z), 0xc8302a));
        wall.put(m.iron, rod(new Vector3(end.x, end.y - 0.07, end.z), new Vector3(end.x, end.y - 0.095, end.z), 0.002, 3));
      }
    }
  }
}

// ---- the mounts ----------------------------------------------------------------------------------------

// Trophies end to end along [left, right], with a stringer, a life ring or a skeleton every so often.
function addMounts(wall, m, left, right, random) {
  let x = left + 0.08;
  let misses = 0;
  while (misses < 4) {
    const mount = pickMount(random);
    const gap = 0.05 + random() * 0.12;
    if (x + gap + mount.width > right - 0.05) {
      misses++;
      continue;
    }
    mount.build(wall, m, x + gap + mount.width / 2);
    x += gap + mount.width;
  }
}

function pickMount(random) {
  const roll = random();
  if (roll < 0.1) return { width: 0.34, build: (wall, m, x) => addStringer(wall, m, x, random) };
  if (roll < 0.18) return { width: 0.46, build: (wall, m, x) => addLifeRing(wall, m, x, random) };
  if (roll < 0.25) return { width: 0.74, build: (wall, m, x) => addSkeleton(wall, m, x, random) };
  const kind = TROPHIES[Math.floor(random() * TROPHIES.length)];
  const [shortest, longest] = SPECIES[kind].lengths;
  const length = MathUtils.lerp(shortest, longest, random());
  return { width: length * 1.12 + 0.06, build: (wall, m, x) => addTrophy(wall, m, x, kind, length, random) };
}

function addTrophy(wall, m, x, kind, length, random) {
  const height = length * SPECIES[kind].ratio;
  const width = length * 1.12 + 0.06;
  const tall = Math.min(MOUNT_HEIGHT, height * 1.5 + 0.12);
  const style = ['oval', 'shield', 'board'][Math.floor(random() * 3)];
  const y = MOUNT_Y + (random() - 0.5) * (MOUNT_HEIGHT - tall);
  wall.put(m.wood, tint(plaque(width, tall, style).translate(x, y, 0), PLAQUE_WOODS[Math.floor(random() * PLAQUE_WOODS.length)]));
  wall.put(m.painted, tint(box(0.07, 0.022, 0.004, x, y - tall / 2 + 0.035, 0.032), BRASS));
  const matrix = new Matrix4().makeRotationZ((random() - 0.5) * 0.16).setPosition(x, y + 0.01, 0.034 + (height / 2) * THIN);
  putFish(wall, m, fish(kind, length, 0.08 + random() * 0.1), matrix, random() < 0.5);
}

function addMarlin(wall, m, x, random) {
  const length = SPECIES.marlin.lengths[0];
  const height = length * SPECIES.marlin.ratio;
  wall.put(m.wood, tint(plaque(length * 1.25, 0.34, 'board').translate(x, MOUNT_Y - 0.03, 0), 0x2e1e14));
  for (const side of [-1, 1]) wall.put(m.painted, tint(box(0.1, 0.03, 0.004, x + side * 0.4, MOUNT_Y - 0.17, 0.032), BRASS));
  const matrix = new Matrix4().makeRotationZ(0.06).setPosition(x, MOUNT_Y - 0.05, 0.04 + (height / 2) * THIN);
  putFish(wall, m, fish('marlin', length, 0.12), matrix, random() < 0.5);
}

// Three or four panfish hung by the jaw from a cord off a nail.
function addStringer(wall, m, x, random) {
  const nail = new Vector3(x, MOUNT_Y + 0.22, 0.01);
  wall.put(m.iron, box(0.012, 0.012, 0.03, nail.x, nail.y, 0.015));
  const count = 3 + Math.floor(random() * 2);
  for (let i = 0; i < count; i++) {
    const kind = PANFISH[Math.floor(random() * PANFISH.length)];
    const length = 0.17 + random() * 0.1;
    const height = length * SPECIES[kind].ratio;
    const sideways = ((i + 0.5) / count - 0.5) * 0.26;
    const jaw = new Vector3(x + sideways, nail.y - 0.05 - random() * 0.05, 0.02 + (height / 2) * THIN);
    wall.put(m.painted, tint(rod(nail, jaw, 0.003, 3), TWINE));
    const matrix = new Matrix4().makeRotationZ(Math.PI / 2 + (random() - 0.5) * 0.3).setPosition(jaw.x, jaw.y - length / 2, jaw.z);
    putFish(wall, m, fish(kind, length), matrix, random() < 0.5);
  }
}

function addLifeRing(wall, m, x, random) {
  const ring = new TorusGeometry(0.17, 0.048, 8, 24).translate(x, MOUNT_Y, 0.05);
  const { position } = ring.attributes;
  const colours = new Float32Array(position.count * 3);
  const red = new Color(random() < 0.7 ? 0xc0301e : 0xd86a1a);
  const white = new Color(0xece6d6);
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getY(i) - MOUNT_Y, position.getX(i) - x) + Math.PI / 4;
    const colour = Math.floor((angle + Math.PI * 2) / (Math.PI / 2)) % 2 ? red : white;
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  ring.setAttribute('color', new Float32BufferAttribute(colours, 3));
  wall.put(m.varnish, ring);
  for (const angle of [0.6, 2.2, 3.8, 5.4]) {
    const around = (r, a) => new Vector3(x + Math.cos(angle + a) * r, MOUNT_Y + Math.sin(angle + a) * r, 0.1);
    for (let s = 0; s < 4; s++) wall.put(m.painted, tint(rod(around(0.22, s * 0.25), around(0.22, (s + 1) * 0.25), 0.007, 4), TWINE));
  }
  wall.put(m.iron, box(0.014, 0.014, 0.05, x, MOUNT_Y + 0.21, 0.025));
}

function addSkeleton(wall, m, x, random) {
  const y = MOUNT_Y + (random() - 0.5) * 0.08;
  wall.put(m.wood, tint(box(0.72, 0.28, 0.025, x, y, 0.0125), 0x2a2420));
  const bone = (from, to, radius = 0.005) => wall.put(m.painted, tint(rod(from, to, radius, 4), BONE));
  const z = 0.04;
  const head = x + 0.22;
  const tail = x - 0.24;
  bone(new Vector3(tail, y, z), new Vector3(head - 0.04, y, z), 0.007);
  for (let i = 0; i < 11; i++) {
    const along = tail + 0.04 + i * 0.038;
    const reach = 0.035 + Math.sin((i / 10) * Math.PI) * 0.06;
    bone(new Vector3(along, y, z), new Vector3(along - 0.03, y + reach, z));
    bone(new Vector3(along, y, z), new Vector3(along - 0.025, y - reach * 0.9, z));
  }
  for (const spread of [-0.09, -0.04, 0.04, 0.09]) bone(new Vector3(tail, y, z), new Vector3(tail - 0.08, y + spread, z), 0.004);
  wall.put(m.painted, tint(new SphereGeometry(1, 12, 8).scale(0.075, 0.055, 0.025).translate(head + 0.02, y + 0.005, z), BONE));
  wall.put(m.painted, tint(new SphereGeometry(0.014, 8, 6).translate(head + 0.04, y + 0.02, z + 0.02), 0x15110e));
  bone(new Vector3(head + 0.07, y - 0.025, z), new Vector3(head + 0.11, y - 0.01, z), 0.006);
}

// ---- above: rods and the net ---------------------------------------------------------------------------

function addRods(wall, m, left, right, random) {
  const length = right - left;
  const count = Math.max(1, Math.ceil(length / 1.5));
  for (let i = 0; i < count; i++) {
    const rodLength = Math.min(length - 0.1, 1.9 + random() * 0.8);
    const start = left + 0.05 + random() * (length - 0.1 - rodLength);
    const y = ROD_HEIGHTS[i % ROD_HEIGHTS.length] + (random() - 0.5) * 0.02;
    addRod(wall, m, start, rodLength, y, 0.15, random() < 0.5);
  }
}

// A rod lying across two brass hooks, its butt at `start` (or at the far end if `reversed`).
function addRod(wall, m, start, length, y, z, reversed) {
  const blank = [0x2a1a10, 0x1d3a2a, 0xb89a4a, 0x5a1c18, 0x1a2440][Math.floor(Math.abs(Math.sin(start * 91)) * 5)];
  const turn = new Matrix4().makeRotationZ(reversed ? Math.PI / 2 : -Math.PI / 2);
  const along = (t) => (reversed ? start + length - t : start + t);
  const place = (geometry, t, up = 0, out = 0) => geometry.applyMatrix4(turn).translate(along(t), y + up, z + out);
  wall.put(m.painted, tint(place(new CylinderGeometry(0.0025, 0.008, length * 0.84, 6), length * 0.16 + length * 0.42), blank));
  wall.put(m.wood, tint(place(new CylinderGeometry(0.014, 0.014, length * 0.15, 8), length * 0.08), 0xb08a5a));
  wall.put(m.painted, tint(place(new CylinderGeometry(0.016, 0.016, 0.02, 8), 0.005), 0x161210));
  wall.put(m.steel, new CylinderGeometry(0.036, 0.036, 0.028, 14).rotateX(Math.PI / 2).translate(along(length * 0.12), y - 0.045, z));
  wall.put(m.steel, box(0.04, 0.03, 0.008, along(length * 0.12), y - 0.018, z));
  for (let t = 0.3; t < 0.98; t += 0.14) wall.put(m.iron, box(0.004, 0.018, 0.004, along(length * t), y - 0.012, z));
  for (const t of [0.22, 0.72]) {
    const x = along(length * t);
    wall.put(m.painted, tint(rod(new Vector3(x, y - 0.016, 0), new Vector3(x, y - 0.016, z + 0.016), 0.005, 4), BRASS));
    wall.put(m.painted, tint(box(0.008, 0.03, 0.008, x, y - 0.004, z + 0.016), BRASS));
  }
}

// The net in swags under the ceiling, corks along its top edge, a glass float or a starfish caught here and there.
function addNet(wall, m, left, right, random) {
  const count = Math.max(1, Math.round((right - left) / 1.6));
  const width = (right - left) / count;
  for (let i = 0; i < count; i++) addSwag(wall, m, left + i * width, width, random);
  wall.put(m.iron, box(0.015, 0.015, 0.04, right, NET.top, 0.02));
}

function addSwag(wall, m, x0, width, random) {
  const surface = (along, down) => {
    const s = Math.sin(Math.PI * along);
    return new Vector3(x0 + along * width, NET.top - down * NET.drop - s * NET.sag * (0.5 + 0.7 * down), 0.04 + s * (0.03 + 0.06 * down));
  };
  const geometry = new PlaneGeometry(1, 1, Math.ceil(width / 0.08), 6);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const point = surface(position.getX(i) + 0.5, 0.5 - position.getY(i));
    position.setXYZ(i, point.x, point.y, point.z);
    uv.setXY(i, point.x / NET.tile, point.y / NET.tile);
  }
  geometry.computeVertexNormals();
  wall.put(m.net, geometry);
  wall.put(m.iron, box(0.015, 0.015, 0.04, x0, NET.top, 0.02));

  for (let along = 0.06; along < 0.97; along += 0.2 / width) {
    const point = surface(along, 0);
    wall.put(m.varnish, tint(new CylinderGeometry(0.02, 0.02, 0.05, 8).rotateZ(Math.PI / 2).translate(point.x, point.y, point.z + 0.01), 0xb88a52));
  }
  if (random() < 0.7) {
    const radius = 0.05 + random() * 0.03;
    const point = surface(0.25 + random() * 0.5, 0.65);
    wall.put(m.varnish, tint(new SphereGeometry(radius, 10, 7).translate(point.x, point.y, point.z + radius * 0.8), FLOATS[Math.floor(random() * FLOATS.length)]));
  }
  if (random() < 0.55) {
    const point = surface(0.15 + random() * 0.7, 0.3 + random() * 0.5);
    const star = new ExtrudeGeometry(starShape(0.06 + random() * 0.025), { depth: 0.012, bevelEnabled: false });
    wall.put(m.varnish, tint(star.rotateZ(random() * 6).translate(point.x, point.y, point.z + 0.01), random() < 0.6 ? 0xd2702a : 0xb8402a));
  }
}

// ---- fish ----------------------------------------------------------------------------------------------

function putFish(wall, m, parts, matrix, mirrored) {
  for (const part of parts) wall.put(part.userData.fin ? m.painted : m.varnish, (mirrored ? mirrorX(part) : part).applyMatrix4(matrix));
}

// A fish `length` long along x, nose toward +x and its show side toward +z, centred on the origin; `curl`
// swings the tail out toward +z as a trophy mount's does. Every part carries its own vertex colours.
function fish(kind, length, curl = 0) {
  const species = SPECIES[kind];
  const height = length * species.ratio;
  const radius = (u) => (height / 2) * Math.pow(Math.sin(Math.PI * (0.07 + 0.93 * Math.pow(u, 1.4))), 0.7);
  const x = (u) => -length / 2 + u * length;
  const tiny = length < 0.1; // the fish in the jars, seen through glass from across the room
  const steps = tiny ? 8 : 16;
  const profile = [];
  for (let i = 0; i <= steps; i++) profile.push([radius(i / steps), (i / steps) * length]);
  const body = lathe(profile, tiny ? 6 : 10).rotateZ(-Math.PI / 2).translate(-length / 2, 0, 0).scale(1, 1, THIN);
  paintBody(body, species, length, height);
  const parts = [body];
  if (tiny) return bend(parts, length, curl);
  const fin = (shape) => {
    const geometry = tint(new ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.002), species.fin);
    geometry.userData.fin = true; // matte, where the lacquered body is glossy
    parts.push(geometry);
  };

  const root = x(0.02);
  const span = height * (species.sail ? 0.85 : 0.6);
  const reach = Math.min(height * 0.9, length * 0.2);
  const tail = new Shape();
  tail.moveTo(root + 0.02 * length, radius(0.02) * 0.9);
  tail.lineTo(root - reach, span);
  tail.quadraticCurveTo(root - reach * 0.5, 0, root - reach, -span);
  tail.lineTo(root + 0.02 * length, -radius(0.02) * 0.9);
  tail.closePath();
  fin(tail);

  const dorsal = new Shape();
  if (species.sail) {
    dorsal.moveTo(x(0.78), radius(0.78) * 0.8);
    dorsal.lineTo(x(0.72), radius(0.72) + height * 0.75);
    dorsal.quadraticCurveTo(x(0.5), radius(0.5) + height * 0.45, x(0.22), radius(0.22) + height * 0.2);
    dorsal.lineTo(x(0.22), radius(0.22) * 0.8);
  } else {
    dorsal.moveTo(x(0.68), radius(0.68) * 0.85);
    dorsal.lineTo(x(0.6), radius(0.6) + height * 0.32);
    dorsal.quadraticCurveTo(x(0.45), radius(0.45) + height * 0.2, x(0.3), radius(0.3) + height * 0.08);
    dorsal.lineTo(x(0.3), radius(0.3) * 0.85);
  }
  dorsal.closePath();
  fin(dorsal);

  const anal = new Shape();
  anal.moveTo(x(0.42), -radius(0.42) * 0.85);
  anal.lineTo(x(0.36), -radius(0.36) - height * 0.2);
  anal.lineTo(x(0.24), -radius(0.24) - height * 0.04);
  anal.lineTo(x(0.24), -radius(0.24) * 0.85);
  anal.closePath();
  fin(anal);

  const pectoral = new Shape();
  pectoral.moveTo(0, 0);
  pectoral.lineTo(-height * 0.45, -height * 0.14);
  pectoral.lineTo(-height * 0.36, height * 0.06);
  pectoral.closePath();
  fin(pectoral);
  parts.at(-1).translate(x(0.74), -height * 0.16, radius(0.74) * THIN * 0.9);

  const eye = Math.max(0.004, height * 0.07);
  const eyeZ = radius(0.9) * THIN * 0.85;
  parts.push(tint(new SphereGeometry(eye, 6, 4).scale(1, 1, 0.6).translate(x(0.9), height * 0.08, eyeZ), 0xc89a30));
  parts.push(tint(new SphereGeometry(eye * 0.6, 5, 3).translate(x(0.9) + eye * 0.1, height * 0.08, eyeZ + eye * 0.3), 0x0c0a08));

  if (species.bill) {
    const bill = length * 0.28;
    parts.push(tint(new CylinderGeometry(0.003, height * 0.12, bill, 8).rotateZ(-Math.PI / 2).translate(length / 2 + bill / 2 - 0.02, -height * 0.04, 0), species.back));
  }
  if (species.whiskers) {
    const mouth = new Vector3(x(0.99), -height * 0.08, radius(0.95) * THIN);
    for (const [dx, dy, dz] of [[0.5, -0.5, 0.03], [0.7, 0.15, 0.04], [0.35, -0.7, -0.01]]) {
      parts.push(tint(rod(mouth, mouth.clone().add(new Vector3(height * dx, height * dy, dz)), 0.0025, 4), 0x1e1c18));
    }
  }

  return bend(parts, length, curl);
}

function bend(parts, length, curl) {
  for (const part of parts) {
    const { position } = part.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = (position.getX(i) + length / 2) / length;
      position.setZ(i, position.getZ(i) + curl * length * Math.max(0, 1 - u) ** 2);
    }
  }
  return parts;
}

// Dark back to pale belly, the species' markings over it, and a dark line at the gill.
function paintBody(geometry, species, length, height) {
  const { position } = geometry.attributes;
  const colours = new Float32Array(position.count * 3);
  const back = new Color(species.back);
  const belly = new Color(species.belly);
  const mark = new Color(species.mark);
  const colour = new Color();
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / length + 0.5;
    const v = position.getY(i) / (height / 2);
    colour.copy(belly).lerp(back, MathUtils.smoothstep(v, -0.4, 0.45));
    colour.lerp(mark, marking(species.pattern, u, v));
    if (Math.abs(u - 0.76) < 0.018) colour.multiplyScalar(0.55);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
}

function marking(pattern, u, v) {
  const spots = (threshold) => (v > -0.3 && Math.sin(u * 66) * Math.sin(v * 12 + u * 30) > threshold ? 0.85 : 0);
  switch (pattern) {
    case 'band': return u < 0.85 && Math.abs(v - 0.05 - 0.15 * Math.sin(u * 31)) < 0.17 ? 0.75 : 0;
    case 'rainbow': return Math.abs(v + 0.05) < 0.2 ? 0.7 : spots(0.82);
    case 'beans': return Math.abs(v) < 0.65 && Math.sin(u * 60) * Math.sin(v * 9 + u * 20) > 0.5 ? 0.8 : 0;
    case 'bars': return u < 0.82 && v > -0.5 && Math.sin(u * 44) > 0.35 ? 0.7 : 0;
    case 'spots': return spots(0.7);
    default: return 0;
  }
}

// The flat painted fish on the garland string: an oval body and a forked tail, nose toward +x unless `turned`.
function cutout(turned) {
  const shape = new Shape();
  shape.moveTo(0.045, 0);
  shape.quadraticCurveTo(0.02, 0.024, -0.02, 0.008);
  shape.lineTo(-0.045, 0.02);
  shape.lineTo(-0.036, 0);
  shape.lineTo(-0.045, -0.02);
  shape.lineTo(-0.02, -0.008);
  shape.quadraticCurveTo(0.02, -0.024, 0.045, 0);
  const geometry = new ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false, curveSegments: 2 });
  return turned ? mirrorX(geometry) : geometry;
}

// Red over white with a little peg on top, `radius` round, centred on the origin.
function bobber(radius) {
  return [
    tint(new SphereGeometry(radius, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0xc8261e),
    tint(new SphereGeometry(radius, 8, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf0ece0),
    tint(new CylinderGeometry(0.003, 0.003, radius * 0.8, 5).translate(0, radius * 1.3, 0), 0xc8261e),
  ];
}

function starShape(radius) {
  const shape = new Shape();
  for (let i = 0; i <= 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? radius * 0.4 : radius;
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return shape;
}

function plaque(width, height, style) {
  const w = width / 2;
  const h = height / 2;
  const shape = new Shape();
  if (style === 'oval') {
    shape.absellipse(0, 0, w, h, 0, Math.PI * 2);
  } else if (style === 'shield') {
    shape.moveTo(-w, h * 0.6);
    shape.quadraticCurveTo(0, h * 1.25, w, h * 0.6);
    shape.lineTo(w, -h * 0.3);
    shape.quadraticCurveTo(w * 0.6, -h, 0, -h);
    shape.quadraticCurveTo(-w * 0.6, -h, -w, -h * 0.3);
    shape.closePath();
  } else {
    const c = Math.min(w, h) * 0.25;
    shape.moveTo(-w + c, h);
    for (const [px, py] of [[w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]]) shape.lineTo(px, py);
    shape.closePath();
  }
  return new ExtrudeGeometry(shape, { depth: 0.02, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1, curveSegments: 8 });
}

// Mirrors a part left to right, keeping its faces facing out.
function mirrorX(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.scale(-1, 1, 1);
  for (const attribute of Object.values(flat.attributes)) {
    const { array, itemSize } = attribute;
    for (let first = 0; first < attribute.count; first += 3) {
      for (let k = 0; k < itemSize; k++) {
        const b = (first + 1) * itemSize + k;
        const c = (first + 2) * itemSize + k;
        [array[b], array[c]] = [array[c], array[b]];
      }
    }
  }
  return flat;
}

// ---- textures ------------------------------------------------------------------------------------------

// One diamond of tarred cord with its knots; it tiles.
function paintNet(ctx) {
  const size = ctx.canvas.width;
  ctx.strokeStyle = '#a8916a';
  ctx.lineWidth = size * 0.07;
  for (const offset of [-size, 0, size]) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + size, size);
    ctx.moveTo(offset + size, 0);
    ctx.lineTo(offset, size);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a7450';
  for (const [x, y] of [[0, 0], [size, 0], [0, size], [size, size], [size / 2, size / 2]]) {
    ctx.beginPath();
    ctx.arc(x, y, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Four glazed plates in a 2×2 atlas, each a different fish in a different ink.
function paintPlates(ctx) {
  const designs = [
    { glaze: '#efe6d2', ink: '#24468a', tall: 0.42 },
    { glaze: '#f2ead8', ink: '#1f5a4a', tall: 0.7 },
    { glaze: '#ece0c4', ink: '#8a2a22', tall: 0.32 },
    { glaze: '#f0e8d6', ink: '#2a3a6a', tall: 0.5 },
  ];
  designs.forEach(({ glaze, ink, tall }, i) => {
    ctx.save();
    ctx.translate((i % 2) * 256 + 128, Math.floor(i / 2) * 256 + 128);
    ctx.fillStyle = glaze;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 116, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 28; k++) {
      const angle = (k / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 106, Math.sin(angle) * 106, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(-0.25 + i * 0.15);
    const ry = 62 * tall;
    ctx.beginPath();
    ctx.ellipse(6, -6, 58, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-46, -6);
    ctx.lineTo(-82, -6 - ry * 0.9);
    ctx.lineTo(-70, -6);
    ctx.lineTo(-82, -6 + ry * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = glaze;
    ctx.lineWidth = 2;
    for (let row = -1; row <= 1; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.beginPath();
        ctx.arc(-24 + col * 14, -6 + row * ry * 0.4, 7, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = glaze;
    ctx.beginPath();
    ctx.arc(42, -6 - ry * 0.25, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    for (const y of [ry + 14, ry + 28]) {
      ctx.beginPath();
      for (let x = -70; x <= 70; x += 4) ctx.lineTo(x, y + Math.sin(x / 8) * 4);
      ctx.stroke();
    }
    ctx.restore();
  });
}
