// The framed posters round the walls, each under a picture light. Whatever pictures are in
// activity/posters hang in the frames, in name order; an empty frame shows a painted stand-in trading card.

import { ExtrudeGeometry, MathUtils, MeshPhysicalMaterial, PlaneGeometry, Shape, SpotLight, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { box, placer, rod, tint, wallPlacement } from './kit.js';
import { ROOM } from './layout.js';
import { diamond, oval } from './paint.js';
import { seededRandom } from './random.js';

const PICTURES = Object.values(import.meta.glob('../posters/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' }));
const WIDTH = 0.9;
const HEIGHT = (WIDTH * 0.86) / 0.59; // a trading card's proportions
const FRAME = 0.045;
// `along` is the world x of a poster on the north wall, and the world z of one on the west or east wall.
const POSTERS = [
  { wall: 'north', along: -3.6, y: 1.62, tilt: 1.2 },
  { wall: 'west', along: -3.05, y: 1.66, tilt: -0.9 },
  { wall: 'north', along: -1.45, y: 1.68, tilt: -0.7 },
  { wall: 'east', along: -0.77, y: 1.7, tilt: 0.8 },
  { wall: 'north', along: 1.45, y: 1.57, tilt: 0.4 },
  { wall: 'east', along: 1.57, y: 1.63, tilt: -1.1 },
  { wall: 'north', along: 3.6, y: 1.66, tilt: -1.5 },
  { wall: 'west', along: 3.89, y: 1.6, tilt: 0.6 },
];
const CARD_THEMES = [
  { frame: ['#ecd07a', '#7d5a1c'], sky: ['#2c4a70', '#d99a52'], art: 'horse', stats: [7, 4] },
  { frame: ['#b9c6d4', '#46566a'], sky: ['#23361f', '#8fa451'], art: 'banana', stats: [3, 6] },
  { frame: ['#d4584a', '#561510'], sky: ['#3a1f36', '#d0704a'], art: 'horse', stats: [9, 2] },
  { frame: ['#68b486', '#1b4730'], sky: ['#1c2f44', '#5f97ad'], art: 'banana', stats: [5, 5] },
];

// One wide light thrown from the ceiling stands in for the north wall's picture lights.
const WASH = { from: [0, 3.6, ROOM.north + 2.4], to: [0, 1.55, ROOM.north], intensity: 26, angle: 0.95 };

export function addPosters(roomKit, group) {
  const loader = new TextureLoader();
  POSTERS.forEach(({ wall, along, y, tilt }, slot) => {
    const kit = roomKit.on(wall);
    const onWall = placer(kit, wallPlacement(wall, along));
    const standIn = kit.texture(512, 746, (ctx) => paintCard(ctx, CARD_THEMES[slot % CARD_THEMES.length], slot));
    const material = new MeshPhysicalMaterial({ map: standIn, roughness: 0.8, clearcoat: 1, clearcoatRoughness: 0.05 });
    if (PICTURES[slot]) {
      loader.load(PICTURES[slot], (picture) => {
        picture.colorSpace = SRGBColorSpace;
        picture.anisotropy = kit.anisotropy;
        material.map.dispose();
        material.map = picture;
      });
    }
    const angle = MathUtils.degToRad(tilt);
    onWall.put(material, new PlaneGeometry(WIDTH, HEIGHT).rotateZ(angle).translate(0, y, 0.016));
    onWall.put(kit.materials.painted, tint(frame().rotateZ(angle).translate(0, y, 0), 0x0e0d0c));
    addPictureLight(kit, onWall, y + HEIGHT / 2 + FRAME + 0.12);
  });
  const wash = new SpotLight('#ffe2bd', WASH.intensity, 0, WASH.angle, 0.7, 2);
  wash.position.set(...WASH.from);
  wash.target.position.set(...WASH.to);
  group.add(wash, wash.target);
}

// A brass hood on two arms, glowing underneath.
function addPictureLight(kit, onWall, y) {
  const { painted, lining } = kit.materials;
  onWall.put(painted, tint(box(0.5, 0.05, 0.07, 0, y, 0.17), 0x8a6a2c));
  onWall.put(lining, box(0.46, 0.004, 0.05, 0, y - 0.027, 0.17));
  for (const side of [-0.15, 0.15]) {
    onWall.put(painted, tint(rod(new Vector3(side, y - 0.06, 0), new Vector3(side, y, 0.15), 0.008, 6), 0x8a6a2c));
  }
}

