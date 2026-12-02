// A snowboard hung nose-up on the east wall, between the window and the cue rack: sidecut and kicked tips,
// a beaten-up top sheet, two Clew bindings (the chassis clicked into the base unit's heel and toe stirrups,
// CLEW down the highback, the red pull loop over its top), and a giant cowboy hat jammed down over the nose,
// its back brim crushed flat against the wall.

import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Matrix4, MeshStandardMaterial,
  Quaternion, TorusGeometry, Vector3,
} from 'three';
import { box, lathe, placer, rod, tint, wallPlacement } from './kit.js';
import { seededRandom } from './random.js';

const BOARD = {
  along: 4.3,       // world z on the east wall
  centreY: 1.58,
  length: 1.58,
  waist: 0.25,
  tipWidth: 0.295,
  contact: 1.2,     // the sidecut runs between the contact points; the kicked tips lie beyond
  kick: 0.055,
  thickness: 0.012,
  standoff: 0.05,   // the base's distance off the wall
};
// Heel edge toward the cue rack, so the highbacks face back into the room and CLEW reads the right way up.
const STANCE = [{ y: 0.27, angle: Math.PI - 0.26 }, { y: -0.27, angle: Math.PI + 0.1 }];
const HAT = { scale: 2.1, drop: 0.11, out: 0.2, tilt: [-0.22, 0, 0.18] };
const WALL_GAP = 0.015;

const TOP_Z = BOARD.standoff + BOARD.thickness;

export function addSnowboard(kit) {
  const frame = wallPlacement('east', BOARD.along).multiply(new Matrix4().makeTranslation(0, BOARD.centreY, 0));
  const board = placer(kit.on('east'), frame);
  const topSheet = new MeshStandardMaterial({ map: kit.texture(256, 1024, paintTopSheet), roughness: 0.42, metalness: 0.05 });
  const plastic = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: DoubleSide });
  const felt = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: DoubleSide });
  const highback = new MeshStandardMaterial({ map: kit.texture(256, 512, paintHighback), roughness: 0.45 });

  const { top, shell } = boardGeometry();
  board.put(topSheet, top);
  board.put(kit.materials.painted, shell);
  for (const { y, angle } of STANCE) {
    const matrix = new Matrix4().makeRotationZ(angle).setPosition(0, y, TOP_Z);
    addBinding(kit, frame.clone().multiply(matrix), { plastic, highback });
  }
  addMount(kit, board);
  board.put(felt, giantCowboyHat());
}

// The half-width and lift of the board at `y` along it.
function outline(y) {
  const reach = Math.abs(y);
  const contact = BOARD.contact / 2;
  if (reach <= contact) {
    return { half: BOARD.waist / 2 + (BOARD.tipWidth / 2 - BOARD.waist / 2) * (reach / contact) ** 2, lift: 0 };
  }
  const t = Math.min(1, (reach - contact) / (BOARD.length / 2 - contact));
  return { half: (BOARD.tipWidth / 2) * Math.sqrt(Math.max(0, 1 - t * t)), lift: BOARD.kick * t * t };
}

// Stations bunch up toward each tip so the rounded nose and tail stay round.
function stations() {
  const half = BOARD.length / 2;
  const contact = BOARD.contact / 2;
  const tip = Array.from({ length: 14 }, (_, i) => contact + (half - contact) * Math.sin(((i + 1) / 14) * (Math.PI / 2)));
  const core = Array.from({ length: 41 }, (_, i) => -contact + (i / 40) * BOARD.contact);
  return [...tip.map((y) => -y).reverse(), ...core, ...tip];
}

