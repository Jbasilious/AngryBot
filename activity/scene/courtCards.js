// The picture on a court card: a horse in court dress, printed head to toe twice inside a frame that
// steps around the two corner indices. The king wears a crown, the queen a tiara, the jack a feathered cap.

import { SHEET, beginEllipse, drawSuit, inkFor } from './cardPrint.js';

const COLOURS = { red: '#c4161c', blue: '#1d3a8a', gold: '#e8b52c', black: '#141414', coat: '#efd8b0', white: '#fbf8f0' };

const DRESS = {
  K: { robe: COLOURS.red, pattern: COLOURS.blue, trim: COLOURS.gold, mane: COLOURS.black, headgear: drawCrown },
  Q: { robe: COLOURS.blue, pattern: COLOURS.red, trim: COLOURS.gold, mane: COLOURS.gold, headgear: drawTiara },
  J: { robe: COLOURS.gold, pattern: COLOURS.blue, trim: COLOURS.red, mane: COLOURS.red, headgear: drawCap },
};

const FRAME = [[106, 16], [368, 16], [368, 330], [278, 330], [278, 522], [16, 522], [16, 208], [106, 208]];
const FRAME_LINE = 2.5;
const OUTLINE = 3;

// Each half is drawn about the middle of the card, the horse's head toward -y.
const HALF_PIP = { x: -60, y: -222, size: 38 };
const HORSE_SHIFT = 12;

const HEAD = headPath();
const MANE = manePath();
const EARS = earsPath();

export function drawCourt(ctx, rank, suit) {
  const dress = DRESS[rank];
  ctx.save();
  traceFrame(ctx);
  ctx.clip();
  drawHalf(ctx, dress, suit, 0);
  drawHalf(ctx, dress, suit, Math.PI);
  ctx.restore();

  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = FRAME_LINE;
  traceFrame(ctx);
  ctx.moveTo(16, SHEET.height / 2);
  ctx.lineTo(368, SHEET.height / 2);
  ctx.stroke();
}

