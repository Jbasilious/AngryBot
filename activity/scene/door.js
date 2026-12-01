// The way in: a red barn door slid open along its track in the south wall, and the back corridor beyond,
// lit by one bare bulb, where the horses come from and go. The corridor has a roof, so a horse walking out
// passes from sight even seen from above; seen from the south it hides with the wall.

import { Color, CylinderGeometry, MeshStandardMaterial, PlaneGeometry, PointLight, SphereGeometry, Vector3 } from 'three';
import { box, lathe, rod, tint, wallPlacement } from './kit.js';
import { DOOR, ROOM } from './layout.js';
import { LAMP_COLOUR } from './materials.js';

const S = ROOM.south;
const LEFT = DOOR.x - DOOR.width / 2;
const RIGHT = DOOR.x + DOOR.width / 2;
const REVEAL = 0.22; // the wall's thickness, seen in the doorway
const CASING = 0.14;
const PANEL = { width: DOOR.width + 0.28, height: DOOR.height + 0.1, off: 0.09, planks: 15 };
const PLANK_SHADES = [1, 0.86, 0.95, 0.8, 1.04, 0.9];
const PANEL_LEFT = RIGHT - 0.14; // slid open, toward the east corner
const TRACK_Y = PANEL.height + 0.1;
const CORRIDOR = { west: LEFT - 1.6, east: ROOM.east, far: S + REVEAL + 2.0, height: 3.4 };
const BULB = new Vector3(DOOR.x, 2.75, S + REVEAL + 0.9);
const EXIT_SIGN = { x: LEFT - 0.55, y: 2.75, width: 0.4, height: 0.2 };
const COLOURS = { casing: 0x2f2016, door: 0x7a2c20, brace: 0x8c3a2a, floor: 0x26231f, dado: 0x26362c, upper: 0x544b3d, roof: 0x1b1917 };

export function addDoor(kit, group) {
  const wall = kit.on('south');
  addFrame(wall);
  addTrack(wall);
  addPanel(wall);
  addExitSign(wall);
  addCorridor(wall, group);
}

function addFrame(kit) {
  const { wood } = kit.materials;
  const tall = DOOR.height + CASING;
  for (const x of [LEFT - CASING / 2, RIGHT + CASING / 2]) kit.add(wood, tint(box(CASING, tall, 0.035, x, tall / 2, S - 0.0175), COLOURS.casing));
  kit.add(wood, tint(box(DOOR.width + CASING * 2, CASING, 0.035, DOOR.x, DOOR.height + CASING / 2, S - 0.0175), COLOURS.casing));
  for (const x of [LEFT + 0.015, RIGHT - 0.015]) kit.add(wood, tint(box(0.03, DOOR.height, REVEAL, x, DOOR.height / 2, S + REVEAL / 2), COLOURS.casing));
  kit.add(wood, tint(box(DOOR.width, 0.03, REVEAL, DOOR.x, DOOR.height - 0.015, S + REVEAL / 2), COLOURS.casing));
  kit.add(wood, tint(box(DOOR.width, 0.03, REVEAL + 0.12, DOOR.x, 0.015, S + REVEAL / 2 - 0.06), 0x5a4232)); // the threshold, worn pale
}

// A flat iron rail on brackets, and the panel's two rollers riding it.
function addTrack(kit) {
  const { iron } = kit.materials;
  const from = LEFT - 0.2;
  const to = Math.min(PANEL_LEFT + PANEL.width + 0.1, ROOM.east - 0.05);
  kit.add(iron, box(to - from, 0.07, 0.02, (from + to) / 2, TRACK_Y, S - 0.045));
  for (let x = from + 0.1; x < to; x += 0.9) kit.add(iron, box(0.05, 0.1, 0.035, x, TRACK_Y, S - 0.0175));
  for (const x of [PANEL_LEFT + 0.35, PANEL_LEFT + PANEL.width - 0.35]) {
    const wheel = new CylinderGeometry(0.055, 0.055, 0.025, 16).rotateX(Math.PI / 2).translate(x, TRACK_Y + 0.09, S - 0.07);
    kit.add(iron, wheel);
    kit.add(iron, box(0.05, 0.2, 0.012, x, TRACK_Y, S - PANEL.off + 0.03));
  }
}

// Upright boards behind a frame with a Z brace, and an iron pull.
function addPanel(kit) {
  const { wood, iron } = kit.materials;
  const { width, height, off, planks } = PANEL;
  const middleX = PANEL_LEFT + width / 2;
  const bottom = 0.02;
  const z = S - off;
  const plank = width / planks;
  for (let i = 0; i < planks; i++) {
    const colour = new Color(COLOURS.door).multiplyScalar(PLANK_SHADES[i % PLANK_SHADES.length]);
    kit.add(wood, tint(box(plank - 0.008, height, 0.035, PANEL_LEFT + (i + 0.5) * plank, bottom + height / 2, z), colour));
  }
  const rail = 0.18;
  const front = z - 0.03;
  for (const y of [bottom + rail / 2, bottom + height / 2, bottom + height - rail / 2]) {
    kit.add(wood, tint(box(width, rail, 0.03, middleX, y, front), COLOURS.brace));
  }
  for (const x of [PANEL_LEFT + rail / 2, PANEL_LEFT + width - rail / 2]) {
    kit.add(wood, tint(box(rail, height, 0.03, x, bottom + height / 2, front), COLOURS.brace));
  }
  for (const [from, to] of [[bottom + rail, bottom + height / 2 - rail / 2], [bottom + height / 2 + rail / 2, bottom + height - rail]]) {
    const run = width - rail * 2;
    const rise = to - from;
    const brace = box(Math.hypot(run, rise), rail * 0.8, 0.03, 0, 0, 0).rotateZ(Math.atan2(rise, -run));
    kit.add(wood, tint(brace.translate(middleX, (from + to) / 2, front), COLOURS.brace));
  }
  const pullX = PANEL_LEFT + 0.3;
  kit.add(iron, rod(new Vector3(pullX, 1.0, front - 0.07), new Vector3(pullX, 1.4, front - 0.07), 0.012, 8));
  for (const y of [1.0, 1.4]) kit.add(iron, rod(new Vector3(pullX, y, front - 0.015), new Vector3(pullX, y, front - 0.07), 0.01, 6));
}

