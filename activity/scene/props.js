// The odds and ends round the walls: crates of Malört and a keg, a dartboard with its lamp, a cue rack, a
// side table, a hay bale with a bucket of apples, and a coat stand by the door. All stand well back from
// the table, leaving the floor round it clear.

import { CircleGeometry, CylinderGeometry, MeshStandardMaterial, PointLight, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { box, cylinder, floorShadow, lathe, placement, placer, rod, tint, tumbler, wallPlacement } from './kit.js';
import { ROOM } from './layout.js';
import { BOTTLE_GLASS, LAMP_COLOUR, MALORT } from './materials.js';
import { seededRandom } from './random.js';

const CRATES_AND_KEG = { x: 5.3 };      // against the north wall
const DARTBOARD = { z: 0.4, y: 1.73 };   // on the east wall; y is the bullseye
const CUE_RACK = { z: 5.3 };             // on the east wall
const SIDE_TABLE = { x: 5.75, z: 1.95, turn: 0.3 };
const HAY_BALE = { x: -5.3 };            // against the north wall
const COAT_STAND = { x: 0.6, z: ROOM.south - 0.4 };

// `random` carries on from the bar's, so the apples and straw land where they always have.
export function addProps(kit, group, random) {
  addCratesAndKeg(kit);
  addDartboard(kit, group);
  addCueRack(kit);
  addSideTable(kit);
  addHayBale(kit, random);
  addCoatStand(kit);
}

function addCratesAndKeg(kit) {
  const { steel, iron, shadow } = kit.materials;
  const corner = placer(kit, placement(CRATES_AND_KEG.x, 0, ROOM.north));
  addCrate(kit, corner.child(-0.32, 0, 0.24, 0.04));
  addCrate(kit, corner.child(0.24, 0, 0.27, -0.07));
  const top = corner.child(-0.3, 0.31, 0.26, 0.12);
  addCrate(kit, top);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) top.bottle(-0.18 + i * 0.12, 0.015, -0.1 + j * 0.1, BOTTLE_GLASS[1 + ((i + j) % 2)], 0.9);
  }
  corner.put(shadow, floorShadow(1.3, 0.7, -0.03, 0.26));

  corner.put(steel, lathe([
    [0, 0.008], [0.17, 0.008], [0.19, 0], [0.2, 0.04], [0.188, 0.062], [0.205, 0.09], [0.205, 0.465],
    [0.188, 0.493], [0.2, 0.515], [0.19, 0.555], [0.17, 0.547], [0, 0.547],
  ], 24).translate(0.55, 0, 0.8));
  corner.put(steel, cylinder(0.03, 0.03, 0.55, 0.56, 0.8, 12));
  corner.put(iron, box(0.05, 0.03, 0.09, 0.55, 0.585, 0.8));
  corner.put(shadow, floorShadow(0.6, 0.6, 0.55, 0.8));
}

// An open slatted crate: base, two slats a side, and solid ends.
function addCrate(kit, crate) {
  const boards = [
    [0.5, 0.015, 0.34, 0, 0.0075, 0],
    [0.5, 0.1, 0.015, 0, 0.06, 0.1625],
    [0.5, 0.1, 0.015, 0, 0.06, -0.1625],
    [0.5, 0.1, 0.015, 0, 0.255, 0.1625],
    [0.5, 0.1, 0.015, 0, 0.255, -0.1625],
    [0.015, 0.31, 0.31, 0.2425, 0.155, 0],
    [0.015, 0.31, 0.31, -0.2425, 0.155, 0],
  ];
  for (const [width, height, depth, x, y, z] of boards) {
    crate.put(kit.materials.wood, tint(box(width, height, depth, x, y, z), 0xd9b484));
  }
}