function boardGeometry() {
  const ys = stations();
  const columns = 10;
  const positions = [];
  const uvs = [];
  const rows = ys.map((y) => {
    const { half, lift } = outline(y);
    return Array.from({ length: columns + 1 }, (_, j) => new Vector3(half * ((2 * j) / columns - 1), y, BOARD.standoff + lift));
  });
  for (const row of rows) {
    for (const p of row) {
      positions.push(p.x, p.y, p.z + BOARD.thickness);
      uvs.push(p.x / BOARD.tipWidth + 0.5, (p.y + BOARD.length / 2) / BOARD.length);
    }
  }
  const index = [];
  const at = (i, j) => i * (columns + 1) + j;
  for (let i = 0; i < ys.length - 1; i++) {
    for (let j = 0; j < columns; j++) index.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  }
  const top = new BufferGeometry();
  top.setAttribute('position', new Float32BufferAttribute(positions, 3));
  top.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  top.setIndex(index);
  top.computeVertexNormals();

  const shellPositions = [];
  const shellColours = [];
  const triangle = (colour, ...corners) => {
    for (const c of corners) shellPositions.push(c.x, c.y, c.z);
    const { r, g, b } = new Color(colour);
    for (let k = 0; k < 3; k++) shellColours.push(r, g, b);
  };
  const raised = (p) => p.clone().setZ(p.z + BOARD.thickness);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < columns; j++) {
      triangle(0x7d1a16, rows[i][j], rows[i + 1][j], rows[i][j + 1]);
      triangle(0x7d1a16, rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]);
    }
    for (const [j, flip] of [[0, false], [columns, true]]) {
      const [b0, b1, t0, t1] = [rows[i][j], rows[i + 1][j], raised(rows[i][j]), raised(rows[i + 1][j])];
      if (flip) {
        triangle(0x55585b, b0, b1, t0);
        triangle(0x55585b, t0, b1, t1);
      } else {
        triangle(0x55585b, b0, t0, b1);
        triangle(0x55585b, t0, t1, b1);
      }
    }
  }
  const shell = new BufferGeometry();
  shell.setAttribute('position', new Float32BufferAttribute(shellPositions, 3));
  shell.setAttribute('color', new Float32BufferAttribute(shellColours, 3));
  shell.setAttribute('uv', new Float32BufferAttribute(new Float32Array((shellPositions.length / 3) * 2), 2));
  shell.computeVertexNormals();
  return { top, shell };
}

const HIGHBACK = { height: 0.3, halfWidth: 0.078, cup: 0.06, lean: 0.18, pivot: new Vector3(-0.058, 0, 0.07) };
const RED = 0xc4161c;
const BLACK = 0x161616;