function frame() {
  const outline = rectangle(WIDTH / 2 + FRAME, HEIGHT / 2 + FRAME);
  outline.holes.push(rectangle(WIDTH / 2 - 0.008, HEIGHT / 2 - 0.008));
  return new ExtrudeGeometry(outline, { depth: 0.024, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }).translate(0, 0, 0.003);
}

function rectangle(halfWidth, halfHeight) {
  return new Shape()
    .moveTo(-halfWidth, -halfHeight)
    .lineTo(halfWidth, -halfHeight)
    .lineTo(halfWidth, halfHeight)
    .lineTo(-halfWidth, halfHeight)
    .closePath();
}

// A made-up trading card in canvas pixels: name banner, art, type line, rules text and stats, under varnish.
function paintCard(ctx, theme, slot) {
  const random = seededRandom(31 + slot);
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#e4dac2';
  ctx.fillRect(0, 0, width, height);
  roundedRect(ctx, 12, 12, width - 24, height - 24, 24, '#13110f');
  const metal = ctx.createLinearGradient(0, 0, width, height);
  metal.addColorStop(0, theme.frame[0]);
  metal.addColorStop(0.5, theme.frame[1]);
  metal.addColorStop(1, theme.frame[0]);
  roundedRect(ctx, 28, 28, width - 56, height - 56, 14, metal);
  for (let x = 44; x < width - 40; x += 16) {
    diamond(ctx, x, 36, 4, 'rgba(0,0,0,0.3)');
    diamond(ctx, x, height - 36, 4, 'rgba(0,0,0,0.3)');
  }
  for (let y = 44; y < height - 40; y += 16) {
    diamond(ctx, 36, y, 4, 'rgba(0,0,0,0.3)');
    diamond(ctx, width - 36, y, 4, 'rgba(0,0,0,0.3)');
  }

  // name banner and its gem
  parchment(ctx, 48, 44, width - 96, 48);
  scribble(ctx, random, 72, 68, 290, 4);
  oval(ctx, width - 76, 68, 16, 16, theme.frame[1]);
  oval(ctx, width - 80, 63, 5, 5, 'rgba(255,255,255,0.6)');

  paintArt(ctx, theme, 58, 104, width - 116, 300);

  // type line
  parchment(ctx, 48, 414, width - 96, 38);
  scribble(ctx, random, 72, 433, 220, 3);
  oval(ctx, width - 76, 433, 11, 11, theme.frame[1]);

  // rules text and a fainter flavour line
  ctx.fillStyle = 'rgba(236,226,198,0.94)';
  ctx.fillRect(60, 462, width - 120, 196);
  for (let line = 0; line < 4; line++) scribble(ctx, random, 80, 492 + line * 30, line === 3 ? 170 : 330, 3);
  ctx.globalAlpha = 0.55;
  scribble(ctx, random, 96, 626, 250, 2);
  ctx.globalAlpha = 1;

  // stats box: power, a sword, toughness, a shield
  parchment(ctx, width - 176, 664, 128, 46);
  ctx.fillStyle = '#211812';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(theme.stats[0]), width - 148, 688);
  ctx.fillText(String(theme.stats[1]), width - 86, 688);
  ctx.fillRect(width - 166, 676, 4, 22);
  ctx.fillRect(width - 171, 692, 14, 3);
  diamond(ctx, width - 102, 688, 10, '#211812');

  // yellowed varnish and scratches
  ctx.fillStyle = 'rgba(130,100,50,0.1)';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255,250,235,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 30; i++) {
    const x = random() * width;
    const y = random() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 80, y + (random() - 0.5) * 30);
    ctx.stroke();
  }
}

