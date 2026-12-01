// The bar along the west wall: counter with its taps, two shelves of Malört, drinks left on top, a
// pair of wall lamps, and a row of bar stools.

import { CylinderGeometry, PointLight, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { box, cylinder, floorShadow, lathe, placement, placer, rod, tint, tumbler, wallPlacement } from './kit.js';
import { ROOM } from './layout.js';
import { BOTTLE_GLASS, LAMP_COLOUR, MALORT } from './materials.js';

// In the bar's own frame, x runs along the wall and z out into the room.
const BAR = { z: 0.6, length: 4.6 };
const SHELF_HEIGHTS = [1.5, 1.9];
const BRACKETS = [-1.9, -0.65, 0.65, 1.9];
const LAMPS = [-1.25, 1.25];
const TAPS_X = -0.9;
const SHADE = [[0.085, -0.045], [0.035, 0.045]]; // bottom to top, so it faces out
const STOOLS = [ // along the bar, how far out from the wall, and which way the seat is turned
  { along: -1.7, out: 1.22, turn: 0.4 },
  { along: -0.55, out: 1.2, turn: 1.9 },
  { along: 0.6, out: 1.3, turn: 0.9 },
  { along: 1.75, out: 1.18, turn: 2.6 },
];

export function addBar(kit, group, random) {
  const matrix = wallPlacement('west', BAR.z);
  const bar = placer(kit, matrix);
  const backBar = placer(kit.on('west'), matrix);
  addCounter(kit, bar);
  addTaps(kit, bar);
  addShelves(kit, backBar, random);
  addDrinks(kit, bar);
  for (const x of LAMPS) addLamp(kit, backBar, x);
  const light = new PointLight(LAMP_COLOUR, 4, 7, 2);
  light.position.set(ROOM.west + 0.4, 2.2, BAR.z);
  group.add(light);
  for (const { along, out, turn } of STOOLS) addStool(kit, ROOM.west + out, BAR.z - along, turn);
}

function addCounter(kit, bar) {
  const { wood, steel } = kit.materials;
  const { length } = BAR;
  bar.put(wood, tint(box(length, 0.1, 0.46, 0, 0.05, 0.27), 0x2a2a2a));
  bar.put(wood, tint(box(length, 0.93, 0.5, 0, 0.565, 0.3), 0x6e5546));
  for (let x = -length / 2 + 0.035; x < length / 2; x += (length - 0.07) / 4) {
    bar.put(wood, tint(box(0.07, 0.86, 0.025, x, 0.56, 0.56), 0x4f3a2e));
  }
  bar.put(wood, tint(box(length + 0.08, 0.05, 0.66, 0, 1.055, 0.32), 0x9a7258));

  // foot rail on its brackets
  bar.put(steel, rod(new Vector3(-length / 2 + 0.1, 0.17, 0.7), new Vector3(length / 2 - 0.1, 0.17, 0.7), 0.022, 10));
  for (const x of BRACKETS) bar.put(steel, rod(new Vector3(x, 0.17, 0.7), new Vector3(x, 0.36, 0.56), 0.01, 6));
}

// A chrome tap tower with three handles and a drip tray under it.
function addTaps(kit, bar) {
  const { steel, painted } = kit.materials;
  bar.put(steel, box(0.42, 0.012, 0.14, TAPS_X, 1.086, 0.42));
  bar.put(steel, cylinder(0.035, 0.3, TAPS_X, 1.23, 0.32, 12));
  bar.put(steel, box(0.44, 0.06, 0.07, TAPS_X, 1.36, 0.32));
  for (const [x, colour] of [[-0.14, 0x1e1a16], [0, 0x8a2016], [0.14, 0x1e1a16]]) {
    bar.put(steel, rod(new Vector3(TAPS_X + x, 1.36, 0.35), new Vector3(TAPS_X + x, 1.3, 0.41), 0.01, 6));
    bar.put(painted, tint(cylinder(0.015, 0.16, TAPS_X + x, 1.47, 0.32, 8), colour));
  }
}

function addShelves(kit, bar, random) {
  const { wood, iron } = kit.materials;
  for (const y of SHELF_HEIGHTS) {
    bar.put(wood, tint(box(BAR.length - 0.3, 0.03, 0.22, 0, y, 0.11), 0x5c4536));
    for (const x of BRACKETS) bar.put(iron, box(0.02, 0.14, 0.16, x, y - 0.085, 0.08));
    for (let x = -BAR.length / 2 + 0.22; x < BAR.length / 2 - 0.22; x += 0.075 + random() * 0.06) {
      if (random() < 0.15) continue;
      const z = 0.1 + (random() - 0.5) * 0.05;
      const glass = BOTTLE_GLASS[Math.floor(random() * BOTTLE_GLASS.length)];
      bar.bottle(x, y + 0.015, z, glass, 0.8 + random() * 0.3);
    }
  }
}

function addDrinks(kit, bar) {
  const { painted, glass, shadow } = kit.materials;
  const top = 1.08;
  bar.bottle(0.2, top, 0.2, BOTTLE_GLASS[0]);
  bar.bottle(0.33, top, 0.27, BOTTLE_GLASS[4], 0.9);
  bar.bottle(1.95, top, 0.22, BOTTLE_GLASS[2]);
  for (const [x, z, full] of [[0.85, 0.45, true], [1.02, 0.5, false], [1.6, 0.44, true], [-1.6, 0.48, false], [-0.4, 0.46, true]]) {
    bar.put(glass, tumbler().translate(x, top, z));
    if (full) bar.put(painted, tint(cylinder(0.034, 0.075, x, 1.1275, z, 12), MALORT));
  }
  bar.put(painted, tint(box(0.32, 0.008, 0.2, 0.55, 1.084, 0.3).rotateY(0.25).translate(0.7, 0, 0), 0x7d7562)); // a bar towel
  bar.put(shadow, floorShadow(BAR.length + 0.4, 1.0, 0, 0.35));
}

function addLamp(kit, bar, x) {
  const { iron, bulb, lining } = kit.materials;
  bar.put(iron, box(0.08, 0.12, 0.02, x, 2.3, 0.01));
  bar.put(iron, rod(new Vector3(x, 2.3, 0.02), new Vector3(x, 2.36, 0.17), 0.008));
  bar.put(iron, lathe(SHADE, 16).translate(x, 2.33, 0.17));
  bar.put(lining, lathe(SHADE.map(([radius, y]) => [radius - 0.004, y]).reverse(), 16).translate(x, 2.33, 0.17));
  bar.put(bulb, new SphereGeometry(0.028, 12, 8).translate(x, 2.3, 0.17));
}

function addStool(kit, x, z, turn) {
  const { iron, painted, shadow } = kit.materials;
  const stool = placer(kit, placement(x, 0, z, turn));
  stool.put(painted, tint(new CylinderGeometry(0.19, 0.18, 0.07, 24).translate(0, 0.745, 0), 0x4e1714));
  stool.put(painted, tint(new TorusGeometry(0.185, 0.012, 6, 24).rotateX(Math.PI / 2).translate(0, 0.78, 0), 0x3a100e));
  stool.put(iron, cylinder(0.16, 0.03, 0, 0.695, 0, 20));
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const foot = new Vector3(Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2);
    const top = new Vector3(Math.cos(angle) * 0.12, 0.69, Math.sin(angle) * 0.12);
    stool.put(iron, rod(foot, top, 0.013));
  }
  stool.put(iron, new TorusGeometry(0.168, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, 0.25, 0));
  stool.put(shadow, floorShadow(0.6, 0.6, 0, 0));
}
