// What every painted sign in the venue shares: the event's colours and typeface, and text that shrinks to fit its box.

export const INK = {
  magenta: '#ff1f8e', cyan: '#14d8ff', yellow: '#ffd21a', navy: '#0b1033', deep: '#1a1f5c', white: '#ffffff',
  red: '#ff3b2f', lime: '#a6ee2a', orange: '#ff8a1a', purple: '#8a3fe0',
};

export const font = (px) => `700 ${px}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;

// Draws `text` as large as will fit `width` by `height`, centred on (x, y).
export function fitText(ctx, text, x, y, width, height, fill = INK.white) {
  ctx.font = font(height);
  const measured = ctx.measureText(text).width;
  const size = Math.floor(measured > width ? (height * width) / measured : height);
  ctx.font = font(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y + size * 0.04);
  return size;
}

// Runs `repaint` once the event typeface is ready, when the page has it to load.
export function whenFontReady(repaint) {
  document.fonts?.load(font(64), 'HORSE GAMES BIG AIR 0123456789,.').then(repaint);
}

export function chevrons(ctx, x, y, width, height, step, color) {
  ctx.fillStyle = color;
  for (let at = x; at < x + width; at += step) {
    ctx.beginPath();
    ctx.moveTo(at, y);
    ctx.lineTo(at + step * 0.45, y);
    ctx.lineTo(at + step * 0.45 + height * 0.5, y + height / 2);
    ctx.lineTo(at + step * 0.45, y + height);
    ctx.lineTo(at, y + height);
    ctx.lineTo(at + height * 0.5, y + height / 2);
    ctx.closePath();
    ctx.fill();
  }
}

export function horseshoe(ctx, x, y, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.5, -Math.PI * 0.32, Math.PI * 1.32, false);
  ctx.stroke();
}
