// The materials the room's builders share, and the three small textures they are painted with.

import { MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { seededRandom } from './random.js';

export const LAMP_COLOUR = 0xffa457;
// Every bottle is Malört: clear glass showing the pale straw inside, a shade off from bottle to bottle.
export const BOTTLE_GLASS = [0xd9c55c, 0xcdb54c, 0xe2d170, 0xc8b552, 0xd6bf52, 0xc2aa46];
export const MALORT = 0xd9c55c;

// `texture` is the kit's: texture(width, height, paint, options).
export function createMaterials(texture) {
  return {
    // Each wooden part brings its own colour as vertex colours; the grain repeats every 0.8 m.
    wood: new MeshStandardMaterial({
      map: texture(512, 512, paintWoodGrain, { repeat: true }),
      vertexColors: true,
      roughness: 0.6,
      userData: { uvTile: 0.8 },
    }),
    iron: new MeshStandardMaterial({ color: 0x1a1918, metalness: 0.7, roughness: 0.5 }),
    steel: new MeshStandardMaterial({ color: 0x8e9194, metalness: 1, roughness: 0.38 }),
    painted: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
    glass: new MeshStandardMaterial({ color: 0xd6e4de, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }),
    hay: hayMaterial(texture(512, 512, paintHay)),
    bulb: new MeshStandardMaterial({ color: 0x000000, emissive: LAMP_COLOUR, emissiveIntensity: 4 }),
    lining: new MeshStandardMaterial({ color: 0xefe2c8, emissive: 0xffc890, emissiveIntensity: 0.7, roughness: 0.6 }), // inside a lit shade
    shadow: new MeshBasicMaterial({
      color: 0x000000,
      map: texture(128, 128, paintShadow, { color: false }),
      transparent: true,
      depthWrite: false,
    }),
  };
}

function hayMaterial(map) {
  return new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 3, roughness: 1 });
}

function paintWoodGrain(ctx) {
  const random = seededRandom(3);
  const size = ctx.canvas.width;
  ctx.fillStyle = '#8a6a4c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const y = random() * size;
    const amplitude = 2 + random() * 6;
    const phase = random() * Math.PI * 2;
    const dark = random() < 0.7;
    ctx.strokeStyle = dark ? `rgba(45,28,16,${0.08 + random() * 0.25})` : `rgba(190,150,110,${0.05 + random() * 0.12})`;
    ctx.lineWidth = 0.6 + random() * 2.5;
    for (const wrapped of [y - size, y, y + size]) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) ctx.lineTo(x, wrapped + Math.sin((x / size) * Math.PI * 2 + phase) * amplitude);
      ctx.stroke();
    }
  }
}

function paintHay(ctx) {
  const random = seededRandom(5);
  const size = ctx.canvas.width;
  ctx.fillStyle = '#7d6230';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 8 + random() * 40;
    const angle = (random() - 0.5) * 1.4;
    const hue = 38 + random() * 12;
    const saturation = 40 + random() * 25;
    const lightness = random() < 0.15 ? 18 + random() * 10 : 38 + random() * 30;
    ctx.strokeStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    ctx.lineWidth = 1 + random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
  // The two strings round the bale.
  for (const u of [0.27, 0.73]) {
    ctx.fillStyle = 'rgba(40,24,12,0.9)';
    ctx.fillRect(u * size - 4, 0, 8, size);
    ctx.fillStyle = 'rgba(110,80,50,0.6)';
    for (let y = 0; y < size; y += 6) ctx.fillRect(u * size - 4 + random() * 6, y, 2, 4);
  }
}

function paintShadow(ctx) {
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(30, 30, 68, 68);
}
