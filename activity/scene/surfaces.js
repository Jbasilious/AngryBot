// The materials of the room's shell, painted tile by tile: plank floor, stained plaster above the
// panelling, and the dark wood panelling itself.

import { MeshStandardMaterial } from 'three';
import { ROOM } from './layout.js';
import { softSpot } from './paint.js';
import { seededRandom } from './random.js';

export const FLOOR_TILE = { width: 4.8, height: 4.8 };
export const PANEL_TILE = { width: 1.6, height: 0.9 }; // the panelling runs the full 0.9 m up to the dado rail
export const PLASTER_TILE = { width: 3.2, height: ROOM.wallHeight - PANEL_TILE.height };
const PLANK_WIDTH = 0.16;

export function floorMaterial(kit) {
  return surfaceMaterial(kit, FLOOR_TILE, paintFloor, { colourSize: 2048, reliefSize: 1024, bumpScale: 3 });
}

export function plasterMaterial(kit) {
  return surfaceMaterial(kit, PLASTER_TILE, paintPlaster, { colourSize: 1024, reliefSize: 512, bumpScale: 2 });
}

export function panellingMaterial(kit) {
  return surfaceMaterial(kit, PANEL_TILE, paintPanelling, { colourSize: 1024, reliefSize: 512, bumpScale: 2 });
}

// A colour map plus a relief map whose red channel is height (for bump) and green is roughness.
// Both are painted in metres: `paint(ctx, relief)` draws one tile, as colour or as relief.
function surfaceMaterial(kit, tile, paint, { colourSize, reliefSize, bumpScale }) {
  const paintTile = (size, relief) => {
    const height = Math.round((size * tile.height) / tile.width);
    const draw = (ctx) => {
      ctx.scale(size / tile.width, size / tile.width);
      paint(ctx, relief);
    };
    return kit.texture(size, height, draw, { color: !relief, repeat: true });
  };
  const relief = paintTile(reliefSize, true);
  const map = paintTile(colourSize, false);
  return new MeshStandardMaterial({ map, roughnessMap: relief, bumpMap: relief, bumpScale, vertexColors: true });
}

function reliefColour(height, roughness, alpha = 1) {
  return `rgba(${Math.round(height * 255)},${Math.round(roughness * 255)},0,${alpha})`;
}

// Paints a mark that may cross the tile's edge on all nine copies around the tile, so the tile wraps seamlessly.
function repeatAcross(ctx, tile, paint) {
  for (const dx of [-tile.width, 0, tile.width]) {
    for (const dy of [-tile.height, 0, tile.height]) {
      ctx.save();
      ctx.translate(dx, dy);
      paint();
      ctx.restore();
    }
  }
}

function paintFloor(ctx, relief) {
  const random = seededRandom(11);
  for (let y = 0; y < FLOOR_TILE.height - 0.01; y += PLANK_WIDTH) {
    for (let x = -random() * 1.5; x < FLOOR_TILE.width;) {
      const start = x;
      const length = 0.8 + random() * 1.7;
      const seed = Math.floor(random() * 1e9);
      repeatAcross(ctx, FLOOR_TILE, () => paintPlank(ctx, start, y, length, seed, relief));
      x += length;
    }
  }
  for (let i = 0; i < 90; i++) {
    const kind = Math.floor(random() * FLOOR_MARKS.length);
    const mark = { x: random() * FLOOR_TILE.width, y: random() * FLOOR_TILE.height, size: random(), angle: random() * Math.PI * 2 };
    repeatAcross(ctx, FLOOR_TILE, () => FLOOR_MARKS[kind](ctx, mark, relief));
  }
}