function roundedRect(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function parchment(ctx, x, y, width, height) {
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, '#f0e5c6');
  gradient.addColorStop(1, '#c7b487');
  roundedRect(ctx, x, y, width, height, height / 2.4, gradient);
  ctx.strokeStyle = 'rgba(30,20,10,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Illegible words: wavy strokes of random length with gaps between.
function scribble(ctx, random, x, y, width, amplitude) {
  ctx.strokeStyle = 'rgba(40,28,18,0.85)';
  ctx.lineWidth = 2;
  for (let cursor = x; cursor < x + width;) {
    const end = Math.min(cursor + 16 + random() * 44, x + width);
    const phase = random() * 6;
    ctx.beginPath();
    for (let t = cursor; t <= end; t += 2) {
      ctx.lineTo(t, y + Math.sin(t * 0.6 + phase) * amplitude * 0.6 + Math.cos(t * 1.7) * amplitude * 0.3);
    }
    ctx.stroke();
    cursor = end + 9;
  }
}

// A sunset sky over two dark hills, with a horse's head or a banana against it.
function paintArt(ctx, theme, x, y, width, height) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + height);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, width, height);
  const sunX = x + width * 0.75;
  const sunY = y + height * 0.62;
  const sun = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 90);
  sun.addColorStop(0, 'rgba(255,232,170,0.85)');
  sun.addColorStop(1, 'rgba(255,232,170,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(x, y, width, height);
  for (const [base, colour] of [[0.72, 'rgba(20,14,20,0.55)'], [0.86, 'rgba(10,8,10,0.9)']]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + height * base);
    ctx.bezierCurveTo(x + width * 0.3, y + height * (base - 0.15), x + width * 0.6, y + height * (base + 0.1), x + width, y + height * (base - 0.08));
    ctx.lineTo(x + width, y + height);
    ctx.fill();
  }
  ctx.translate(x + width / 2, y + height * 0.52);
  if (theme.art === 'horse') paintHorseHead(ctx, height * 0.85);
  else paintBanana(ctx, width * 0.62);
  ctx.restore();
  ctx.strokeStyle = '#1a1512';
  ctx.lineWidth = 6;
  ctx.strokeRect(x, y, width, height);
}

// Facing left, in a unit square around the origin.
function paintHorseHead(ctx, size) {
  ctx.scale(size, size);
  const coat = ctx.createLinearGradient(-0.5, -0.4, 0.5, 0.5);
  coat.addColorStop(0, '#7a4a2a');
  coat.addColorStop(1, '#22130b');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(0.05, -0.45);
  ctx.lineTo(0.12, -0.28);
  ctx.quadraticCurveTo(0.38, -0.2, 0.48, 0.15);
  ctx.lineTo(0.5, 0.5);
  ctx.lineTo(0.02, 0.5);
  ctx.quadraticCurveTo(0.02, 0.2, -0.12, 0.12);
  ctx.quadraticCurveTo(-0.28, 0.1, -0.4, 0.2);
  ctx.quadraticCurveTo(-0.5, 0.22, -0.5, 0.12);
  ctx.quadraticCurveTo(-0.5, 0.02, -0.42, -0.04);
  ctx.quadraticCurveTo(-0.2, -0.22, -0.04, -0.3);
  ctx.quadraticCurveTo(-0.02, -0.4, 0.05, -0.45);
  ctx.fill();

  // mane
  ctx.strokeStyle = '#120a06';
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    ctx.lineWidth = 0.05 - t * 0.02;
    ctx.beginPath();
    ctx.moveTo(0.1 + t * 0.36, -0.3 + t * 0.62);
    ctx.quadraticCurveTo(0.24 + t * 0.36, -0.28 + t * 0.6, 0.2 + t * 0.38, -0.16 + t * 0.62);
    ctx.stroke();
  }

  // eye, its glint, and a nostril
  oval(ctx, -0.12, -0.12, 0.028, 0.022, '#0c0705');
  oval(ctx, -0.13, -0.13, 0.008, 0.008, 'rgba(255,255,255,0.8)');
  oval(ctx, -0.43, 0.07, 0.025, 0.014, '#120a06');
}

function paintBanana(ctx, size) {
  ctx.scale(size, size);
  const peel = ctx.createLinearGradient(0, -0.2, 0, 0.3);
  peel.addColorStop(0, '#fbe168');
  peel.addColorStop(1, '#b88a16');
  ctx.fillStyle = peel;
  ctx.beginPath();
  ctx.moveTo(-0.5, -0.05);
  ctx.quadraticCurveTo(0, 0.55, 0.5, -0.15);
  ctx.quadraticCurveTo(0.02, 0.24, -0.5, -0.05);
  ctx.fill();

  // highlight, stalk and tip
  ctx.strokeStyle = 'rgba(255,250,210,0.6)';
  ctx.lineWidth = 0.015;
  ctx.beginPath();
  ctx.moveTo(-0.4, 0.0);
  ctx.quadraticCurveTo(0.02, 0.3, 0.42, -0.1);
  ctx.stroke();
  ctx.strokeStyle = '#5e4a1e';
  ctx.lineWidth = 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.48, -0.14);
  ctx.lineTo(0.58, -0.25);
  ctx.stroke();
  oval(ctx, -0.5, -0.05, 0.03, 0.03, '#2f220e');
}
