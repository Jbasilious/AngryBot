// Keyboard and touch as the one thing ride.js wants to know: `stick` is { x, y, roll, button }. Presses that mean
// something besides are passed to `press(name)`: go, left, right, limp, again, leave, mute, and the horse's habits.

const HELD = {
  ArrowLeft: ['x', -1], KeyA: ['x', -1], ArrowRight: ['x', 1], KeyD: ['x', 1],
  ArrowUp: ['y', 1], KeyW: ['y', 1], ArrowDown: ['y', -1], KeyS: ['y', -1],
  KeyQ: ['roll', -1], KeyE: ['roll', 1],
  Space: ['button', 1], ShiftLeft: ['button', 1], ShiftRight: ['button', 1],
};
const PRESSED = {
  Space: 'go', Enter: 'again', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyX: 'limp', Escape: 'leave', KeyM: 'mute',
  Digit1: 'inject', Digit2: 'smoke', Digit3: 'malort', Digit4: 'twist',
};
const REACH = 58;      // how far a thumb slides for a full push, in pixels
const DEAD = 0.3;      // and how much of that, on either axis, is just an unsteady thumb

export function createInput({ pad, knob, button, rolls, onTouch, press }) {
  const stick = { x: 0, y: 0, roll: 0, button: false };
  const down = new Set();
  const thumb = { id: null, fromX: 0, fromY: 0, x: 0, y: 0 };
  const touched = { button: new Set(), roll: new Map() };

  function read() {
    const keys = { x: 0, y: 0, roll: 0, button: 0 };
    for (const code of down) keys[HELD[code][0]] += HELD[code][1];
    const rolled = [...touched.roll.values()].reduce((sum, way) => sum + way, 0);
    stick.x = Math.sign(keys.x) || thumb.x;
    stick.y = Math.sign(keys.y) || thumb.y;
    stick.roll = Math.sign(keys.roll + rolled);
    stick.button = keys.button > 0 || touched.button.size > 0;
  }

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    if (!HELD[code] && !PRESSED[code]) return;
    event.preventDefault();
    if (event.repeat) return;
    onTouch(false);
    if (HELD[code]) down.add(code);
    read();
    if (PRESSED[code]) press(PRESSED[code]);
  });
  addEventListener('keyup', ({ code }) => {
    down.delete(code);
    read();
  });
  addEventListener('blur', () => {
    down.clear();
    touched.button.clear();
    touched.roll.clear();
    centre();
  });
  addEventListener('pointerdown', ({ pointerType }) => onTouch(pointerType === 'touch'), true);
  addEventListener('contextmenu', (event) => event.preventDefault());

  // The stick starts wherever the thumb comes down, and follows it if it slides off the end.
  function slide({ clientX, clientY }) {
    let dx = clientX - thumb.fromX;
    let dy = clientY - thumb.fromY;
    const far = Math.hypot(dx, dy) / REACH;
    if (far > 1) {
      thumb.fromX += dx * (1 - 1 / far);
      thumb.fromY += dy * (1 - 1 / far);
      dx /= far;
      dy /= far;
    }
    thumb.x = pushed(dx / REACH);
    thumb.y = pushed(-dy / REACH);
    pad.style.setProperty('--x', `${thumb.fromX}px`);
    pad.style.setProperty('--y', `${thumb.fromY}px`);
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    read();
  }

  function pushed(amount) {
    return Math.sign(amount) * Math.min(1, Math.max(0, Math.abs(amount) - DEAD) / (0.85 - DEAD));
  }

  function centre() {
    thumb.id = null;
    thumb.x = thumb.y = 0;
    pad.classList.remove('held');
    knob.style.transform = '';
    read();
  }

  pad.addEventListener('pointerdown', (event) => {
    if (thumb.id !== null) return;
    pad.setPointerCapture(event.pointerId);
    Object.assign(thumb, { id: event.pointerId, fromX: event.clientX, fromY: event.clientY });
    pad.classList.add('held');
    slide(event);
  });
  pad.addEventListener('pointermove', (event) => {
    if (event.pointerId === thumb.id) slide(event);
  });
  const lifted = (element, done) => {
    for (const end of ['pointerup', 'pointercancel']) element.addEventListener(end, done);
  };
  lifted(pad, (event) => {
    if (event.pointerId === thumb.id) centre();
  });

  function holds(element, start, stop) {
    element.addEventListener('pointerdown', (event) => {
      element.setPointerCapture(event.pointerId);
      element.classList.add('held');
      start(event.pointerId);
      read();
    });
    lifted(element, (event) => {
      element.classList.remove('held');
      stop(event.pointerId);
      read();
    });
  }
  holds(button, (id) => touched.button.add(id), (id) => touched.button.delete(id));
  for (const roll of rolls) {
    holds(roll, (id) => touched.roll.set(id, Number(roll.dataset.roll)), (id) => touched.roll.delete(id));
  }

  return stick;
}
