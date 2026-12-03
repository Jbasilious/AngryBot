// One canvas holding every banner, sponsor board and spectator sign of the venue, so that all of them share a
// texture and a draw call. `rect(name)` says which part of it a panel should show.

import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { INK, chevrons, fitText, font, horseshoe, whenFontReady } from './paint.js';
import charlesScout from '../../../posters/1.png?url';

const GUTTER = 4;
const FACE = { x: 154, y: 134, w: 108, h: 112 };
const FACES_ACROSS = 9;

// The text of the cards in activity/posters, word for word, typos included.
const CARD_TEXT = [
  ['With Snowboard merit badge in hand, the Charles Scout way,', INK.white, INK.navy, INK.red],
  ['proving that the power of preparedness can conquer any ~~duel~~ hill', INK.white, INK.navy, INK.red],
  ['Öp de zwarte lijst van uw lokale Starbucks!', INK.lime, INK.navy, INK.purple],
  ['Oh no!!! You slipped on a banana and ended up with an anal rail gun balls deep in ya.', INK.orange, INK.navy, INK.white],
  ['Hurry and get to the E.R. before you cant snobort anymore.', INK.orange, INK.navy, INK.white],
  ['Real life depiction of this discord cult.', INK.purple, INK.white, INK.lime],
  ['Here you can see the Conjunktion of the Junk event before TT taking place', INK.purple, INK.white, INK.lime],
  ['Look how sad he is. Results of gooning too hard and now his rectum prolapsed.', INK.magenta, INK.white, INK.yellow],
  ['Ouch, owie owie, ouchie-daisies.', INK.magenta, INK.white, INK.yellow],
  ['Rectum hort, no more goblinmode on the slopes.', INK.magenta, INK.white, INK.yellow],
  ['this gorb is just fuckjng retarded or something...', INK.deep, INK.cyan, INK.white],
  ['something is seriously wrong with this gorb...', INK.deep, INK.cyan, INK.white],
  ['Move to queenstown and this could be you.', INK.yellow, INK.navy, INK.magenta],
  ["He's got his stirrups on and he's here to perform the bush check.", INK.red, INK.white, INK.navy],
];

const FACE_BOARD = CARD_TEXT.length;

const SIGNS = [
  'SEND IT, STALLION', 'NEIGH BIG DEAL', 'MANE EVENT', 'GIDDY UP', 'HAY!', '10/10',
  'HOOF HEARTED', 'WE CAME TO GRAZE', 'MY OTHER RIDE IS ME', 'HORSE POWER', 'FOAL FOR IT', 'OATS OR NOTHING',
];
const SIGN_COLOURS = [INK.white, INK.yellow, '#ffd6ec', '#c8f3ff', INK.white, '#d8ffb0'];

const SHAPES = [
  ['banner', 1280, 426], ['bigAir', 640, 160], ['arch', 1280, 214], ['judges', 640, 160],
  ...CARD_TEXT.map((_, i) => [`sponsor${i}`, 1000, 115]),
  ...SIGNS.map((name, i) => [`sign${i}`, 320, 200]),
  [`sponsor${FACE_BOARD}`, 1000, 115],
];

export const SPONSOR_COUNT = FACE_BOARD + 1;
export const SIGN_COUNT = SIGNS.length;

export function createAtlas(renderer, quality) {
  const size = quality === 'high' ? 2048 : 1024;
  const scale = size / 2048;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cells = shelve(scale);
  const card = new Image();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.minFilter = LinearMipmapLinearFilter;

  function paint() {
    ctx.fillStyle = INK.navy;
    ctx.fillRect(0, 0, size, size);
    for (const [name, cell] of Object.entries(cells)) {
      ctx.save();
      ctx.translate(cell.x, cell.y);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.rect(0, 0, cell.w / scale, cell.h / scale);
      ctx.clip();
      PAINTERS[name.replace(/\d+$/, '')](ctx, cell.w / scale, cell.h / scale, Number(name.match(/\d+$/)?.[0]), card);
      ctx.restore();
    }
    texture.needsUpdate = true;
  }

  paint();
  whenFontReady(paint);
  card.addEventListener('load', paint);
  card.src = charlesScout;

  const pad = 3;
  return {
    texture,
    rect(name) {
      const { x, y, w, h } = cells[name];
      return [(x + pad) / size, 1 - (y + h - pad) / size, (x + w - pad) / size, 1 - (y + pad) / size];
    },
  };
}