// The board in a cabinet with its doors open, three darts in it, and a lamp above.
function addDartboard(kit, group) {
  const { wood, iron, painted, shadow, bulb } = kit.materials;
  const wall = placer(kit.on('east'), wallPlacement('east', DARTBOARD.z));
  const centreY = DARTBOARD.y;
  wall.put(wood, tint(box(0.64, 0.66, 0.07, 0, centreY, 0.035), 0x3b2a20));
  for (const side of [-1, 1]) {
    const door = box(0.32, 0.66, 0.025, -side * 0.16, 0, 0).rotateY(side * 1.25).translate(side * 0.32, centreY, 0.07);
    wall.put(wood, tint(door, 0x4a3426));
  }

  const face = new MeshStandardMaterial({ map: kit.texture(512, 512, paintDartboard), roughness: 0.85 });
  wall.put(face, new CircleGeometry(0.225, 48).translate(0, centreY, 0.112));
  const rim = new CylinderGeometry(0.228, 0.228, 0.04, 48, 1, true).rotateX(Math.PI / 2).translate(0, centreY, 0.092);
  wall.put(painted, tint(rim, 0x151515));
  for (const [x, y, colour] of [[0.02, 0.15, 0x9c1b17], [-0.05, 0.11, 0x9c1b17], [0.07, -0.04, 0x1d4f8a]]) {
    const tip = new Vector3(x, centreY + y, 0.112);
    const tail = new Vector3(x + 0.015, centreY + y + 0.03, 0.24);
    wall.put(iron, rod(tip, tail, 0.004, 6));
    wall.put(painted, tint(box(0.003, 0.045, 0.05, tail.x, tail.y + 0.005, tail.z), colour));
    wall.put(painted, tint(box(0.045, 0.003, 0.05, tail.x, tail.y + 0.005, tail.z), colour));
  }
  wall.put(shadow, floorShadow(0.9, 0.3, 0, 0.15));

  wall.put(iron, rod(new Vector3(0, 2.22, 0), new Vector3(0, 2.22, 0.3), 0.008));
  wall.put(iron, new CylinderGeometry(0.03, 0.08, 0.1, 16, 1, true).translate(0, 2.17, 0.3));
  wall.put(bulb, new SphereGeometry(0.025, 12, 8).translate(0, 2.14, 0.3));
  const light = new PointLight(LAMP_COLOUR, 1.2, 4, 2);
  light.position.set(ROOM.east - 0.32, 2.08, DARTBOARD.z);
  group.add(light);
}

// A wall rack with four cues standing in it, the last one leaning.
function addCueRack(kit) {
  const { wood, painted } = kit.materials;
  const wall = placer(kit.on('east'), wallPlacement('east', CUE_RACK.z));
  wall.put(wood, tint(box(0.56, 0.1, 0.06, 0, 1.42, 0.03), 0x4a3426));
  wall.put(wood, tint(box(0.56, 0.05, 0.12, 0, 0.025, 0.06), 0x4a3426));
  [-0.2, -0.07, 0.06, 0.19].forEach((x, i) => {
    const lean = i === 3 ? 0.06 : 0;
    const shaft = new CylinderGeometry(0.0065, 0.011, 1.05, 8).translate(0, 0.98, 0).rotateZ(-lean).translate(x, 0, 0.07);
    const butt = new CylinderGeometry(0.011, 0.015, 0.46, 8).translate(0, 0.23, 0).rotateZ(-lean).translate(x, 0.05, 0.07);
    wall.put(wood, tint(shaft, 0xc9a173));
    wall.put(painted, tint(butt, 0x1d1410));
  });
  wall.put(painted, tint(box(0.012, 0.014, 0.014, 0.25, 1.48, 0.04), 0x2f6fa0)); // a cube of chalk
}

