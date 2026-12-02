// Holes knocked in the plaster with the brickwork showing through: a few, placed by hand round the walls,
// each one of four painted patches, so none repeats where the eye would catch it.

import { MeshStandardMaterial, PlaneGeometry } from 'three';
import { wallPlacement } from './kit.js';
import { seededRandom } from './random.js';

const CELL = { width: 1.2, height: 0.75 }; // one painted patch, in metres
const GRID = 2;                              // patches painted two by two in one texture
const PATCHES = [
  { wall: 'north', along: -5.0, y: 2.75, variant: 0 },
  { wall: 'north', along: 4.6, y: 1.35, variant: 1 },
  { wall: 'east', along: -3.7, y: 2.85, variant: 2 },
  { wall: 'east', along: 5.6, y: 1.6, variant: 3 },
  { wall: 'west', along: -3.2, y: 2.85, variant: 1 },
  { wall: 'south', along: -2.6, y: 2.45, variant: 2 },
];

export function addPatches(kit) {
  const map = kit.texture(1024, Math.round((1024 * CELL.height) / CELL.width), paintPatches);
  const material = new MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.9 });
  for (const { wall, along, y, variant } of PATCHES) {
    const plane = new PlaneGeometry(CELL.width, CELL.height);
    const { uv } = plane.attributes;
    const column = variant % GRID;
    const row = Math.floor(variant / GRID);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (column + uv.getX(i)) / GRID, (row + uv.getY(i)) / GRID);
    kit.add(material, plane.translate(0, y, 0.004).applyMatrix4(wallPlacement(wall, along)));
  }
}

function paintPatches(ctx) {
  const random = seededRandom(43);
  ctx.scale(ctx.canvas.width / (CELL.width * GRID), ctx.canvas.width / (CELL.width * GRID));
  for (let column = 0; column < GRID; column++) {
    for (let row = 0; row < GRID; row++) paintPatch(ctx, random, (column + 0.5) * CELL.width, (row + 0.5) * CELL.height);
  }
}

// A ragged outline with a broken plaster rim, the bricks inside it, and shadow round the edge of the hole.
function paintPatch(ctx, random, centreX, centreY) {
  const size = 0.13 + random() * 0.04;
  const phases = [random() * 6, random() * 6, random() * 6];
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const reach = size * (
      1
      + 0.3 * Math.sin(angle * 2 + phases[0])
      + 0.18 * Math.sin(angle * 5 + phases[1])
      + 0.1 * Math.sin(angle * 11 + phases[2])
      + random() * 0.12
    );
    ctx.lineTo(centreX + Math.cos(angle) * reach * 1.6, centreY + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgb(128,104,88)';
  ctx.lineWidth = 0.022;
  ctx.stroke();
  ctx.clip();

  ctx.fillStyle = '#3d342d';
  ctx.fillRect(centreX - size * 2, centreY - size * 2, size * 4, size * 4);
  for (let row = -8; row < 8; row++) {
    const y = centreY + row * 0.075;
    for (let x = centreX - size * 2 + (row % 2) * 0.11; x < centreX + size * 2; x += 0.225) {
      const tone = random();
      ctx.fillStyle = `hsl(${6 + tone * 14}, ${42 + tone * 20}%, ${20 + tone * 16}%)`;
      ctx.fillRect(x, y, 0.213, 0.064);
    }
  }
  const shade = ctx.createRadialGradient(centreX, centreY, size * 0.6, centreX, centreY, size * 1.9);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(centreX - size * 2, centreY - size * 2, size * 4, size * 4);
  ctx.restore();
}
