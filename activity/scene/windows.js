// Six-pane windows onto a snowy night: a moonlit village with lit cabins and snow-laden pines, snow
// falling past the glass, frost in the corners and drifts on the glazing bars, flannel curtains tied back
// either side, and a candle in a red votive on each sill. One of them breaks.

import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, lathe, projectUVs, rod, tint, wallPlacement } from './kit.js';
import { softSpot } from './paint.js';
import { seededRandom } from './random.js';

const WINDOWS = [
  { wall: 'east', along: -2.2, candle: -0.32 },
  { wall: 'east', along: 3.0, candle: 0.3 },
  { wall: 'south', along: -6.05, candle: 0.28 },
  { wall: 'south', along: -4.25, candle: -0.3 },
  { wall: 'south', along: 0.1, candle: 0.33, breaks: true },
];
const SIZE = { width: 1.1, height: 1.5, sill: 1.1 };
const FRAME = 0.09;
const BREAKS = WINDOWS.find(({ breaks }) => breaks);
const BAR = 0.035; // the glazing bars between the panes
const ROWS = 3;
const WOOD = 0x3a291d;
const PIXELS_PER_METRE = 380;
const CURTAIN = { width: 0.4, drop: 0.32, out: 0.06, tie: 0.42, check: 0.22 };
const SNOW = [ // the far flakes, then the near ones: tiles across and up a window, and how fast they fall
  { flakes: 320, size: [1, 2.2], repeat: [1.6, 2.2], fall: 0.11, z: 0.014 },
  { flakes: 90, size: [1.6, 3], repeat: [0.9, 1.2], fall: 0.3, z: 0.016 },
];

// Where the one that breaks is in its wall, in the room.
export const WINDOW = { x: BREAKS.along, bottom: SIZE.sill, top: SIZE.sill + SIZE.height, width: SIZE.width };