function shelve(scale) {
  const cells = {};
  let x = 0;
  let y = 0;
  let row = 0;
  const limit = 2048 * scale - GUTTER;
  for (const [name, width, height] of SHAPES) {
    const w = width * scale;
    const h = height * scale;
    if (x + w > limit) {
      x = 0;
      y += row + GUTTER;
      row = 0;
    }
    cells[name] = { x, y, w, h };
    x += w + GUTTER;
    row = Math.max(row, h);
  }
  return cells;
}

const PAINTERS = {
  banner(ctx, w, h) {
    const sky = ctx.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, INK.navy);
    sky.addColorStop(0.55, INK.deep);
    sky.addColorStop(1, '#55105f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    chevrons(ctx, 0, 0, w, 38, 64, INK.magenta);
    chevrons(ctx, 0, h - 38, w, 38, 64, INK.cyan);
    ctx.fillStyle = INK.yellow;
    ctx.fillRect(0, 44, w, 6);
    ctx.fillRect(0, h - 50, w, 6);
    horseshoe(ctx, 120, h / 2, 170, INK.yellow);
    horseshoe(ctx, w - 120, h / 2, 170, INK.yellow);
    ctx.shadowColor = INK.magenta;
    ctx.shadowOffsetX = 9;
    ctx.shadowOffsetY = 9;
    fitText(ctx, 'HORSE GAMES', w / 2, h / 2 - 12, w * 0.58, 260);
    ctx.shadowColor = 'transparent';
    fitText(ctx, 'BIG AIR   WORLD CHAMPIONSHIP', w / 2, h - 82, w * 0.5, 44, INK.cyan);
  },
  arch(ctx, w, h) {
    ctx.fillStyle = INK.magenta;
    ctx.fillRect(0, 0, w, h);
    chevrons(ctx, 0, 0, w, 24, 48, INK.yellow);
    chevrons(ctx, 0, h - 24, w, 24, 48, INK.yellow);
    fitText(ctx, 'HORSE GAMES', w / 2, h / 2, w * 0.6, h - 70);
  },
  bigAir(ctx, w, h) {
    ctx.fillStyle = INK.yellow;
    ctx.fillRect(0, 0, w, h);
    chevrons(ctx, 0, 0, w, 20, 40, INK.navy);
    chevrons(ctx, 0, h - 20, w, 20, 40, INK.navy);
    fitText(ctx, 'BIG AIR', w / 2, h / 2, w * 0.8, h - 50, INK.navy);
  },
  judges(ctx, w, h) {
    ctx.fillStyle = INK.navy;
    ctx.fillRect(0, 0, w, h);
    chevrons(ctx, 0, 0, w, 20, 40, INK.cyan);
    chevrons(ctx, 0, h - 20, w, 20, 40, INK.cyan);
    fitText(ctx, 'JUDGES', w / 2, h / 2, w * 0.8, h - 50, INK.white);
  },
  sponsor(ctx, w, h, i, card) {
    if (i === FACE_BOARD) {
      const across = w / FACES_ACROSS;
      for (let n = 0; n < FACES_ACROSS; n++) ctx.drawImage(card, FACE.x, FACE.y, FACE.w, FACE.h, n * across, 0, across, h);
      return;
    }
    const [text, background, ink, accent] = CARD_TEXT[i];
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, h - 8, w, 8);
    const { lines, size } = largestOnOneOrTwoLines(ctx, text, w - 40, h - 20);
    lines.forEach((line, n) => fitText(ctx, line, w / 2, h / 2 + (n - (lines.length - 1) / 2) * size, w - 40, size, ink));
  },
  sign(ctx, w, h, i) {
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = SIGN_COLOURS[i % SIGN_COLOURS.length];
    ctx.fillRect(12, 12, w - 24, h - 24);
    const words = SIGNS[i].split(' ');
    const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [SIGNS[i]];
    const room = (h - 50) / lines.length;
    lines.forEach((line, n) => fitText(ctx, line, w / 2, 25 + room * (n + 0.5), w - 50, Math.min(room, 110), i % 2 ? INK.magenta : INK.navy));
  },
};

function largestOnOneOrTwoLines(ctx, text, width, height) {
  ctx.font = font(100);
  const words = text.split(' ');
  const layouts = words.map((_, n) => [words.slice(0, n).join(' '), words.slice(n).join(' ')].filter(Boolean));
  return layouts
    .map((lines) => {
      const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
      return { lines, widest, size: Math.floor(Math.min((100 * width) / widest, height / lines.length, height * 0.8)) };
    })
    .sort((a, b) => b.size - a.size || a.widest - b.widest)[0];
}