// A pedestal table with an ashtray of stubbed-out butts, a drink and a bottle.
function addSideTable(kit) {
  const { wood, iron, steel, painted, glass, shadow } = kit.materials;
  const table = placer(kit, placement(SIDE_TABLE.x, 0, SIDE_TABLE.z, SIDE_TABLE.turn));
  table.put(wood, tint(cylinder(0.3, 0.04, 0, 0.74, 0, 28), 0x5b4232));
  table.put(iron, cylinder(0.035, 0.7, 0, 0.37, 0, 10));
  table.put(iron, new CylinderGeometry(0.16, 0.22, 0.03, 20).translate(0, 0.015, 0));

  table.put(steel, lathe([[0, 0], [0.07, 0], [0.076, 0.024], [0.062, 0.026], [0.056, 0.007], [0, 0.007]], 18).translate(-0.08, 0.76, 0.06));
  table.put(painted, tint(cylinder(0.05, 0.004, -0.08, 0.768, 0.06, 12), 0x3a3836));
  for (const [angle, offset] of [[0.3, 0.01], [1.4, -0.015], [2.6, 0.02]]) {
    const butt = new CylinderGeometry(0.0055, 0.0055, 0.035, 6).rotateZ(Math.PI / 2).rotateY(angle);
    table.put(painted, tint(butt.translate(-0.08 + offset, 0.774, 0.06 + offset), 0xd4c7aa));
  }

  table.put(glass, tumbler().translate(0.1, 0.76, -0.08));
  table.put(painted, tint(cylinder(0.034, 0.05, 0.1, 0.795, -0.08, 12), MALORT));
  table.bottle(0.05, 0.76, 0.12, BOTTLE_GLASS[1]);
  table.put(shadow, floorShadow(0.8, 0.8, 0, 0));
}

// A hay bale shedding straw, and beside it a bucket of apples with a few carrots on the floor.
function addHayBale(kit, random) {
  const { hay, steel, iron, painted, shadow } = kit.materials;
  const corner = placer(kit, placement(HAY_BALE.x, 0, ROOM.north));
  corner.put(hay, box(0.95, 0.42, 0.45, 0, 0.21, 0.27).rotateY(0.04));
  for (let i = 0; i < 14; i++) {
    const straw = box(0.1 + random() * 0.08, 0.004, 0.006, 0, 0.003, 0).rotateY(random() * Math.PI);
    const x = (random() - 0.5) * 1.3;
    const z = 0.55 + random() * 0.25;
    corner.put(painted, tint(straw.translate(x, 0, z), 0xb89a52));
  }
  corner.put(shadow, floorShadow(1.3, 0.8, 0, 0.3));

  const bucket = corner.child(0.72, 0, 0.23, 0);
  bucket.put(steel, lathe([
    [0, 0.005], [0.11, 0.005], [0.115, 0], [0.155, 0.28], [0.162, 0.285], [0.155, 0.29], [0.145, 0.28], [0.106, 0.02], [0, 0.02],
  ], 24));
  bucket.put(iron, new TorusGeometry(0.155, 0.004, 4, 16, Math.PI).rotateY(0.4).translate(0, 0.28, 0)); // the handle
  for (let i = 0; i < 13; i++) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random()) * 0.1;
    const colour = random() < 0.7 ? 0x8c1a12 : 0x6f8a22;
    const apple = new SphereGeometry(0.042, 10, 8).translate(Math.cos(angle) * reach, 0.27 + (0.1 - reach) * 0.4, Math.sin(angle) * reach);
    bucket.put(painted, tint(apple, colour));
  }
  for (const [x, z, angle] of [[0.2, 0.05, 0.4], [0.24, 0.13, 1.1], [0.16, 0.2, -0.3]]) {
    const carrot = new CylinderGeometry(0.018, 0.004, 0.17, 8).rotateZ(Math.PI / 2).rotateY(angle).translate(x, 0.018, z);
    bucket.put(painted, tint(carrot, 0xc4561a));
  }
  bucket.put(shadow, floorShadow(0.45, 0.45, 0.04, 0.04));
}