// In the binding's frame x runs heel (-) to toe (+) across the board, y along it, z up off the top sheet.
// The base unit stays bolted to the board; the chassis clicks down into its heel and toe stirrups.
function addBinding(kit, matrix, { plastic, highback }) {
  const { painted, steel } = kit.materials;
  const binding = placer(kit.on('east'), matrix);
  const put = (material, geometry, colour) => binding.put(material, colour === undefined ? geometry : tint(geometry, colour));
  const halfShell = (radius, height, from, x, z) => new CylinderGeometry(radius, radius, height, 20, 1, true, from, Math.PI)
    .rotateX(Math.PI / 2).translate(x, 0, z);

  put(painted, new CylinderGeometry(0.085, 0.085, 0.01, 24).rotateX(Math.PI / 2).translate(0, 0, 0.005), 0x202020);
  put(painted, box(0.27, 0.15, 0.01, 0, 0, 0.005), 0x1d1d1d);
  for (const [x, y] of [[0.04, 0.04], [-0.04, 0.04], [0.04, -0.04], [-0.04, -0.04]]) {
    put(steel, new CylinderGeometry(0.008, 0.008, 0.004, 8).rotateX(Math.PI / 2).translate(x, y, 0.012));
  }
  for (const side of [-1, 1]) put(plastic, box(0.17, 0.012, 0.03, -0.03, side * 0.08, 0.025), BLACK);
  put(plastic, halfShell(0.082, 0.04, Math.PI, -0.1, 0.03), BLACK);  // the heel stirrup
  put(plastic, halfShell(0.083, 0.009, Math.PI, -0.1, 0.017), RED);
  put(plastic, halfShell(0.062, 0.03, 0, 0.09, 0.025), BLACK);       // the toe stirrup
  put(steel, box(0.02, 0.05, 0.012, 0.152, 0, 0.034));                // its latch

  put(plastic, box(0.25, 0.135, 0.014, 0, 0, 0.05), BLACK);
  put(painted, box(0.2, 0.115, 0.005, 0.015, 0, 0.0595), 0x2e2b28);    // the footbed
  put(plastic, halfShell(0.07, 0.075, Math.PI, -0.058, 0.095), BLACK); // the heel cup
  for (const side of [-1, 1]) {
    put(plastic, box(0.12, 0.007, 0.06, 0.005, side * 0.07, 0.087), BLACK);
    put(painted, new CylinderGeometry(0.011, 0.011, 0.006, 12).translate(-0.06, side * 0.074, 0.105), 0x3a3a3a);
    put(painted, new CylinderGeometry(0.005, 0.005, 0.004, 8).translate(-0.06, side * 0.078, 0.105), 0xd0601a);
  }

  const { outer, inner, handle } = highbackGeometry();
  const fold = new Matrix4().makeRotationY(HIGHBACK.lean).setPosition(HIGHBACK.pivot);
  put(highback, outer.applyMatrix4(fold));
  put(plastic, inner.applyMatrix4(fold), BLACK);
  for (const { geometry, colour } of handle) put(plastic, geometry.applyMatrix4(fold), colour);

  for (const [x, radius, width] of [[-0.005, 0.07, 0.055], [0.095, 0.062, 0.032]]) {
    const strap = new TorusGeometry(radius, 0.006, 6, 20, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(width / 0.012, 1, 1);
    put(painted, strap.translate(x, 0, 0.06), BLACK);
    for (let i = 1; i < 8; i++) { // the ladder ridges
      const angle = (i / 8) * Math.PI;
      const reach = radius + 0.006;
      put(painted, box(width * 0.9, 0.006, 0.004, x, Math.cos(angle) * reach, 0.06 + Math.sin(angle) * reach), 0x2a2a2a);
    }
    put(steel, box(0.026, 0.012, 0.03, x, radius + 0.004, 0.075)); // the ratchet
  }
}

// The highback standing up from its pivot: a shell curved round the calf, rounded at the top, with the
// red pull loop arching over it and its legs running down into sleeves either side of the back.
function highbackGeometry() {
  const { height, halfWidth, cup } = HIGHBACK;
  const rows = 24;
  const columns = 12;
  const point = (u, s) => {
    let half = halfWidth * (1 + 0.08 * Math.sin(s * Math.PI * 1.2));
    if (s > 0.8) half *= Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2));
    return new Vector3(-cup * (1 - u * u), u * half, s * height);
  };
  const surface = (offset, outward) => {
    const positions = [];
    const uvs = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        const u = (2 * j) / columns - 1;
        const p = point(u, i / rows);
        positions.push(p.x + offset, p.y, p.z);
        uvs.push((1 - u) / 2, i / rows);
      }
    }
    const index = [];
    const at = (i, j) => i * (columns + 1) + j;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const [a, b, c, d] = [at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)];
        index.push(...(outward ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };

  const loop = { radius: 0.056, top: height + 0.012, foot: height * 0.45 };
  const legX = point(loop.radius / halfWidth, 0.6).x - 0.012;
  const arch = new TorusGeometry(loop.radius, 0.0055, 8, 20, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2)
    .translate(legX, 0, loop.top - loop.radius);
  const handle = [{ geometry: arch, colour: RED }];
  for (const side of [-1, 1]) {
    const y = side * loop.radius;
    handle.push({ geometry: rod(new Vector3(legX, y, loop.foot), new Vector3(legX, y, loop.top - loop.radius), 0.0055, 8), colour: RED });
    handle.push({ geometry: box(0.018, 0.02, 0.085, legX + 0.002, y, loop.foot + 0.03), colour: BLACK });
  }
  return { outer: surface(0, true), inner: surface(0.006, false), handle };
}

// The back of the highback: matte black, CLEW in white reading down it, the forward-lean adjuster below.
function paintHighback(ctx) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#161616';
  ctx.fillRect(0, 0, width, height);
  const sheen = ctx.createLinearGradient(0, 0, width, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height * 0.42);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#f4f2ee';
  ctx.font = 'bold 66px "Century Gothic", Futura, "Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letters = [...'CLEW'];
  letters.forEach((letter, i) => ctx.fillText(letter, (i - (letters.length - 1) / 2) * 62, 0));
  ctx.restore();

  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(width / 2 - 10, height * 0.78, 20, 34);
}

// An iron shelf the tail stands on, and a clip over each edge between the bindings.
function addMount(kit, board) {
  const { iron, steel } = kit.materials;
  const foot = -BOARD.length / 2 - 0.012;
  board.put(iron, box(0.2, 0.014, 0.16, 0, foot, 0.08));
  board.put(iron, box(0.2, 0.06, 0.006, 0, foot + 0.023, 0.158));
  for (const x of [-0.08, 0.08]) {
    board.put(iron, rod(new Vector3(x, foot - 0.17, 0.003), new Vector3(x, foot - 0.005, 0.15), 0.007, 6));
    board.put(steel, new CylinderGeometry(0.009, 0.009, 0.006, 8).rotateX(Math.PI / 2).translate(x, foot - 0.16, 0.003));
  }
  for (const side of [-1, 1]) {
    const x = side * (outline(0).half + 0.008);
    board.put(iron, box(0.016, 0.05, TOP_Z + 0.006, x, 0, (TOP_Z + 0.006) / 2));
    board.put(iron, box(0.03, 0.05, 0.005, x - side * 0.012, 0, TOP_Z + 0.004));
  }
}

