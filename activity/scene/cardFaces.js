// The face of a card: a corner index at each end, then its pips, its ace or its court picture.

import { INK, SHEET, STOCK, SUIT_SHAPES, beginEllipse, blankSheet, drawSuit, inkFor } from './cardPrint.js';
import { drawCourt } from './courtCards.js';

// Times, not Georgia: Georgia's old-style figures drop the 3, 4, 5, 7 and 9 below the line.
const INDEX = { x: 54, top: 20, maxWidth: 90, pipGap: 16, pipSize: 54, font: 'bold 150px "Times New Roman", Times, serif' };
const PIPS = { left: 130, middle: 192, right: 254, top: 80, bottom: 458, size: 56 };
const ACE_SIZE = 150;
const SEAL = { ring: 104, innerRing: 97, beadRing: 110, beads: 36 };
const MOTTO = { text: 'BANANA BLACKJACK', y: 142, font: '600 15px "Times New Roman", Times, serif' };

// Pips by column, each at a fraction of the way from the top row (0) to the bottom row (1).
// `sides` puts a pip in both outer columns. Pips below halfway are printed upside down.
const PIP_LAYOUTS = {
  2: { sides: [], middle: [0, 1] },
  3: { sides: [], middle: [0, 1 / 2, 1] },
  4: { sides: [0, 1], middle: [] },
  5: { sides: [0, 1], middle: [1 / 2] },
  6: { sides: [0, 1 / 2, 1], middle: [] },
  7: { sides: [0, 1 / 2, 1], middle: [1 / 4] },
  8: { sides: [0, 1 / 2, 1], middle: [1 / 4, 3 / 4] },
  9: { sides: [0, 1 / 3, 2 / 3, 1], middle: [1 / 2] },
  10: { sides: [0, 1 / 3, 2 / 3, 1], middle: [1 / 6, 5 / 6] },
};

export function paintFace(rank, suit) {
  const { canvas, ctx } = blankSheet();
  ctx.fillStyle = inkFor(suit);
  drawIndex(ctx, rank, suit);
  ctx.save();
  ctx.translate(SHEET.width, SHEET.height);
  ctx.rotate(Math.PI);
  drawIndex(ctx, rank, suit);
  ctx.restore();

  if (rank === 'A' && suit === 'S') drawAceOfSpades(ctx);
  else if (rank === 'A') drawSuit(ctx, suit, SHEET.width / 2, SHEET.height / 2, ACE_SIZE);
  else if (PIP_LAYOUTS[rank]) drawPips(ctx, PIP_LAYOUTS[rank], suit);
  else drawCourt(ctx, rank, suit);
  return canvas;
}

// The rank, squeezed to fit if it is a 10, with a small suit under it.
function drawIndex(ctx, rank, suit) {
  ctx.font = INDEX.font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const capHeight = ctx.measureText('K').actualBoundingBoxAscent;
  const squeeze = Math.min(1, INDEX.maxWidth / ctx.measureText(rank).width);
  const baseline = INDEX.top + capHeight;
  ctx.save();
  ctx.translate(INDEX.x, baseline);
  ctx.scale(squeeze, 1);
  ctx.fillText(rank, 0, 0);
  ctx.restore();
  drawSuit(ctx, suit, INDEX.x, baseline + INDEX.pipGap + INDEX.pipSize / 2, INDEX.pipSize);
}

function drawPips(ctx, layout, suit) {
  for (const row of layout.sides) {
    drawPip(ctx, suit, PIPS.left, row);
    drawPip(ctx, suit, PIPS.right, row);
  }
  for (const row of layout.middle) {
    drawPip(ctx, suit, PIPS.middle, row);
  }
}

function drawPip(ctx, suit, x, row) {
  const y = PIPS.top + row * (PIPS.bottom - PIPS.top);
  drawSuit(ctx, suit, x, y, PIPS.size, row > 0.5);
}

// A big spade inlaid with a white line, in a beaded seal between two flourishes, over the name of the game.
function drawAceOfSpades(ctx) {
  ctx.save();
  ctx.translate(SHEET.width / 2, SHEET.height / 2);
  ctx.strokeStyle = INK.black;
  ctx.fillStyle = INK.black;
  drawSeal(ctx);
  drawFlourish(ctx, -1);
  drawFlourish(ctx, 1);
  drawSuit(ctx, 'S', 0, -6, ACE_SIZE);
  drawInlay(ctx);
  drawMotto(ctx);
  ctx.restore();
}

function drawSeal(ctx) {
  ctx.lineWidth = 2;
  beginEllipse(ctx, 0, 0, SEAL.ring, SEAL.ring);
  ctx.stroke();
  ctx.lineWidth = 1;
  beginEllipse(ctx, 0, 0, SEAL.innerRing, SEAL.innerRing);
  ctx.stroke();
  for (let i = 0; i < SEAL.beads; i++) {
    const angle = (i / SEAL.beads) * Math.PI * 2;
    beginEllipse(ctx, Math.cos(angle) * SEAL.beadRing, Math.sin(angle) * SEAL.beadRing, 2.2, 2.2);
    ctx.fill();
  }
}

// A scroll curling up from under the spade, on the left (-1) or right (1).
function drawFlourish(ctx, side) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(10, 66);
  ctx.bezierCurveTo(40, 80, 70, 60, 72, 30);
  ctx.bezierCurveTo(74, 8, 54, 0, 46, 14);
  ctx.bezierCurveTo(40, 24, 52, 32, 58, 24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 76);
  ctx.bezierCurveTo(50, 96, 84, 80, 88, 52);
  ctx.stroke();
  ctx.restore();
}

function drawInlay(ctx) {
  const size = 118;
  ctx.save();
  ctx.translate(0, -10);
  ctx.scale(size, size);
  ctx.lineWidth = 1.6 / size;
  ctx.strokeStyle = STOCK;
  ctx.stroke(SUIT_SHAPES.S);
  ctx.restore();
}

function drawMotto(ctx) {
  ctx.font = MOTTO.font;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '3px';
  ctx.fillText(MOTTO.text, 0, MOTTO.y);
}
