// The back of every card: a red lattice inside a white border, a rosette in each corner, and two crossed
// bananas in an oval medallion in the middle.

import { SHEET, STOCK, beginEllipse, blankSheet } from './cardPrint.js';

const RED = '#9c1a21';
const BORDER = 22;
const RULES = [{ inset: 7, width: 2, radius: 6 }, { inset: 11, width: 1, radius: 4 }];
const LATTICE = { step: 16, line: 'rgba(247, 243, 234, 0.7)', dot: 'rgba(247, 243, 234, 0.8)' };
const ROSETTE = { inset: 48, radius: 18 };
const MEDALLION = { radiusX: 84, radiusY: 114, rule: 8, beads: 48 };
const BANANA = { size: 168, tilt: 0.95 };

const BANANA_SHAPE = bananaPath();

export function paintBack() {
  const { canvas, ctx } = blankSheet();
  ctx.fillStyle = RED;
  beginInsetRect(ctx, BORDER, 10);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawLattice(ctx);
  ctx.restore();

  ctx.strokeStyle = STOCK;
  for (const rule of RULES) {
    ctx.lineWidth = rule.width;
    beginInsetRect(ctx, BORDER + rule.inset, rule.radius);
    ctx.stroke();
  }

  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.save();
    ctx.translate(SHEET.width / 2, SHEET.height / 2);
    ctx.scale(sx, sy);
    drawRosette(ctx);
    ctx.restore();
  }
  drawMedallion(ctx);
  return canvas;
}

function beginInsetRect(ctx, inset, radius) {
  ctx.beginPath();
  ctx.roundRect(inset, inset, SHEET.width - inset * 2, SHEET.height - inset * 2, radius);
}

// Diagonal lines both ways, with a dot in the middle of every diamond.
function drawLattice(ctx) {
  const { width, height } = SHEET;
  ctx.strokeStyle = LATTICE.line;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -height; x < width + height; x += LATTICE.step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + height, height);
    ctx.moveTo(x, 0);
    ctx.lineTo(x - height, height);
  }
  ctx.stroke();

  ctx.fillStyle = LATTICE.dot;
  for (let row = 0; row * LATTICE.step < height; row++) {
    const y = row * LATTICE.step + LATTICE.step / 2;
    for (let x = (row % 2) * LATTICE.step / 2; x < width; x += LATTICE.step) {
      beginEllipse(ctx, x, y, 1.6, 1.6);
      ctx.fill();
    }
  }
}

// A four-petalled rosette in a ringed red disc, drawn for the bottom-right corner about the card's middle.
function drawRosette(ctx) {
  ctx.translate(SHEET.width / 2 - ROSETTE.inset, SHEET.height / 2 - ROSETTE.inset);
  ctx.fillStyle = RED;
  beginEllipse(ctx, 0, 0, ROSETTE.radius, ROSETTE.radius);
  ctx.fill();
  ctx.strokeStyle = STOCK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = STOCK;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(6, -8, 0, -14);
    ctx.quadraticCurveTo(-6, -8, 0, -3);
    ctx.fill();
  }
  beginEllipse(ctx, 0, 0, 2, 2);
  ctx.fill();
}

// A red oval ringed in white and beaded, two bananas crossed in it, and a knot where they cross.
function drawMedallion(ctx) {
  const { radiusX, radiusY, rule, beads } = MEDALLION;
  ctx.save();
  ctx.translate(SHEET.width / 2, SHEET.height / 2);
  ctx.fillStyle = RED;
  beginEllipse(ctx, 0, 0, radiusX, radiusY);
  ctx.fill();
  ctx.strokeStyle = STOCK;
  ctx.lineWidth = 3;
  beginEllipse(ctx, 0, 0, radiusX - rule, radiusY - rule);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  beginEllipse(ctx, 0, 0, radiusX, radiusY);
  ctx.stroke();
  ctx.fillStyle = STOCK;
  for (let i = 0; i < beads; i++) {
    const angle = (i / beads) * Math.PI * 2;
    beginEllipse(ctx, Math.cos(angle) * (radiusX - rule / 2), Math.sin(angle) * (radiusY - rule / 2), 1.5, 1.5);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(BANANA.tilt);
    drawBanana(ctx);
    ctx.restore();
  }
  ctx.fillStyle = STOCK;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  beginEllipse(ctx, 0, 0, 10, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBanana(ctx) {
  ctx.scale(BANANA.size, BANANA.size);
  ctx.fillStyle = STOCK;
  ctx.fill(BANANA_SHAPE);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.4 / BANANA.size;
  ctx.stroke(BANANA_SHAPE);
  // the ridge along its length
  ctx.lineWidth = 1.2 / BANANA.size;
  ctx.beginPath();
  ctx.moveTo(-0.36, 0.01);
  ctx.bezierCurveTo(-0.2, 0.15, 0.2, 0.15, 0.44, -0.06);
  ctx.stroke();
}

// Unit-sized, lying along x, curving down toward +y, with its stalk at -x.
function bananaPath() {
  const path = new Path2D();
  path.moveTo(-0.42, -0.02);
  path.bezierCurveTo(-0.25, 0.26, 0.25, 0.26, 0.46, -0.06);
  path.lineTo(0.5, -0.11);
  path.bezierCurveTo(0.25, 0, -0.25, 0, -0.42, -0.1);
  path.closePath();
  path.moveTo(-0.42, -0.08);
  path.lineTo(-0.53, -0.1);
  path.lineTo(-0.53, -0.05);
  path.lineTo(-0.42, -0.04);
  path.closePath();
  return path;
}
