// The threadbare rug under the table: a fringed medallion carpet, worn pale where the chairs scrape.

import { Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { DEALER, REACH, SEATS, seatPoint } from './layout.js';
import { diamond, oval, softSpot } from './paint.js';
import { seededRandom } from './random.js';

const RUG = { width: 8.4, depth: 6.6, fringe: 0.14, z: 0.7 };
const INNER_BORDER = 0.66; // where the field starts, in from the rug's edge
const VINE_BAND = 0.33;    // the middle of the outer border, where the vine runs
const COLOURS = { field: '#521916', navy: '#191d30', ochre: '#80602f', ivory: '#a39579', rust: '#6c2a1c' };

// Returns `cut(from, to)`, a piece of it between two corners of { x, z }, with what is woven into it there.
export function addRug(kit) {
  const width = RUG.width + RUG.fringe * 2;
  const map = kit.texture(1024, Math.round((1024 * RUG.depth) / width), paintRug);
  const material = new MeshStandardMaterial({ map, roughness: 0.95, alphaTest: 0.5 });
  const lying = (geometry, x, z) => geometry.rotateX(-Math.PI / 2).translate(x, 0.006, z);
  kit.add(material, lying(new PlaneGeometry(width, RUG.depth), 0, RUG.z));
  return (from, to) => {
    const geometry = lying(new PlaneGeometry(to.x - from.x, to.z - from.z), (from.x + to.x) / 2, (from.z + to.z) / 2);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / width, 0.5 - (position.getZ(i) - RUG.z) / RUG.depth);
    return new Mesh(geometry, material);
  };
}

// Painted in metres, the fringe included; the rug's own top left corner is the origin once the fringe is done.
function paintRug(ctx) {
  const random = seededRandom(23);
  const scale = ctx.canvas.width / (RUG.width + RUG.fringe * 2);
  ctx.scale(scale, scale);
  paintFringe(ctx, random, RUG.fringe, -1);
  paintFringe(ctx, random, RUG.fringe + RUG.width, 1);
  ctx.translate(RUG.fringe, 0);
  paintField(ctx, random);
  paintCorners(ctx);
  paintMedallion(ctx);
  paintBorder(ctx);
  paintWear(ctx, random);
}

function paintFringe(ctx, random, edgeX, direction) {
  ctx.lineWidth = 0.008;
  for (let y = 0.03; y < RUG.depth - 0.03; y += 0.016) {
    const length = RUG.fringe * (0.5 + random() * 0.5);
    const drift = (random() - 0.5) * 0.03;
    const light = 50 + random() * 22;
    if (random() < 0.08) continue;
    ctx.strokeStyle = `hsl(40, 14%, ${light}%)`;
    ctx.beginPath();
    ctx.moveTo(edgeX, y);
    ctx.lineTo(edgeX + direction * length, y + drift);
    ctx.stroke();
  }
}

// The navy ground, the red field inside it with faint dye streaks, and a lattice of small motifs.
function paintField(ctx, random) {
  const { field, navy, ochre, ivory, rust } = COLOURS;
  const { width, depth } = RUG;
  const inner = INNER_BORDER;
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, width, depth);
  ctx.fillStyle = field;
  ctx.fillRect(inner, inner, width - inner * 2, depth - inner * 2);
  for (let y = inner; y < depth - inner; y += 0.16) {
    ctx.fillStyle = random() < 0.5 ? `rgba(25,6,4,${random() * 0.18})` : `rgba(130,60,45,${random() * 0.12})`;
    ctx.fillRect(inner, y, width - inner * 2, 0.16);
  }

  const step = 0.13;
  for (let i = 0; inner + (i + 0.5) * step < width - inner; i++) {
    for (let j = 0; inner + (j + 0.5) * step < depth - inner; j++) {
      const x = inner + (i + 0.5) * step;
      const y = inner + (j + 0.5) * step;
      ctx.globalAlpha = 0.55 + random() * 0.35;
      if ((i + j) % 2) {
        for (const [dx, dy] of [[0.022, 0], [-0.022, 0], [0, 0.022], [0, -0.022]]) oval(ctx, x + dx, y + dy, 0.014, 0.014, ochre);
        oval(ctx, x, y, 0.009, 0.009, ivory);
      } else {
        diamond(ctx, x, y, 0.038, navy);
        diamond(ctx, x, y, 0.014, rust);
      }
    }
  }
  ctx.globalAlpha = 1;
}

// Quarter medallions tucked into the field's corners.
function paintCorners(ctx) {
  const { navy, ivory, rust } = COLOURS;
  const { width, depth } = RUG;
  const inner = INNER_BORDER;
  ctx.save();
  ctx.beginPath();
  ctx.rect(inner, inner, width - inner * 2, depth - inner * 2);
  ctx.clip();
  for (const [x, y] of [[inner, inner], [width - inner, inner], [inner, depth - inner], [width - inner, depth - inner]]) {
    oval(ctx, x, y, 0.85, 0.62, ivory);
    oval(ctx, x, y, 0.8, 0.57, navy);
    oval(ctx, x, y, 0.45, 0.32, rust);
  }
  ctx.restore();
}