// A bentwood stand on three feet, an old coat hanging off one hook and a hat on another.
function addCoatStand(kit) {
  const { wood, painted, shadow } = kit.materials;
  const stand = placer(kit, placement(COAT_STAND.x, 0, COAT_STAND.z, 0.5));
  const top = 1.85;
  stand.put(wood, tint(cylinder(0.022, top, 0, top / 2, 0, 10), 0x2e1f15));
  stand.put(wood, tint(lathe([[0.04, 0], [0.04, 0.03], [0, 0.06]], 10).translate(0, top, 0), 0x2e1f15));
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    stand.put(wood, tint(rod(new Vector3(0, 0.3, 0), new Vector3(Math.cos(angle) * 0.32, 0.01, Math.sin(angle) * 0.32), 0.015, 6), 0x2e1f15));
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    const tip = new Vector3(Math.cos(angle) * 0.17, top - 0.02, Math.sin(angle) * 0.17);
    stand.put(wood, tint(rod(new Vector3(0, top - 0.16, 0), tip, 0.01, 6), 0x2e1f15));
  }

  const coat = lathe([[0, 0.45], [0.27, 0.48], [0.25, 0.9], [0.2, 1.4], [0.24, 1.6], [0.13, 1.7], [0, 1.72]], 14);
  stand.put(painted, tint(coat.scale(1, 1, 0.5).translate(0.2, 0, 0.05), 0x3b2f22));
  for (const side of [-1, 1]) {
    const sleeve = rod(new Vector3(0.2 + side * 0.22, 1.58, 0.05), new Vector3(0.2 + side * 0.25, 0.8, 0.1), 0.06, 8);
    stand.put(painted, tint(sleeve, 0x34291e));
  }
  const hat = placer(kit, placement(COAT_STAND.x, 0, COAT_STAND.z, 0.5).multiply(placement(-0.1, top - 0.02, -0.1)));
  hat.put(painted, tint(cylinder(0.17, 0.012, 0, 0, 0, 20), 0x1b1918));
  hat.put(painted, tint(new CylinderGeometry(0.1, 0.11, 0.12, 16).translate(0, 0.066, 0), 0x1b1918));
  hat.put(painted, tint(cylinder(0.111, 0.025, 0, 0.022, 0, 16), 0x5a1d18));
  stand.put(shadow, floorShadow(0.8, 0.8, 0, 0));
}

// A standard board, measured in millimetres from the bull, peppered with old dart holes.
function paintDartboard(ctx) {
  const random = seededRandom(9);
  const centre = 256;
  const ring = (mm) => mm * (256 / 225);
  const sector = (Math.PI * 2) / 20;
  ctx.fillStyle = '#121110';
  ctx.fillRect(0, 0, 512, 512);

  // double ring, outer single, treble ring, inner single
  const bands = [
    [170, 162, ['#9a221c', '#1f5e36']],
    [162, 107, ['#16140f', '#ddd0b0']],
    [107, 99, ['#9a221c', '#1f5e36']],
    [99, 16, ['#16140f', '#ddd0b0']],
  ];
  for (let i = 0; i < 20; i++) {
    const start = -Math.PI / 2 - sector / 2 + i * sector;
    for (const [outer, inner, colours] of bands) {
      ctx.fillStyle = colours[i % 2];
      ctx.beginPath();
      ctx.arc(centre, centre, ring(outer), start, start + sector);
      ctx.arc(centre, centre, ring(inner), start + sector, start, true);
      ctx.fill();
    }
  }
  disc(ctx, centre, ring(16), '#1f5e36');
  disc(ctx, centre, ring(6.4), '#9a221c');

  // wires
  ctx.strokeStyle = 'rgba(200,200,200,0.55)';
  ctx.lineWidth = 1.2;
  for (const mm of [170, 162, 107, 99, 16]) {
    ctx.beginPath();
    ctx.arc(centre, centre, ring(mm), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(215,210,195,0.85)';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((number, i) => {
    const angle = -Math.PI / 2 + i * sector;
    ctx.fillText(number, centre + Math.cos(angle) * ring(197), centre + Math.sin(angle) * ring(197));
  });

  // half the holes cluster round the 20, the rest anywhere
  for (let i = 0; i < 900; i++) {
    const angle = -Math.PI / 2 + (random() - 0.5) * (random() < 0.5 ? 0.5 : Math.PI * 2);
    const reach = ring(20 + random() * 150);
    ctx.fillStyle = `rgba(10,8,6,${0.25 + random() * 0.4})`;
    ctx.fillRect(centre + Math.cos(angle) * reach, centre + Math.sin(angle) * reach, 1.5, 1.5);
  }
}

function disc(ctx, centre, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(centre, centre, radius, 0, Math.PI * 2);
  ctx.fill();
}
