// The two machines against the walls: an arched jukebox glowing on the south wall, which lights its corner,
// and a cigarette machine by the bar with its rows of packs lit from behind.

import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, MeshStandardMaterial, PlaneGeometry, PointLight, Shape, ShapeGeometry, TubeGeometry, Vector3 } from 'three';
import { box, floorShadow, placer, tint, wallPlacement } from './kit.js';
import { oval } from './paint.js';
import { seededRandom } from './random.js';

const JUKEBOX = { wall: 'south', along: -1.6, width: 0.95, shoulder: 1.15, depth: 0.62 };
const FACE_INSET = 0.05;
const CIGARETTES = { wall: 'west', along: 5.2, width: 0.72, height: 1.8, depth: 0.46 };
const DISPLAY = { width: 0.6, height: 0.78, bottom: 0.88 };
const PIXELS_PER_METRE = 560;

export function addMachines(kit, group) {
  addJukebox(kit, group);
  addCigaretteMachine(kit);
}

function addJukebox(kit, group) {
  const { wood, steel, painted, shadow } = kit.materials;
  const { width, shoulder, depth } = JUKEBOX;
  const matrix = wallPlacement(JUKEBOX.wall, JUKEBOX.along);
  const jukebox = placer(kit, matrix);
  const body = new ExtrudeGeometry(arch(width / 2, shoulder), { depth, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 20 });
  jukebox.put(wood, tint(body.translate(0, 0.12, 0.03), 0x5a3220));
  jukebox.put(painted, tint(box(width + 0.06, 0.12, depth + 0.06, 0, 0.06, depth / 2 + 0.03), 0x1a1310));

  const faceWidth = width / 2 - FACE_INSET;
  const faceHeight = shoulder + faceWidth;
  const pixels = (metres) => Math.round(metres * PIXELS_PER_METRE);
  const paint = (glow) => (ctx) => paintJukebox(ctx, faceWidth, faceHeight, glow);
  const face = new MeshStandardMaterial({
    map: kit.texture(pixels(faceWidth * 2), pixels(faceHeight), paint(false)),
    emissiveMap: kit.texture(pixels(faceWidth * 2), pixels(faceHeight), paint(true)),
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.55,
  });
  const front = new ShapeGeometry(arch(faceWidth, shoulder), 24);
  const { position, uv } = front.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) + faceWidth) / (faceWidth * 2), position.getY(i) / faceHeight);
  jukebox.put(face, front.translate(0, 0.12, depth + 0.055));

  jukebox.put(steel, new TubeGeometry(trim(faceWidth + 0.01, shoulder, 0.12, depth + 0.06), 64, 0.014, 6, false));
  jukebox.put(shadow, floorShadow(width + 0.5, depth + 0.5, 0, depth / 2));

  const light = new PointLight(0xff9a5c, 3, 5.5, 2);
  light.position.set(0, 1.3, depth + 0.9).applyMatrix4(matrix);
  group.add(light);
}

// Straight sides up to `shoulder`, then a round top.
function arch(halfWidth, shoulder) {
  return new Shape()
    .moveTo(-halfWidth, 0)
    .lineTo(halfWidth, 0)
    .lineTo(halfWidth, shoulder)
    .absarc(0, shoulder, halfWidth, 0, Math.PI, false)
    .lineTo(-halfWidth, 0);
}

// The chrome strip up one side, over the top and down the other.
function trim(halfWidth, shoulder, y, z) {
  const points = [[halfWidth, 0], [halfWidth, shoulder / 2]];
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12) * Math.PI;
    points.push([Math.cos(angle) * halfWidth, shoulder + Math.sin(angle) * halfWidth]);
  }
  points.push([-halfWidth, shoulder / 2], [-halfWidth, 0]);
  return new CatmullRomCurve3(points.map(([px, py]) => new Vector3(px, py + y, z)), false, 'centripetal');
}

function addCigaretteMachine(kit) {
  const { painted, steel, shadow } = kit.materials;
  const { width, height, depth } = CIGARETTES;
  const machine = placer(kit, wallPlacement(CIGARETTES.wall, CIGARETTES.along));
  machine.put(painted, tint(box(width, height, depth, 0, height / 2, depth / 2 + 0.02), 0x5c1a16));
  machine.put(steel, box(width + 0.02, 0.05, depth + 0.02, 0, height - 0.025, depth / 2 + 0.02));
  machine.put(painted, tint(box(width - 0.12, 0.16, 0.04, 0, 0.3, depth + 0.02), 0x0e0b0a)); // the tray
  for (let i = 0; i < 8; i++) {
    const x = -DISPLAY.width / 2 + (i + 0.5) * (DISPLAY.width / 8);
    machine.put(steel, new CylinderGeometry(0.018, 0.018, 0.05, 10).rotateX(Math.PI / 2).translate(x, 0.74, depth + 0.045));
  }
  machine.put(steel, box(0.09, 0.14, 0.02, width / 2 - 0.1, 0.55, depth + 0.03)); // the coin plate

  const pixels = (metres) => Math.round(metres * PIXELS_PER_METRE);
  const paint = (glow) => (ctx) => paintPacks(ctx, glow);
  const display = new MeshStandardMaterial({
    map: kit.texture(pixels(DISPLAY.width), pixels(DISPLAY.height), paint(false)),
    emissiveMap: kit.texture(pixels(DISPLAY.width), pixels(DISPLAY.height), paint(true)),
    emissive: 0xffffff,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });
  machine.put(display, new PlaneGeometry(DISPLAY.width, DISPLAY.height).translate(0, DISPLAY.bottom + DISPLAY.height / 2, depth + 0.021));
  machine.put(shadow, floorShadow(width + 0.4, depth + 0.4, 0, depth / 2));
}

