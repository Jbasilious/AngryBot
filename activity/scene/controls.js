// The player moving the camera. Drag to turn round the table; drag with the right or middle button, with
// Shift held, or with two fingers to slide across the room; wheel or pinch to zoom. Arrow keys slide, and
// turn with Shift; + and - zoom. A double click or tap, or Home, goes back to the shot the camera chose.
// Only a press on the canvas itself moves the camera: the buttons above it keep their own presses.

import { CAMERA } from '../tuning.js';
import { calm } from './tween.js';

// By the key's place on the keyboard, not what it types, so that letting go of Shift first still lets go.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const ZOOMS = { Equal: -1, NumpadAdd: -1, Minus: 1, NumpadSubtract: 1 };

// `view` has turn(dx, dy), slide(dx, dy), zoom(factor, x, y), hold(holding), goHome() and tap(x, y), which returns
// whether the tap was on something, and so is no part of a double tap.
export function createControls(canvas, view) {
  canvas.style.touchAction = 'none';
  const pointers = new Map(); // pointer id -> where it was last in the window
  const keys = new Set();
  const glide = { move: null, dx: 0, dy: 0 }; // pixels a second, carried on after a drag is let go
  let move = null; // view.turn or view.slide, for the drag under way
  let dragging = false;
  let movedAt = 0;
  let pinch = null; // { x, y, spread }: the middle of two fingers and how far apart they are
  let lastTap = { at: -Infinity, x: 0, y: 0 };
  let shifted = false;

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stopGliding();
    movedAt = event.timeStamp;
    if (pointers.size === 1) {
      move = event.button === 0 && !event.shiftKey ? view.turn : view.slide;
      dragging = false;
      view.hold(true);
    } else {
      pinch = fingers();
      dragging = true;
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!dragging && Math.hypot(dx, dy) < CAMERA.tapSlop) return;
    dragging = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pinch) {
      pinchTo(fingers());
    } else {
      move(dx, dy);
      const seconds = Math.max((event.timeStamp - movedAt) / 1000, 1 / 240);
      glide.dx = (glide.dx + dx / seconds) / 2;
      glide.dy = (glide.dy + dy / seconds) / 2;
      movedAt = event.timeStamp;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!pointers.has(event.pointerId)) return;
    if (!dragging && move === view.turn) tap(event);
    letGo(event);
  });
  canvas.addEventListener('pointercancel', letGo);

  function letGo(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size === 1) {
      pinch = null;
      move = view.turn;
    } else if (!pointers.size) {
      view.hold(false);
      const stillMoving = event.timeStamp - movedAt < CAMERA.flingWithin * 1000;
      if (dragging && stillMoving && !calm) {
        const slower = Math.min(1, CAMERA.flingSpeed / Math.hypot(glide.dx, glide.dy));
        glide.dx *= slower;
        glide.dy *= slower;
        glide.move = move;
      }
    }
  }

  function stopGliding() {
    glide.move = null;
    glide.dx = glide.dy = 0;
  }

  function tap(event) {
    const { left, top } = canvas.getBoundingClientRect();
    if (view.tap(event.clientX - left, event.clientY - top)) {
      lastTap = { at: -Infinity, x: 0, y: 0 };
      return;
    }
    const twice = event.timeStamp - lastTap.at < CAMERA.doubleTap * 1000 &&
      Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < CAMERA.tapSlop * 2;
    lastTap = twice ? { at: -Infinity, x: 0, y: 0 } : { at: event.timeStamp, x: event.clientX, y: event.clientY };
    if (twice) view.goHome();
  }

  function fingers() {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  // Two fingers slide the room with their middle, and zoom by how far they spread, toward that middle.
  function pinchTo(now) {
    view.slide(now.x - pinch.x, now.y - pinch.y);
    zoomToward(pinch.spread / now.spread, now.x, now.y);
    pinch = now;
  }

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode ? CAMERA.wheelLine : 1);
    zoomToward(Math.exp(pixels * CAMERA.wheelZoom), event.clientX, event.clientY);
  }, { passive: false });

  function zoomToward(factor, x, y) {
    const { left, top } = canvas.getBoundingClientRect();
    view.zoom(factor, x - left, y - top);
  }

  addEventListener('keydown', (event) => {
    shifted = event.shiftKey;
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input')) return;
    const key = event.code;
    if (key === 'Home') {
      event.preventDefault();
      view.goHome();
    } else if (key in ARROWS || key in ZOOMS) {
      event.preventDefault();
      keys.add(key);
    }
  });
  addEventListener('keyup', (event) => {
    shifted = event.shiftKey;
    keys.delete(event.code);
  });
  addEventListener('blur', () => keys.clear());

  return {
    update(dt) {
      for (const key of keys) {
        if (key in ZOOMS) {
          view.zoom(Math.exp(ZOOMS[key] * CAMERA.keyZoom * dt));
        } else {
          const [across, up] = ARROWS[key];
          const pixels = -CAMERA.keySpeed * dt;
          (shifted ? view.turn : view.slide)(across * pixels, up * pixels);
        }
      }
      if (!glide.move) return;
      glide.move(glide.dx * dt, glide.dy * dt);
      const fade = Math.exp(-CAMERA.coast * dt);
      glide.dx *= fade;
      glide.dy *= fade;
      if (Math.hypot(glide.dx, glide.dy) < 1) stopGliding();
    },
    stop() {
      stopGliding();
      keys.clear();
    },
  };
}