function traceFrame(ctx) {
  ctx.beginPath();
  for (const [x, y] of FRAME) {
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHalf(ctx, dress, suit, turn) {
  ctx.save();
  ctx.translate(SHEET.width / 2, SHEET.height / 2);
  ctx.rotate(turn);
  ctx.fillStyle = inkFor(suit);
  drawSuit(ctx, suit, HALF_PIP.x, HALF_PIP.y, HALF_PIP.size);
  ctx.save();
  ctx.translate(HORSE_SHIFT, 0);
  drawHorse(ctx, dress);
  ctx.restore();
  drawRobe(ctx, dress);
  ctx.restore();
}

function drawHorse(ctx, dress) {
  drawMane(ctx, dress.mane);
  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = OUTLINE;
  paint(ctx, EARS, COLOURS.coat);
  paint(ctx, HEAD, COLOURS.coat);
  drawFeatures(ctx);
  drawBridle(ctx, dress);
  drawHeadgear(ctx, dress.headgear);
}

// The mane, with three strands combed through it in a colour that shows.
function drawMane(ctx, colour) {
  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = OUTLINE;
  paint(ctx, MANE, colour);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = colour === COLOURS.black ? COLOURS.coat : COLOURS.black;
  ctx.beginPath();
  for (const t of [0.25, 0.5, 0.75]) {
    ctx.moveTo(70 + t * 90, -200 + t * 150);
    ctx.quadraticCurveTo(100 + t * 70, -170 + t * 140, 92 + t * 70, -132 + t * 120);
  }
  ctx.stroke();
}

// The eye, its brow, the nostril, the mouth and the line of the jaw.
function drawFeatures(ctx) {
  ctx.fillStyle = COLOURS.black;
  beginEllipse(ctx, 0, -178, 7, 4.5);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -186);
  ctx.quadraticCurveTo(0, -194, 14, -184);
  ctx.moveTo(-78, -142);
  ctx.quadraticCurveTo(-68, -144, -70, -132);
  ctx.moveTo(-86, -120);
  ctx.quadraticCurveTo(-76, -113, -62, -116);
  ctx.moveTo(-14, -104);
  ctx.bezierCurveTo(16, -92, 46, -110, 36, -140);
  ctx.stroke();
}

// A noseband and a cheek strap in the trim colour, buckled with a rosette.
function drawBridle(ctx, dress) {
  drawStrap(ctx, [[-58, -166], [-52, -106]], dress.trim);
  drawStrap(ctx, [[34, -204], [18, -136], [-55, -136]], dress.trim);
  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = 2;
  ctx.fillStyle = dress.pattern;
  beginEllipse(ctx, 18, -136, 6, 6);
  ctx.fill();
  ctx.stroke();
}

function drawStrap(ctx, points, colour) {
  ctx.beginPath();
  for (const [x, y] of points) {
    ctx.lineTo(x, y);
  }
  ctx.lineWidth = 8;
  ctx.strokeStyle = COLOURS.black;
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

// Headgear is drawn to sit on a poll at (34, -210); it goes on a quarter larger, a little lower.
function drawHeadgear(ctx, headgear) {
  ctx.save();
  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = 2;
  ctx.translate(34, -206);
  ctx.scale(1.25, 1.25);
  ctx.translate(-34, 210);
  headgear(ctx);
  ctx.restore();
}

function drawCrown(ctx) {
  const crown = new Path2D();
  crown.moveTo(10, -212);
  crown.lineTo(8, -238);
  crown.lineTo(22, -224);
  crown.lineTo(34, -246);
  crown.lineTo(46, -224);
  crown.lineTo(60, -238);
  crown.lineTo(58, -212);
  crown.closePath();
  paint(ctx, crown, COLOURS.gold);

  // a ball on each point, then the band set with jewels
  ctx.fillStyle = COLOURS.gold;
  for (const [x, y] of [[8, -238], [34, -246], [60, -238]]) {
    beginEllipse(ctx, x, y, 4, 4);
    ctx.fill();
    ctx.stroke();
  }
  paint(ctx, rectPath(6, -220, 56, 12), COLOURS.gold);
  for (const [x, colour] of [[18, COLOURS.blue], [34, COLOURS.red], [50, COLOURS.blue]]) {
    ctx.fillStyle = colour;
    beginEllipse(ctx, x, -214, 3.5, 3.5);
    ctx.fill();
  }
}

function drawTiara(ctx) {
  const start = [4, -206];
  const peak = [34, -252];
  const end = [66, -204];
  const tiara = new Path2D();
  tiara.moveTo(...start);
  tiara.quadraticCurveTo(...peak, ...end);
  tiara.quadraticCurveTo(34, -226, ...start);
  tiara.closePath();
  paint(ctx, tiara, COLOURS.gold);

  // pearls along the top edge, and a ruby in the middle
  ctx.lineWidth = 1.5;
  ctx.fillStyle = COLOURS.white;
  for (const t of [0.15, 0.32, 0.68, 0.85]) {
    const x = alongQuadratic(t, start[0], peak[0], end[0]);
    const y = alongQuadratic(t, start[1], peak[1], end[1]);
    beginEllipse(ctx, x, y - 3, 3.5, 3.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = COLOURS.red;
  beginEllipse(ctx, 34, -230, 6, 8);
  ctx.fill();
  ctx.stroke();
}

function alongQuadratic(t, start, control, end) {
  return (1 - t) ** 2 * start + 2 * (1 - t) * t * control + t ** 2 * end;
}

function drawCap(ctx) {
  const feather = new Path2D();
  feather.moveTo(56, -226);
  feather.bezierCurveTo(90, -258, 130, -258, 166, -246);
  feather.bezierCurveTo(130, -240, 96, -232, 62, -214);
  feather.closePath();
  paint(ctx, feather, COLOURS.red);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLOURS.gold;
  ctx.beginPath();
  ctx.moveTo(60, -220);
  ctx.bezierCurveTo(94, -244, 128, -248, 160, -246);
  ctx.stroke();

  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = 2.5;
  const cap = new Path2D();
  cap.moveTo(-4, -206);
  cap.bezierCurveTo(-8, -244, 60, -256, 76, -210);
  cap.closePath();
  paint(ctx, cap, COLOURS.blue);
  paint(ctx, rectPath(-6, -214, 84, 10), COLOURS.gold);
}

// Shoulders across the middle of the card: the robe, its yoke, a row of diamonds and a ruff at the neck.
function drawRobe(ctx, dress) {
  ctx.strokeStyle = COLOURS.black;
  ctx.lineWidth = OUTLINE;
  paint(ctx, rectPath(-190, -46, 380, 48), dress.robe);
  paint(ctx, rectPath(-190, -46, 380, 10), dress.trim);
  ctx.lineWidth = 2;
  for (let x = -168; x <= 168; x += 34) {
    paint(ctx, robeDiamondPath(x), dress.pattern);
  }
  paint(ctx, ruffPath(), COLOURS.white);
}

function robeDiamondPath(x) {
  const path = new Path2D();
  path.moveTo(x, -28);
  path.lineTo(x + 7, -18);
  path.lineTo(x, -8);
  path.lineTo(x - 7, -18);
  path.closePath();
  return path;
}

function ruffPath() {
  const path = new Path2D();
  path.moveTo(48, -44);
  for (let x = 48; x < 192; x += 16) {
    path.quadraticCurveTo(x + 8, -66, x + 16, -44);
  }
  path.closePath();
  return path;
}

function headPath() {
  const path = new Path2D();
  path.moveTo(40, -40);
  path.bezierCurveTo(38, -62, 34, -74, 26, -84);
  path.bezierCurveTo(10, -98, -30, -100, -58, -106);
  path.bezierCurveTo(-72, -108, -86, -110, -86, -124);
  path.bezierCurveTo(-88, -140, -82, -150, -72, -154);
  path.bezierCurveTo(-50, -172, -24, -196, 4, -208);
  path.bezierCurveTo(24, -216, 48, -214, 62, -204);
  path.bezierCurveTo(104, -176, 140, -112, 150, -40);
  path.closePath();
  return path;
}

function manePath() {
  const path = new Path2D();
  path.moveTo(56, -214);
  path.bezierCurveTo(124, -196, 168, -126, 178, -40);
  path.lineTo(148, -40);
  path.bezierCurveTo(138, -112, 104, -176, 62, -204);
  path.closePath();
  return path;
}

function earsPath() {
  const path = new Path2D();
  for (const [x, lean] of [[8, -6], [46, 8]]) {
    path.moveTo(x, -206);
    path.quadraticCurveTo(x + lean - 6, -230, x + lean + 4, -246);
    path.quadraticCurveTo(x + lean + 22, -228, x + 22, -204);
    path.closePath();
  }
  return path;
}

function rectPath(x, y, width, height) {
  const path = new Path2D();
  path.rect(x, y, width, height);
  return path;
}

function paint(ctx, path, colour) {
  ctx.fillStyle = colour;
  ctx.fill(path);
  ctx.stroke(path);
}