function paintPlank(ctx, x, y, length, seed, relief) {
  const random = seededRandom(seed);
  const tone = random();
  ctx.fillStyle = relief ? reliefColour(0.8, 0.5 + tone * 0.25) : `hsl(${20 + tone * 12}, ${26 + tone * 16}%, ${12 + tone * 10}%)`;
  ctx.fillRect(x, y, length, PLANK_WIDTH);

  // grain
  for (let i = 0; i < 16; i++) {
    const lineY = y + random() * PLANK_WIDTH;
    const wave = random() * 0.008;
    const phase = random() * 6;
    const alpha = 0.1 + random() * 0.3;
    const dark = random() < 0.75;
    ctx.strokeStyle = relief ? reliefColour(0.7, 0.8, alpha) : dark ? `rgba(10,6,3,${alpha})` : `rgba(150,110,75,${alpha * 0.4})`;
    ctx.lineWidth = 0.001 + random() * 0.004;
    ctx.beginPath();
    for (let t = 0; t <= length + 0.05; t += 0.1) ctx.lineTo(x + t, lineY + Math.sin(t * 3 + phase) * wave);
    ctx.stroke();
  }

  if (random() < 0.3) {
    const knotX = x + random() * length;
    const knotY = y + PLANK_WIDTH * (0.3 + random() * 0.4);
    ctx.strokeStyle = relief ? reliefColour(0.65, 0.7) : 'rgba(12,6,3,0.6)';
    ctx.lineWidth = 0.003;
    for (const radius of [0.024, 0.016, 0.008]) {
      ctx.beginPath();
      ctx.ellipse(knotX, knotY, radius * 1.8, radius, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // the gap round the plank, and a nail in each corner
  ctx.strokeStyle = relief ? reliefColour(0, 1) : 'rgba(4,2,1,0.95)';
  ctx.lineWidth = 0.006;
  ctx.strokeRect(x, y, length, PLANK_WIDTH);
  ctx.fillStyle = relief ? reliefColour(0.6, 0.35) : '#0b0705';
  for (const nailX of [x + 0.04, x + length - 0.04]) {
    for (const nailY of [y + 0.035, y + PLANK_WIDTH - 0.035]) ctx.fillRect(nailX - 0.004, nailY - 0.004, 0.008, 0.008);
  }
}

const FLOOR_MARKS = [
  function spill(ctx, { x, y, size }, relief) {
    const centre = relief ? reliefColour(0.8, 0.3, 0.6) : 'rgba(6,3,1,0.55)';
    const edge = relief ? reliefColour(0.8, 0.3, 0) : 'rgba(6,3,1,0)';
    softSpot(ctx, x, y, 0.08 + size * 0.35, centre, edge);
  },
  function glassRing(ctx, { x, y, size, angle }, relief) {
    ctx.strokeStyle = relief ? reliefColour(0.8, 0.35, 0.6) : 'rgba(10,5,2,0.4)';
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.arc(x, y, 0.035 + size * 0.02, angle, angle + 5.5);
    ctx.stroke();
  },
  function scuff(ctx, { x, y, size, angle }, relief) {
    ctx.strokeStyle = relief ? reliefColour(0.75, 0.95, 0.5) : `rgba(165,135,105,${0.08 + size * 0.1})`;
    ctx.lineWidth = 0.002 + size * 0.006;
    ctx.beginPath();
    ctx.arc(x, y, 0.3 + size * 0.6, angle, angle + 0.2 + size * 0.3);
    ctx.stroke();
  },
  function burn(ctx, { x, y, angle }, relief) {
    ctx.fillStyle = relief ? reliefColour(0.5, 1) : 'rgba(5,3,2,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y, 0.012, 0.006, angle, 0, Math.PI * 2);
    ctx.fill();
  },
  function wornPatch(ctx, { x, y, size }, relief) {
    const centre = relief ? reliefColour(0.78, 0.9, 0.35) : 'rgba(120,92,68,0.1)';
    const edge = relief ? reliefColour(0.78, 0.9, 0) : 'rgba(120,92,68,0)';
    softSpot(ctx, x, y, 0.3 + size * 0.5, centre, edge);
  },
];

function paintPlaster(ctx, relief) {
  const random = seededRandom(13);
  const { width, height } = PLASTER_TILE;
  ctx.fillStyle = relief ? reliefColour(0.7, 0.85) : '#4a221d';
  ctx.fillRect(0, 0, width, height);

  // blotches
  for (let i = 0; i < 140; i++) {
    const x = random() * width;
    const y = random() * height;
    const radius = 0.1 + random() * 0.5;
    const alpha = 0.12 + random() * 0.2;
    const dark = random() < 0.6;
    const colour = (a) => (relief ? reliefColour(0.7, dark ? 0.95 : 0.7, a) : dark ? `rgba(20,8,6,${a})` : `rgba(92,44,36,${a})`);
    repeatAcross(ctx, PLASTER_TILE, () => softSpot(ctx, x, y, radius, colour(alpha), colour(0)));
  }

  // drips from the smoke line
  for (let i = 0; i < 26; i++) {
    const x = random() * width;
    const dripWidth = 0.02 + random() * 0.09;
    const length = 0.3 + random() * 1.3;
    const gradient = ctx.createLinearGradient(0, 0, 0, length);
    gradient.addColorStop(0, relief ? reliefColour(0.7, 0.6, 0.5) : 'rgba(28,16,6,0.32)');
    gradient.addColorStop(1, relief ? reliefColour(0.7, 0.6, 0) : 'rgba(28,16,6,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, 0, dripWidth, length);
  }

  // cracks
  ctx.strokeStyle = relief ? reliefColour(0.3, 1) : 'rgba(10,4,3,0.75)';
  ctx.lineWidth = 0.003;
  for (let i = 0; i < 5; i++) {
    let x = random() * width;
    let y = random() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 12; step++) {
      x += (random() - 0.5) * 0.08;
      y += 0.02 + random() * 0.05;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // tally marks scratched into the plaster
  ctx.strokeStyle = relief ? reliefColour(0.55, 1) : 'rgba(170,135,115,0.55)';
  ctx.lineWidth = 0.004;
  for (let tally = 0; tally < 4; tally++) {
    const x = 0.2 + random() * (width - 0.4);
    const y = 1.1 + random() * 0.6;
    ctx.beginPath();
    for (let mark = 0; mark < 4; mark++) {
      ctx.moveTo(x + mark * 0.018, y);
      ctx.lineTo(x + mark * 0.018 + 0.004, y + 0.07);
    }
    ctx.moveTo(x - 0.01, y + 0.055);
    ctx.lineTo(x + 0.07, y + 0.015);
    ctx.stroke();
  }
}

function paintPanelling(ctx, relief) {
  const random = seededRandom(17);
  const { width, height } = PANEL_TILE;
  for (let x = 0; x < width - 0.01; x += 0.1) {
    const tone = random();
    ctx.fillStyle = relief ? reliefColour(0.8, 0.45 + tone * 0.2) : `hsl(${20 + tone * 8}, ${34 + tone * 10}%, ${10 + tone * 7}%)`;
    ctx.fillRect(x, 0, 0.1, height);
    for (let i = 0; i < 10; i++) {
      const lineX = x + random() * 0.1;
      const alpha = 0.1 + random() * 0.25;
      ctx.fillStyle = relief ? reliefColour(0.75, 0.7, alpha) : `rgba(6,3,2,${alpha})`;
      ctx.fillRect(lineX, 0, 0.002, height);
    }
    // the groove between boards, with a lit edge
    ctx.fillStyle = relief ? reliefColour(0.1, 0.9) : 'rgba(3,2,1,0.95)';
    ctx.fillRect(x, 0, 0.007, height);
    ctx.fillStyle = relief ? reliefColour(0.9, 0.5) : 'rgba(120,85,60,0.25)';
    ctx.fillRect(x + 0.007, 0, 0.004, height);
  }

  // scuffs low down, where boots and stools hit
  for (let i = 0; i < 45; i++) {
    const x = random() * width;
    const y = height - 0.05 - random() * 0.4;
    const length = 0.03 + random() * 0.15;
    const thickness = 0.004 + random() * 0.006;
    ctx.fillStyle = relief ? reliefColour(0.75, 0.95, 0.6) : `rgba(140,112,90,${0.08 + random() * 0.15})`;
    repeatAcross(ctx, PANEL_TILE, () => ctx.fillRect(x, y, length, thickness));
  }

  if (!relief) {
    const gradient = ctx.createLinearGradient(0, height * 0.55, 0, height);
    gradient.addColorStop(0, 'rgba(5,3,2,0)');
    gradient.addColorStop(1, 'rgba(5,3,2,0.4)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