// Painted in metres with y up from the face's foot: bubble tubes round the arch and up the sides, the
// window onto the records, the row of selector keys, and the grille.
function paintJukebox(ctx, halfWidth, height, glow) {
  const scale = ctx.canvas.width / (halfWidth * 2);
  ctx.setTransform(scale, 0, 0, -scale, halfWidth * scale, ctx.canvas.height);
  ctx.fillStyle = glow ? '#000' : '#2a1610';
  ctx.fillRect(-halfWidth, 0, halfWidth * 2, height);
  const shoulder = height - halfWidth;
  const bands = [['#ffb347', '#9a6a34', 0.06], ['#ff5a3c', '#8c3a28', 0.045], ['#7ad36b', '#4c7a40', 0.035]];
  let inset = 0;
  for (const [lit, unlit, thickness] of bands) {
    ctx.strokeStyle = glow ? lit : unlit;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(-halfWidth + inset + thickness / 2, 0.08);
    ctx.lineTo(-halfWidth + inset + thickness / 2, shoulder);
    ctx.arc(0, shoulder, halfWidth - inset - thickness / 2, Math.PI, 0, true);
    ctx.lineTo(halfWidth - inset - thickness / 2, 0.08);
    ctx.stroke();
    inset += thickness + 0.01;
  }

  // the record window, with the stack and the one playing
  const windowRadius = halfWidth - inset - 0.04;
  ctx.fillStyle = glow ? '#3a2a1c' : '#120c09';
  ctx.beginPath();
  ctx.arc(0, shoulder, windowRadius, 0, Math.PI * 2);
  ctx.fill();
  oval(ctx, 0, shoulder - 0.05, windowRadius * 0.7, windowRadius * 0.22, glow ? '#5c4a36' : '#9a9690');
  oval(ctx, 0, shoulder - 0.02, windowRadius * 0.55, windowRadius * 0.16, glow ? '#000' : '#111');
  oval(ctx, 0, shoulder - 0.02, 0.04, 0.012, glow ? '#a03020' : '#c04030');

  // selector keys
  for (let i = 0; i < 10; i++) {
    const x = -0.22 + i * 0.049;
    ctx.fillStyle = glow ? '#4a3a26' : '#e6dcc4';
    ctx.fillRect(x, shoulder - windowRadius - 0.1, 0.035, 0.05);
  }

  // the grille: gold lattice over dark cloth
  const top = shoulder - windowRadius - 0.16;
  ctx.fillStyle = glow ? '#120804' : '#1a0f0a';
  ctx.fillRect(-halfWidth + inset, 0.12, (halfWidth - inset) * 2, top - 0.12);
  ctx.strokeStyle = glow ? '#3a2410' : '#b08a3a';
  ctx.lineWidth = 0.008;
  for (let x = -halfWidth + inset; x < halfWidth - inset; x += 0.05) {
    ctx.beginPath();
    ctx.moveTo(x, 0.12);
    ctx.lineTo(x + (top - 0.12) * 0.4, top);
    ctx.moveTo(x + (top - 0.12) * 0.4, 0.12);
    ctx.lineTo(x, top);
    ctx.stroke();
  }
}

// Rows of packs behind the glass, each a block of colour with a band and a crest; no words.
function paintPacks(ctx, glow) {
  const random = seededRandom(37);
  const { width, height } = DISPLAY;
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
  ctx.fillStyle = glow ? '#2a2620' : '#18130f';
  ctx.fillRect(0, 0, width, height);
  const brands = [['#c8231e', '#f1ece0'], ['#f1ece0', '#c8231e'], ['#1f3f8a', '#e8e2d0'], ['#d9b44a', '#3a2a12'], ['#2f6b3a', '#efe8d4'], ['#202020', '#c9a84a']];
  const columns = 8;
  const rows = 4;
  const cell = width / columns;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [body, band] = brands[Math.floor(random() * brands.length)];
      const x = column * cell + 0.008;
      const y = 0.06 + row * (height - 0.08) / rows;
      const packHeight = (height - 0.08) / rows - 0.04;
      ctx.globalAlpha = glow ? 0.55 : 1;
      ctx.fillStyle = body;
      ctx.fillRect(x, y, cell - 0.016, packHeight);
      ctx.fillStyle = band;
      ctx.fillRect(x, y + packHeight * 0.55, cell - 0.016, packHeight * 0.14);
      oval(ctx, x + (cell - 0.016) / 2, y + packHeight * 0.3, 0.012, 0.012, band);
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow ? '#000' : '#6d6a66';
      ctx.fillRect(column * cell, y + packHeight + 0.008, cell, 0.012);
    }
  }
  // a lit header strip across the top
  ctx.fillStyle = glow ? '#f3e1b0' : '#d9c79a';
  ctx.fillRect(0, 0, width, 0.04);
}
