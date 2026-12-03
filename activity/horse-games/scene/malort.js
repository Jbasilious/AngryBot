// A bottle of Jeppson's Malört taller than a horse: amber liquor, a gold cap, and a label on both sides that says MALÖRT.

import { CanvasTexture, CylinderGeometry, Float32BufferAttribute, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { painted, turned } from '../../scene/sculpt.js';
import { KINDS } from '../clutter.js';

const [RADIUS, HALF] = KINDS.malort.half;
const LABEL = { bottom: 0.14, top: 1.1, width: 1024, height: 680 };
const SHEET = { width: 2048, height: 768 };        // two labels side by side, and white under them for all that is not label
const WHITE = [0.5, 0.04];

const INK = { paper: '#efe3a0', red: '#c3171d', black: '#120d0c', blue: '#25b4d3', green: '#2f6b35' };
const SERIF = 'Georgia, "Times New Roman", "Noto Serif", serif';

export function bottle() {
  const parts = [
    turned([[0, 0.05], [0.34, 0], [RADIUS - 0.02, 0.02], [RADIUS, 0.07], [RADIUS, 0.13]], '#d98c14', 20),
    turned([[RADIUS, 0.13], [RADIUS, 1.16], [RADIUS - 0.03, 1.24], [RADIUS - 0.12, 1.36], [0.22, 1.5], [0.18, 1.58]], '#ffc233', 20),
    turned([[0.18, 1.56], [0.182, 1.6], [0.165, 1.84], [0.165, 1.9]], INK.black, 14),
    turned([[0.186, 1.6], [0.19, 1.62], [0.188, 1.65], [0.18, 1.66]], '#e2b53c', 14),
    turned([[0.172, 1.87], [0.185, 1.88], [0.185, 2 * HALF - 0.02], [0.165, 2 * HALF], [0, 2 * HALF]], '#e2b53c', 14),
  ];
  for (const part of parts) {
    part.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: part.attributes.position.count }, () => WHITE).flat(), 2));
  }
  const tall = LABEL.top - LABEL.bottom;
  const wrap = new CylinderGeometry(RADIUS + 0.008, RADIUS + 0.008, tall, 24, 1, true).rotateY(Math.PI / 2).translate(0, LABEL.bottom + tall / 2, 0);
  const { uv } = wrap.attributes;
  const under = 1 - LABEL.height / SHEET.height;
  for (let i = 0; i < uv.count; i++) uv.setY(i, under + uv.getY(i) * (1 - under));
  const { array } = uv;
  painted(wrap, '#ffffff').setAttribute('uv', new Float32BufferAttribute(array, 2));
  return mergeGeometries([...parts, wrap]).translate(0, -HALF, 0);
}

export function bottleMaterial() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, SHEET);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  for (const x of [0, LABEL.width]) {
    ctx.save();
    ctx.translate(x, 0);
    paintLabel(ctx, LABEL.width, LABEL.height);
    ctx.restore();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, vertexColors: true, roughness: 0.22 });
}

function paintLabel(ctx, width, height) {
  const middle = width / 2;
  ctx.fillStyle = INK.red;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = INK.green;
  ctx.fillRect(0, 30, width, height - 60);
  ctx.fillStyle = INK.black;
  ctx.fillRect(56, 30, width - 112, height - 60);
  ctx.fillStyle = INK.paper;
  ctx.fillRect(66, 40, width - 132, height - 80);

  paintCrest(ctx, middle, 122, 84);
  letter(ctx, 'Jeppson’s', middle, 250, 88, { face: `"Old English Text MT", "Blackletter", ${SERIF}`, width: 380, outline: 5, fill: INK.red, edge: INK.black });
  letter(ctx, 'MALÖRT', middle, 440, 190, { width: 590, stretch: 2, outline: 14, fill: INK.black, edge: INK.red });
  letter(ctx, 'LIQUEUR', middle, 590, 70, { width: 400, outline: 8, fill: INK.black, edge: INK.red });
}

// `text` as wide as `width` at most, drawn out to `stretch` times as tall, with an outline round it.
function letter(ctx, text, x, y, size, { face = SERIF, width, stretch = 1, outline, fill, edge }) {
  ctx.save();
  ctx.font = `900 ${size}px ${face}`;
  const fits = Math.min(1, width / ctx.measureText(text).width);
  ctx.translate(x, y);
  ctx.scale(fits, fits * stretch);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = outline;
  ctx.strokeStyle = edge;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// The crowned shield: blue, with three red stars up a white slash.
function paintCrest(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  const shield = (grow) => {
    ctx.beginPath();
    ctx.moveTo(-62 - grow, -48 - grow);
    ctx.lineTo(62 + grow, -48 - grow);
    ctx.lineTo(62 + grow, 20);
    ctx.quadraticCurveTo(54 + grow, 62 + grow, 0, 84 + grow * 1.2);
    ctx.quadraticCurveTo(-54 - grow, 62 + grow, -62 - grow, 20);
    ctx.closePath();
  };
  ctx.fillStyle = INK.red;
  shield(26);
  ctx.fill();
  ctx.fillStyle = INK.black;
  shield(18);
  ctx.fill();
  ctx.fillStyle = INK.red;
  ctx.beginPath();
  for (const [px, py] of [[-44, -52], [-54, -92], [-26, -72], [0, -98], [26, -72], [54, -92], [44, -52]]) ctx.lineTo(px, py);
  ctx.fill();
  ctx.fillStyle = INK.blue;
  shield(0);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.rotate(-0.72);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-120, -22, 240, 46);
  ctx.fillStyle = INK.red;
  for (const along of [-40, 0, 40]) star(ctx, along, 1, 17);
  ctx.restore();
  ctx.restore();
}

function star(ctx, x, y, size) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const reach = i % 2 ? size * 0.42 : size;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + reach * Math.cos(angle), y + reach * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fill();
}