// A lit green sign with a running figure and an arrow toward the door; no words.
function addExitSign(kit) {
  const { width, height } = EXIT_SIGN;
  const map = kit.texture(256, 128, paintExitSign);
  const face = new MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4 });
  const matrix = wallPlacement('south', EXIT_SIGN.x);
  kit.add(kit.materials.painted, tint(box(width + 0.04, height + 0.04, 0.06, 0, EXIT_SIGN.y, 0.03).applyMatrix4(matrix), 0xd8d8d0));
  kit.add(face, new PlaneGeometry(width, height).translate(0, EXIT_SIGN.y, 0.061).applyMatrix4(matrix));
}

// Slabs for the far wall, the two ends and the roof, a concrete floor, a bulb on a cord, a pipe and a fuse
// box on the far wall, and a mop bucket.
function addCorridor(kit, group) {
  const { painted, iron, bulb, steel } = kit.materials;
  const { west, east, far, height } = CORRIDOR;
  const length = east - west;
  const middleX = (west + east) / 2;
  const depth = far - S;
  kit.add(painted, tint(box(length, 0.02, depth, middleX, -0.01, S + depth / 2), COLOURS.floor));
  kit.add(painted, tint(box(length, 1.2, 0.1, middleX, 0.6, far + 0.05), COLOURS.dado));
  kit.add(painted, tint(box(length, height - 1.2, 0.1, middleX, 1.2 + (height - 1.2) / 2, far + 0.05), COLOURS.upper));
  for (const x of [west - 0.05, east + 0.05]) kit.add(painted, tint(box(0.1, height, depth, x, height / 2, S + depth / 2), COLOURS.upper));
  kit.add(painted, tint(box(length + 0.2, 0.1, depth + 0.1, middleX, height + 0.05, S + depth / 2 + 0.05), COLOURS.roof));

  kit.add(iron, rod(new Vector3(BULB.x, BULB.y + 0.08, BULB.z), new Vector3(BULB.x, height, BULB.z), 0.004, 5));
  kit.add(iron, new CylinderGeometry(0.02, 0.02, 0.06, 10).translate(BULB.x, BULB.y + 0.07, BULB.z));
  kit.add(bulb, new SphereGeometry(0.035, 12, 8).translate(BULB.x, BULB.y, BULB.z));
  const light = new PointLight(LAMP_COLOUR, 2.5, 9, 2);
  light.position.set(BULB.x, BULB.y - 0.1, BULB.z);
  group.add(light);

  kit.add(iron, rod(new Vector3(west, 2.95, far - 0.08), new Vector3(east, 2.95, far - 0.08), 0.035, 8));
  kit.add(painted, tint(box(0.36, 0.48, 0.12, RIGHT - 0.3, 1.75, far - 0.06), 0x44463f));
  kit.add(iron, rod(new Vector3(RIGHT - 0.3, 1.99, far - 0.06), new Vector3(RIGHT - 0.3, 2.95, far - 0.06), 0.012, 6));

  const bucketX = LEFT + 0.4;
  const bucketZ = far - 0.3;
  const bucket = lathe([[0, 0.01], [0.15, 0.01], [0.17, 0], [0.19, 0.3], [0.2, 0.31], [0.18, 0.3], [0.15, 0.03], [0, 0.03]], 18);
  kit.add(painted, tint(bucket.translate(bucketX, 0, bucketZ), 0xb08a1c));
  kit.add(steel, rod(new Vector3(bucketX + 0.05, 0.2, bucketZ), new Vector3(bucketX + 0.25, 1.45, far - 0.02), 0.014, 6));
}

function paintExitSign(ctx) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#0f7a3c';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#e9f7ea';
  ctx.strokeStyle = '#e9f7ea';
  ctx.lineCap = 'round';
  ctx.lineWidth = 11;
  // the arrow, pointing left: toward the door, seen from the room
  ctx.beginPath();
  ctx.moveTo(110, 64);
  ctx.lineTo(28, 64);
  ctx.moveTo(56, 36);
  ctx.lineTo(28, 64);
  ctx.lineTo(56, 92);
  ctx.stroke();
  // the running figure
  ctx.beginPath();
  ctx.arc(176, 26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(168, 44);
  ctx.lineTo(156, 78);
  ctx.moveTo(140, 58);
  ctx.lineTo(166, 48);
  ctx.lineTo(194, 62);
  ctx.moveTo(156, 78);
  ctx.lineTo(182, 92);
  ctx.lineTo(178, 116);
  ctx.moveTo(156, 78);
  ctx.lineTo(140, 100);
  ctx.lineTo(122, 102);
  ctx.stroke();
}