// The players' cattleman, twice the size: creased crown, pinched front, brim rolled up at the sides.
function giantCowboyHat() {
  const felt = new Color('#a87b4a');
  const band = new Color('#3b2414');
  const crownTop = 0.118;
  const geometry = lathe([
    [0.215, 0.045], [0.2, 0.03], [0.15, 0.012], [0.1, 0.008], [0.092, 0.012],
    [0.091, 0.05], [0.085, 0.1], [0.07, crownTop], [0.03, crownTop + 0.004], [0.001, crownTop - 0.012],
  ], 36);
  const placed = new Matrix4().compose(
    new Vector3(0, BOARD.length / 2 - HAT.drop, HAT.out),
    new Quaternion().setFromEuler(new Euler(...HAT.tilt)),
    new Vector3(HAT.scale, HAT.scale, HAT.scale),
  );
  const position = geometry.attributes.position;
  const colours = [];
  const p = new Vector3();
  const colour = new Color();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const r = Math.hypot(p.x, p.z);
    const brim = r > 0.095;
    colour.copy(felt);
    if (r < 0.098 && p.y > 0.012 && p.y < 0.034) colour.copy(band);
    if (r > 0.19) colour.multiplyScalar(0.85);
    colours.push(colour.r, colour.g, colour.b);

    if (brim) p.y += 0.05 * (p.x / 0.215) ** 2 - 0.01;
    if (p.y > 0.08) p.y -= 0.026 * Math.exp(-((p.x / 0.035) ** 2));
    if (p.y > 0.06 && p.z > 0) p.x *= 1 - 0.18 * Math.min(1, p.z / 0.09);
    p.x *= 0.9;
    p.z *= 1.12;
    p.applyMatrix4(placed);
    if (p.z < WALL_GAP) {
      if (brim) p.y += (WALL_GAP - p.z) * 0.8;
      p.z = WALL_GAP;
    }
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Night-black, a low orange sun throwing rays, a banana slung across the middle, worn edges and stickers.
function paintTopSheet(ctx) {
  const random = seededRandom(23);
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#151312';
  ctx.fillRect(0, 0, width, height);

  const sun = { x: width / 2, y: height * 0.44 };
  for (let i = 0; i < 24; i++) {
    const start = (i / 24) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? 'rgba(201, 80, 30, 0.55)' : 'rgba(226, 150, 52, 0.3)';
    ctx.beginPath();
    ctx.moveTo(sun.x, sun.y);
    ctx.arc(sun.x, sun.y, height, start, start + Math.PI / 24);
    ctx.fill();
  }
  ctx.fillStyle = '#e07a2c';
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#151312';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, sun.y + 18 + i * 17, width, 4 + i * 2); // the sun setting behind bars

  ctx.save();
  ctx.translate(width / 2, height * 0.6);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#e8c33a';
  ctx.beginPath();
  ctx.moveTo(-110, -10);
  ctx.quadraticCurveTo(0, 70, 110, -14);
  ctx.quadraticCurveTo(0, 28, -110, -10);
  ctx.fill();
  ctx.fillStyle = '#4a3214';
  ctx.fillRect(-122, -14, 14, 8);
  ctx.fillRect(104, -18, 10, 7);
  ctx.restore();

  for (const y of [40, 64, height - 70, height - 46]) {
    ctx.fillStyle = '#b3301f';
    ctx.fillRect(0, y, width, 12);
  }

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = ['#2f7fbf', '#e8e2d0', '#3f9a4c', '#d9b02c', '#c8302a'][i];
    ctx.save();
    ctx.translate(40 + random() * (width - 80), 140 + random() * (height - 280));
    ctx.rotate((random() - 0.5) * 0.8);
    ctx.fillRect(-14 - random() * 10, -9 - random() * 6, 32 + random() * 16, 20 + random() * 10);
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(220, 214, 200, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    const x = random() * width;
    const y = random() * height;
    const length = 6 + random() * 40;
    const angle = (random() - 0.5) * 0.9 + (random() < 0.5 ? 0 : Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
  const wear = ctx.createLinearGradient(0, 0, width, 0);
  wear.addColorStop(0, 'rgba(190, 185, 175, 0.35)');
  wear.addColorStop(0.07, 'rgba(190, 185, 175, 0)');
  wear.addColorStop(0.93, 'rgba(190, 185, 175, 0)');
  wear.addColorStop(1, 'rgba(190, 185, 175, 0.35)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, width, height);
}