// Returns { update, pane }: update(seconds) lets the snow fall and the candles flicker, and the pane is the glass of the
// window that breaks; see createPane.
export function addWindows(kit) {
  const pixels = (metres) => Math.round(metres * PIXELS_PER_METRE);
  const view = new MeshBasicMaterial({
    map: kit.texture(pixels(SIZE.width * WINDOWS.length), pixels(SIZE.height), paintVillage),
  });
  const snow = SNOW.map((layer, i) => {
    const map = kit.texture(256, 256, (ctx) => paintFlakes(ctx, layer, i), { repeat: true });
    map.repeat.set(...layer.repeat);
    return new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  });
  const frost = new MeshBasicMaterial({
    map: kit.texture(pixels(SIZE.width) / 2, pixels(SIZE.height) / 2, paintFrost),
    transparent: true,
    depthWrite: false,
  });
  const flannel = new MeshStandardMaterial({
    map: kit.texture(128, 128, paintCheck, { repeat: true }),
    roughness: 0.95,
    side: DoubleSide,
  });
  const flame = new MeshBasicMaterial({ color: 0xffd08a });
  const glow = new MeshBasicMaterial({
    map: kit.texture(128, 128, paintGlow),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const materials = { view, snow, frost, flannel, flame, glow };
  WINDOWS.forEach((window, slot) => addWindow(kit.on(window.wall), wallPlacement(window.wall, window.along), slot, window, materials));

  const pane = createPane(BREAKS, kit.materials.wood, frost);

  const update = (seconds) => {
    SNOW.forEach(({ fall }, i) => {
      snow[i].map.offset.set(Math.sin(seconds * 0.45 + i) * 0.04 + seconds * 0.012, seconds * fall);
    });
    const flicker = 0.82 + 0.1 * Math.sin(seconds * 9.1) + 0.08 * Math.sin(seconds * 23.7 + 1.3);
    glow.opacity = flicker;
  };
  return { update, pane };
}

function addWindow(kit, matrix, slot, { candle, breaks }, { view, snow, frost, flannel, flame, glow }) {
  const { wood, iron, painted } = kit.materials;
  const { width, height, sill } = SIZE;
  const middleY = sill + height / 2;
  const top = sill + height + FRAME;
  const put = (material, geometry) => kit.add(material, geometry.applyMatrix4(matrix));
  const frame = (geometry) => put(wood, tint(geometry, WOOD));

  const outside = new PlaneGeometry(width, height).translate(0, middleY, 0.01);
  const { uv } = outside.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (slot + uv.getX(i)) / WINDOWS.length);
  put(view, outside);
  SNOW.forEach((layer, i) => {
    const plane = new PlaneGeometry(width, height).translate(0, middleY, layer.z);
    const { uv: flakes } = plane.attributes;
    for (let v = 0; v < flakes.count; v++) flakes.setXY(v, flakes.getX(v) + slot * 0.37, flakes.getY(v) + slot * 0.61);
    put(snow[i], plane);
  });
  if (!breaks) put(frost, glass());

  for (const side of [-1, 1]) frame(box(FRAME, height + FRAME * 2, 0.05, side * (width + FRAME) / 2, middleY, 0.025));
  frame(box(width + FRAME * 2, FRAME, 0.05, 0, top - FRAME / 2, 0.025));
  frame(box(width + FRAME * 2 + 0.1, 0.04, 0.16, 0, sill - 0.02, 0.08));
  frame(box(width + FRAME * 2, 0.1, 0.03, 0, sill - 0.09, 0.015));
  if (!breaks) glazingBars().forEach(frame);

  const rodY = top + 0.12;
  const rodHalf = width / 2 + FRAME + CURTAIN.width * 0.6;
  put(iron, rod(new Vector3(-rodHalf, rodY, 0.1), new Vector3(rodHalf, rodY, 0.1), 0.011));
  for (const side of [-1, 1]) {
    put(iron, new SphereGeometry(0.026, 10, 8).translate(side * (rodHalf + 0.02), rodY, 0.1));
    put(iron, rod(new Vector3(side * (rodHalf - 0.08), rodY, 0), new Vector3(side * (rodHalf - 0.08), rodY, 0.1), 0.007, 6));
    put(flannel, curtain(side, rodY));
    const tie = curtainEdge(side, 0.22);
    put(painted, tint(box(0.1, 0.03, 0.05, tie, sill + CURTAIN.tie, CURTAIN.out + 0.03), 0x2b1a10));
  }

  const x = candle;
  put(painted, tint(lathe([[0, 0], [0.042, 0], [0.046, 0.06], [0.04, 0.095], [0.036, 0.095], [0, 0.01]], 14).translate(x, sill, 0.08), 0x8c1d17));
  put(painted, tint(lathe([[0, 0.07], [0.03, 0.07], [0.03, 0.08], [0, 0.08]], 10).translate(x, sill, 0.08), 0xefe4cc));
  put(flame, new SphereGeometry(0.012, 8, 6).scale(1, 2.2, 1).translate(x, sill + 0.1, 0.08));
  put(glow, new PlaneGeometry(0.55, 0.55).translate(x, sill + 0.11, 0.13));
}

function glass() {
  return new PlaneGeometry(SIZE.width, SIZE.height).translate(0, SIZE.sill + SIZE.height / 2, 0.018);
}

function glazingBars() {
  const { width, height, sill } = SIZE;
  const across = Array.from({ length: ROWS - 1 }, (_, row) => box(width, BAR, 0.035, 0, sill + (height * (row + 1)) / ROWS, 0.03));
  return [box(BAR, height, 0.035, 0, sill + height / 2, 0.03), ...across];
}

// The glass and the bars of a window, in its wall's own frame: { group, middle, smash(), mend() }, `middle` being the
// middle of it in the room. Smashed, there is nothing but teeth and stumps left round the edge of it.
function createPane({ wall, along }, wood, frost) {
  const group = new Group();
  wallPlacement(wall, along).decompose(group.position, group.quaternion, group.scale);
  group.userData.surface = wall;
  const middle = group.localToWorld(new Vector3(0, SIZE.sill + SIZE.height / 2, 0));
  const wooden = (bars) => new Mesh(mergeGeometries(bars.map((bar) => {
    projectUVs(bar, wood.userData.uvTile);
    return tint(bar, WOOD).toNonIndexed();
  })), wood);
  const whole = new Group().add(new Mesh(glass(), frost), wooden(glazingBars()));
  const smashed = new Group().add(
    new Mesh(teeth(), new MeshStandardMaterial({ color: '#dcebf6', roughness: 0.08, transparent: true, opacity: 0.45, side: DoubleSide })),
    wooden(stumps()),
  );
  smashed.visible = false;
  group.add(whole, smashed);
  const show = (broken) => {
    whole.visible = !broken;
    smashed.visible = broken;
  };
  return { group, middle, smash: () => show(true), mend: () => show(false) };
}

// Splinters of glass, still in the putty all the way round.
function teeth() {
  const { width, height, sill } = SIZE;
  const random = seededRandom(83);
  const corners = [];
  const along = (length, place) => {
    for (let at = 0; at < length;) {
      const wide = Math.min(0.05 + 0.13 * random(), length - at);
      const long = 0.03 + 0.27 * random() ** 2.2;
      corners.push(...place(at, 0), ...place(at + wide, 0), ...place(at + wide * (0.1 + 0.8 * random()), long));
      at += wide;
    }
  };
  for (const side of [-1, 1]) {
    along(width, (at, inward) => [at - width / 2, sill + height / 2 + side * (height / 2 - inward), 0.03]);
    along(height, (at, inward) => [side * (width / 2 - inward), sill + at, 0.03]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function stumps() {
  const { width, height, sill } = SIZE;
  const ends = [box(BAR, 0.19, 0.035, 0, sill + height - 0.095, 0.03), box(BAR, 0.07, 0.035, 0, sill + 0.035, 0.03)];
  [[0.06, 0.14], [0.17, 0.09]].forEach((lengths, row) => lengths.forEach((long, n) => {
    ends.push(box(long, BAR, 0.035, (n ? 1 : -1) * (width - long) / 2, sill + (height * (row + 1)) / ROWS, 0.03));
  }));
  return ends;
}

// One side's curtain hangs from the rod in folds and is gathered in at the tie-back toward the wall's
// end of the window, in the window's own frame.
function curtain(side, rodY) {
  const { width, drop, out, tie, check } = CURTAIN;
  const bottom = SIZE.sill - drop;
  const geometry = new PlaneGeometry(width, rodY - bottom, 28, 16).translate(0, (rodY + bottom) / 2, 0);
  const { position, uv } = geometry.attributes;
  const tieY = SIZE.sill + tie;
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) / width + 0.5; // 0 at the window, 1 at the wall's end
    const y = position.getY(i);
    const pinch = 1 - 0.55 * Math.exp(-(((y - tieY) / 0.35) ** 2)) * (y < tieY ? 0.7 : 1);
    const gathered = across * pinch;
    position.setX(i, curtainEdge(side, gathered));
    position.setZ(i, out + 0.03 * Math.sin(across * Math.PI * 7) * (1.25 - pinch * 0.5));
    uv.setXY(i, (across * width) / check, y / check);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The x of a point `across` a curtain, 0 at its inner edge and 1 at its outer, on the window's `side`.
function curtainEdge(side, across) {
  const inner = SIZE.width / 2 - 0.08;
  return side * (inner + across * CURTAIN.width);
}

// The view out, painted in metres from the top left, every window's slice of it side by side.
function paintVillage(ctx) {
  const random = seededRandom(31);
  const { height } = SIZE;
  const width = SIZE.width * WINDOWS.length;
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
  const horizon = height * 0.62;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#070d22');
  sky.addColorStop(0.6, '#14234a');
  sky.addColorStop(1, '#3a4d78');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(220,230,255,${0.3 + random() * 0.6})`;
    ctx.fillRect(random() * width, random() * horizon * 0.7, 0.004, 0.004);
  }
  softSpot(ctx, width * 0.68, height * 0.16, 0.55, 'rgba(190,210,255,0.35)', 'rgba(190,210,255,0)');
  softSpot(ctx, width * 0.68, height * 0.16, 0.07, 'rgba(250,248,235,1)', 'rgba(250,248,235,0)');

  hills(ctx, random, width, horizon - 0.12, 0.08, '#5d6d94');
  hills(ctx, random, width, horizon - 0.03, 0.05, '#7d8db2');
  for (let x = 0.05; x < width; x += 0.08 + random() * 0.14) pine(ctx, x, horizon + random() * 0.03, 0.12 + random() * 0.1, '#16263a');

  const cabins = [0.6, 2.05, 3.0, 4.6];
  const ground = ctx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, '#8a9cc4');
  ground.addColorStop(1, '#d6e0f2');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, width, height - horizon);
  for (const x of cabins) cabin(ctx, random, x, horizon + 0.12 + random() * 0.08);
  lamp(ctx, 1.4, horizon + 0.32);
  lamp(ctx, 3.75, horizon + 0.3);
  for (let x = 0; x < width; x += 0.25 + random() * 0.45) {
    pine(ctx, x, horizon + 0.38 + random() * 0.18, 0.35 + random() * 0.3, '#0d1d1a');
  }
  ctx.fillStyle = '#e4ebf7';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + 0.05; x += 0.05) ctx.lineTo(x, height - 0.12 - Math.sin(x * 2.3) * 0.04 - Math.sin(x * 7.1) * 0.015);
  ctx.lineTo(width, height);
  ctx.fill();
}

function hills(ctx, random, width, y, rise, colour) {
  const phase = random() * 10;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, y + 1);
  for (let x = 0; x <= width + 0.05; x += 0.05) ctx.lineTo(x, y - rise * (0.5 + 0.5 * Math.sin(x * 1.3 + phase)) - rise * 0.3 * Math.sin(x * 4.1));
  ctx.lineTo(width, y + 1);
  ctx.fill();
}

// A pine with snow on every tier, standing at (x, y).
function pine(ctx, x, y, tall, colour) {
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const base = y - (tall * t) / (tiers + 0.5);
    const half = (tall * 0.36 * (tiers - t)) / tiers;
    const peak = base - tall * 0.42;
    ctx.fillStyle = colour;
    triangle(ctx, x - half, base, x + half, base, x, peak);
    ctx.fillStyle = 'rgba(228,236,248,0.85)';
    triangle(ctx, x - half * 0.4, peak + (base - peak) * 0.4, x + half * 0.4, peak + (base - peak) * 0.4, x, peak);
  }
}

function triangle(ctx, ax, ay, bx, by, cx, cy) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.fill();
}

// A log cabin with a snowed-over roof, lamplit windows and a chimney breathing smoke.
function cabin(ctx, random, x, y) {
  const w = 0.32 + random() * 0.12;
  const h = 0.15;
  softSpot(ctx, x, y - h / 2, 0.35, 'rgba(255,170,80,0.28)', 'rgba(255,170,80,0)');
  ctx.fillStyle = '#2e211c';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#3b2d29';
  ctx.fillRect(x + w * 0.22, y - h - 0.13, 0.04, 0.1);
  for (let i = 0; i < 4; i++) softSpot(ctx, x + w * 0.24 + i * 0.02, y - h - 0.17 - i * 0.05, 0.035 + i * 0.01, 'rgba(160,170,190,0.25)', 'rgba(160,170,190,0)');
  ctx.fillStyle = '#e8eef8';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 0.04, y - h + 0.01);
  ctx.lineTo(x, y - h - 0.12);
  ctx.lineTo(x + w / 2 + 0.04, y - h + 0.01);
  ctx.fill();
  for (const u of [-0.25, 0.22]) {
    softSpot(ctx, x + u * w, y - h * 0.5, 0.06, 'rgba(255,190,100,0.7)', 'rgba(255,190,100,0)');
    ctx.fillStyle = '#ffc56a';
    ctx.fillRect(x + u * w - 0.025, y - h * 0.68, 0.05, 0.05);
    ctx.fillStyle = '#2e211c';
    ctx.fillRect(x + u * w - 0.002, y - h * 0.68, 0.004, 0.05);
  }
  ctx.fillStyle = '#e8eef8';
  ctx.fillRect(x - w / 2 - 0.02, y - 0.012, w + 0.04, 0.016);
}

function lamp(ctx, x, y) {
  softSpot(ctx, x, y - 0.3, 0.28, 'rgba(255,200,120,0.45)', 'rgba(255,200,120,0)');
  softSpot(ctx, x, y, 0.22, 'rgba(255,210,150,0.35)', 'rgba(255,210,150,0)');
  ctx.fillStyle = '#141414';
  ctx.fillRect(x - 0.006, y - 0.3, 0.012, 0.3);
  ctx.fillStyle = '#ffe2a8';
  ctx.fillRect(x - 0.018, y - 0.33, 0.036, 0.035);
  ctx.fillStyle = '#e8eef8';
  ctx.fillRect(x - 0.025, y - 0.345, 0.05, 0.012);
}

// Snowflakes on a clear tile that wraps both ways.
function paintFlakes(ctx, { flakes, size }, layer) {
  const random = seededRandom(53 + layer);
  const tile = ctx.canvas.width;
  for (let i = 0; i < flakes; i++) {
    const x = random() * tile;
    const y = random() * tile;
    const radius = size[0] + random() * (size[1] - size[0]);
    const alpha = 0.55 + random() * 0.45;
    for (const dx of [-tile, 0, tile]) {
      for (const dy of [-tile, 0, tile]) {
        softSpot(ctx, x + dx, y + dy, radius, `rgba(245,248,255,${alpha})`, 'rgba(245,248,255,0)');
      }
    }
  }
}

// Frost feathering in from the corners, and snow heaped against the bottom of every pane.
function paintFrost(ctx) {
  const random = seededRandom(61);
  const { width, height } = SIZE;
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
  const paneWidth = width / 2;
  const paneHeight = height / ROWS;
  for (let column = 0; column < 2; column++) {
    for (let row = 0; row < ROWS; row++) {
      const left = column * paneWidth;
      const bottom = (row + 1) * paneHeight;
      for (const [cx, cy] of [[left, bottom], [left + paneWidth, bottom], [left, bottom - paneHeight], [left + paneWidth, bottom - paneHeight]]) {
        softSpot(ctx, cx, cy, 0.12 + random() * 0.06, 'rgba(225,238,255,0.5)', 'rgba(225,238,255,0)');
        ctx.strokeStyle = 'rgba(235,244,255,0.35)';
        ctx.lineWidth = 0.002;
        for (let s = 0; s < 7; s++) {
          const angle = random() * Math.PI * 2;
          const length = 0.03 + random() * 0.07;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(angle) * length, cy + Math.sin(angle) * length);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(240,246,255,0.96)';
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      const heap = 0.025 + random() * 0.02;
      for (let x = 0; x <= paneWidth + 0.001; x += paneWidth / 12) {
        const edge = Math.min(x, paneWidth - x) / paneWidth;
        ctx.lineTo(left + x, bottom - heap * (0.4 + edge * 1.6) - random() * 0.006);
      }
      ctx.lineTo(left + paneWidth, bottom);
      ctx.fill();
    }
  }
}

// Red and black buffalo check flannel.
function paintCheck(ctx) {
  const size = ctx.canvas.width;
  const half = size / 2;
  ctx.fillStyle = '#7a1a16';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(20,10,10,0.55)';
  ctx.fillRect(0, 0, half, size);
  ctx.fillRect(0, 0, size, half);
  ctx.fillStyle = 'rgba(10,5,5,0.5)';
  ctx.fillRect(0, 0, half, half);
  const random = seededRandom(67);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,200,180,0.06)';
    ctx.fillRect(random() * size, random() * size, 1, 2 + random() * 3);
  }
}

function paintGlow(ctx) {
  const size = ctx.canvas.width;
  softSpot(ctx, size / 2, size / 2, size / 2, 'rgba(255,170,80,0.85)', 'rgba(255,140,50,0)');
}