// Nested stars in the middle, flattened to the rug's proportions, with a pendant diamond either side.
function paintMedallion(ctx) {
  const { navy, ochre, ivory, rust } = COLOURS;
  ctx.save();
  ctx.translate(RUG.width / 2, RUG.depth / 2);
  ctx.scale(1.0, 0.75);
  star(ctx, 16, 1, 0.82, ivory);
  star(ctx, 16, 0.94, 0.76, navy);
  star(ctx, 12, 0.66, 0.5, rust);
  star(ctx, 8, 0.42, 0.3, ochre);
  oval(ctx, 0, 0, 0.16, 0.16, navy);
  oval(ctx, 0, 0, 0.07, 0.07, ivory);
  for (const side of [-1, 1]) {
    diamond(ctx, side * 1.18, 0, 0.16, ivory);
    diamond(ctx, side * 1.18, 0, 0.12, navy);
  }
  ctx.restore();
}

// A wavy vine round the outer border, studded with rosettes, between thin guard stripes.
function paintBorder(ctx) {
  const { width, depth } = RUG;
  const band = VINE_BAND;
  ctx.strokeStyle = COLOURS.ochre;
  ctx.lineWidth = 0.018;
  for (const y of [band, depth - band]) {
    ctx.beginPath();
    for (let x = band; x <= width - band; x += 0.02) ctx.lineTo(x, y + Math.sin(x * 21) * 0.08);
    ctx.stroke();
  }
  for (const x of [band, width - band]) {
    ctx.beginPath();
    for (let y = band; y <= depth - band; y += 0.02) ctx.lineTo(x + Math.sin(y * 21) * 0.08, y);
    ctx.stroke();
  }

  for (let x = band; x < width - band / 2; x += 0.3) {
    rosette(ctx, x, band);
    rosette(ctx, x, depth - band);
  }
  for (let y = band + 0.3; y < depth - band - 0.1; y += 0.3) {
    rosette(ctx, band, y);
    rosette(ctx, width - band, y);
  }

  const stripes = [
    { inset: 0.06, lineWidth: 0.035, colour: COLOURS.ochre },
    { inset: INNER_BORDER - 0.05, lineWidth: 0.03, colour: COLOURS.ivory },
    { inset: INNER_BORDER - 0.005, lineWidth: 0.02, colour: COLOURS.ochre },
  ];
  for (const { inset, lineWidth, colour } of stripes) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(inset, inset, width - inset * 2, depth - inset * 2);
  }
  ctx.strokeStyle = '#2a1712';
  ctx.lineWidth = 0.05;
  ctx.strokeRect(0, 0, width, depth);
}

function star(ctx, points, outer, inner, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * Math.PI * 2;
    const reach = i % 2 ? inner : outer;
    ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  ctx.fill();
}

function rosette(ctx, x, y) {
  const { ochre, rust, ivory } = COLOURS;
  for (const [dx, dy] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) diamond(ctx, x + dx, y + dy, 0.028, ochre);
  oval(ctx, x, y, 0.04, 0.04, rust);
  oval(ctx, x, y, 0.014, 0.014, ivory);
}

// Fading, grit, threadbare patches under every chair and a few elsewhere, and old stains.
function paintWear(ctx, random) {
  ctx.fillStyle = 'rgba(150,128,100,0.16)';
  ctx.fillRect(0, 0, RUG.width, RUG.depth);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = random() < 0.6 ? `rgba(15,8,5,${random() * 0.35})` : `rgba(190,165,130,${random() * 0.15})`;
    ctx.fillRect(random() * RUG.width, random() * RUG.depth, 0.012, 0.012);
  }

  const chairs = [DEALER.chair];
  for (let seat = 0; seat < SEATS; seat++) chairs.push(seatPoint(seat, REACH.chair, 0));
  for (const chair of chairs) {
    const radius = 0.45 + random() * 0.2;
    threadbare(ctx, random, chair.x + RUG.width / 2, chair.z - RUG.z + RUG.depth / 2, radius);
  }
  for (let i = 0; i < 6; i++) {
    const x = random() * RUG.width;
    const y = random() * RUG.depth;
    threadbare(ctx, random, x, y, 0.2 + random() * 0.3);
  }

  for (let i = 0; i < 8; i++) {
    const x = random() * RUG.width;
    const y = random() * RUG.depth;
    softSpot(ctx, x, y, 0.1 + random() * 0.3, 'rgba(25,12,8,0.4)', 'rgba(25,12,8,0)');
  }
}

// A patch worn down to the warp threads, sometimes right through to a hole.
function threadbare(ctx, random, x, y, radius) {
  softSpot(ctx, x, y, radius, 'rgba(150,126,98,0.45)', 'rgba(150,126,98,0)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.6, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(205,190,160,0.22)';
  ctx.lineWidth = 0.004;
  ctx.beginPath();
  for (let threadX = x - radius; threadX < x + radius; threadX += 0.012) {
    ctx.moveTo(threadX, y - radius);
    ctx.lineTo(threadX, y + radius);
  }
  ctx.stroke();
  ctx.restore();

  if (random() < 0.5) {
    ctx.fillStyle = 'rgba(28,18,12,0.9)';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const reach = radius * (0.06 + random() * 0.08);
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    ctx.fill();
  }
}
