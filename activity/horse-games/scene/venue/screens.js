// The two jumbotrons: one canvas, drawn again only when `show` is called, on two screens that look up the stadium
// toward the landing.

import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { INK, chevrons, fitText, whenFontReady } from './paint.js';
import { SCREEN } from './towers.js';

export function createScreens(frames, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = quality === 'high' ? 1024 : 640;
  canvas.height = Math.round((canvas.width * SCREEN.height) / SCREEN.width);
  const ctx = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
  const meshes = frames.map(({ at, yaw }) => {
    const mesh = new Mesh(new PlaneGeometry(SCREEN.width, SCREEN.height), material);
    mesh.position.set(...at(0, SCREEN.base + SCREEN.height / 2 + 0.7, 0));
    mesh.rotation.y = yaw;
    return mesh;
  });

  let shown = { title: 'HORSE GAMES', big: 'BIG AIR', small: 'WORLD CHAMPIONSHIP' };

  function draw() {
    const { width: w, height: h } = canvas;
    const unit = w / 1024;
    const sky = ctx.createLinearGradient(0, 0, w, h);
    sky.addColorStop(0, '#0b1033');
    sky.addColorStop(0.6, '#1b1f6e');
    sky.addColorStop(1, '#5a1170');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    chevrons(ctx, 0, 0, w, 36 * unit, 70 * unit, INK.magenta);
    chevrons(ctx, 0, h - 36 * unit, w, 36 * unit, 70 * unit, INK.cyan);
    fitText(ctx, shown.title ?? '', w / 2, h * 0.2, w * 0.8, h * 0.13, INK.yellow);
    ctx.shadowColor = INK.magenta;
    ctx.shadowOffsetX = ctx.shadowOffsetY = 8 * unit;
    fitText(ctx, shown.big ?? '', w / 2, h * 0.5, w * 0.9, h * 0.4);
    ctx.shadowColor = 'transparent';
    fitText(ctx, shown.small ?? '', w / 2, h * 0.79, w * 0.8, h * 0.1, INK.cyan);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += 4 * unit) ctx.fillRect(0, y, w, unit);
    texture.needsUpdate = true;
  }

  draw();
  whenFontReady(draw);

  return {
    meshes,
    show(content) {
      shown = { title: '', big: '', small: '', ...content };
      draw();
    },
  };
}
