// Picking up the bananas thrown around the room by pressing on them. Anyone sitting at the table may, and the server
// says who was first.

import { send } from './connection.js';
import { canSend, mySeatIndex } from './session.js';

export function setUpPicking(game, canvas) {
  const within = (x, y) => (canSend({ type: 'pickUp' }) ? game.bananaAt(x, y) : null);

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') canvas.style.cursor = !e.buttons && within(e.offsetX, e.offsetY) ? 'pointer' : '';
  });

  // It comes up at once: if the server says no, that is because someone else has already taken it.
  game.onTap((x, y) => {
    const banana = within(x, y);
    if (!banana) return false;
    send({ type: 'pickUp', banana });
    game.pickUp(mySeatIndex(), banana);
    canvas.style.cursor = '';
    return true;
  });
}
