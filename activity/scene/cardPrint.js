// What every printed side of a card shares: the sheet it is painted on, its inks, and the four suit shapes.

export const SHEET = { width: 384, height: 538 };
export const STOCK = '#f7f3ea';
export const INK = { red: '#c4161c', black: '#17171a' };

// Unit-sized, centred on the origin, point or top toward -y.
export const SUIT_SHAPES = { S: spadePath(), H: heartPath(), D: diamondPath(), C: clubPath() };

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function blankSheet() {
  const canvas = createCanvas(SHEET.width, SHEET.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = STOCK;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

export function inkFor(suit) {
  return suit === 'H' || suit === 'D' ? INK.red : INK.black;
}

// Fills a suit `size` pixels tall centred on (x, y), in the current fill colour.
export function drawSuit(ctx, suit, x, y, size, upsideDown = false) {
  ctx.save();
  ctx.translate(x, y);
  if (upsideDown) ctx.rotate(Math.PI);
  ctx.scale(size, size);
  ctx.fill(SUIT_SHAPES[suit]);
  ctx.restore();
}

export function beginEllipse(ctx, x, y, radiusX, radiusY) {
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
}

function heartPath() {
  const path = new Path2D();
  path.moveTo(0, 0.48);
  path.bezierCurveTo(-0.2, 0.25, -0.5, 0.08, -0.5, -0.18);
  path.bezierCurveTo(-0.5, -0.36, -0.38, -0.47, -0.25, -0.47);
  path.bezierCurveTo(-0.12, -0.47, -0.03, -0.38, 0, -0.27);
  path.bezierCurveTo(0.03, -0.38, 0.12, -0.47, 0.25, -0.47);
  path.bezierCurveTo(0.38, -0.47, 0.5, -0.36, 0.5, -0.18);
  path.bezierCurveTo(0.5, 0.08, 0.2, 0.25, 0, 0.48);
  path.closePath();
  return path;
}

function spadePath() {
  const path = new Path2D();
  path.moveTo(0, -0.5);
  path.bezierCurveTo(0.15, -0.3, 0.48, -0.15, 0.48, 0.1);
  path.bezierCurveTo(0.48, 0.28, 0.36, 0.36, 0.24, 0.36);
  path.bezierCurveTo(0.14, 0.36, 0.06, 0.3, 0.03, 0.22);
  path.bezierCurveTo(0.05, 0.36, 0.1, 0.45, 0.2, 0.5);
  path.lineTo(-0.2, 0.5);
  path.bezierCurveTo(-0.1, 0.45, -0.05, 0.36, -0.03, 0.22);
  path.bezierCurveTo(-0.06, 0.3, -0.14, 0.36, -0.24, 0.36);
  path.bezierCurveTo(-0.36, 0.36, -0.48, 0.28, -0.48, 0.1);
  path.bezierCurveTo(-0.48, -0.15, -0.15, -0.3, 0, -0.5);
  path.closePath();
  return path;
}

function diamondPath() {
  const path = new Path2D();
  path.moveTo(0, -0.5);
  path.quadraticCurveTo(0.14, -0.2, 0.38, 0);
  path.quadraticCurveTo(0.14, 0.2, 0, 0.5);
  path.quadraticCurveTo(-0.14, 0.2, -0.38, 0);
  path.quadraticCurveTo(-0.14, -0.2, 0, -0.5);
  path.closePath();
  return path;
}

function clubPath() {
  const path = new Path2D();
  // three leaves, a boss where they meet, and the stem
  for (const [x, y] of [[0, -0.25], [-0.25, 0.08], [0.25, 0.08]]) {
    path.moveTo(x + 0.22, y);
    path.arc(x, y, 0.22, 0, Math.PI * 2);
  }
  path.moveTo(0.14, 0.02);
  path.arc(0, 0.02, 0.14, 0, Math.PI * 2);
  path.moveTo(0.04, 0.1);
  path.bezierCurveTo(0.05, 0.3, 0.1, 0.44, 0.2, 0.5);
  path.lineTo(-0.2, 0.5);
  path.bezierCurveTo(-0.1, 0.44, -0.05, 0.3, -0.04, 0.1);
  path.closePath();
  return path;
}
