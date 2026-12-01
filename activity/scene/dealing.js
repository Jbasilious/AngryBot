// The cards on the felt: dealt from the shoe, turned over, moved along for a split and raked to the discard rack.
// Each card is known by where it lies: 'd0' is the dealer's first card, 's2h0c1' seat 2's first hand's second card.

import { Group, MathUtils, Vector3 } from 'three';
import { DEAL } from '../tuning.js';
import { createDeck } from './cards.js';
import { cue } from './cues.js';
import { DEALER, SEATS, TABLE, handPoint, seatAngle } from './layout.js';
import { ease, tween, wait } from './tween.js';

const FACE_DOWN = Math.PI;
const SHOE_MOUTH = DEALER.shoe.clone().add(new Vector3(-0.2, 0.12, 0.22));

// `dealer` is the dealer's hooves and eyes: { act(gesture), look(point) }.
export function createDealing(scene, renderer, dealer) {
  const deck = createDeck(renderer);
  const cards = new Map(); // key → { holder, mesh, faceUp, skew }
  let spilt = 0;

  // Moves the cards to where `state` has them. Returns when each card that was dealt or turned will be
  // lying still, by key.
  function move(before, state, quick) {
    const spots = cardSpots(state);
    if (before && isSplit(before, state)) keepSplitCard(state);

    const sameRound = before?.round === state.round;
    const leaving = [...cards.keys()].filter((key) => !sameRound || !spots.has(key));
    if (leaving.length) cue('cardsSwept');
    leaving.forEach((key, n) => sweep(key, n));

    const landings = new Map();
    const fresh = [];
    for (const [key, spot] of spots) {
      const card = cards.get(key);
      if (!card) fresh.push([key, spot]);
      else if (spot.face && !card.faceUp) landings.set(key, turnOver(card, spot.face, quick));
      else slide(card, spot, quick);
    }

    const hitDelay = before?.phase === 'PLAYING' ? DEAL.tapBeforeCard : 0;
    fresh.sort(([, a], [, b]) => a.order - b.order);
    fresh.forEach(([key, spot], n) => landings.set(key, deal(key, spot, quick ? 0 : hitDelay + n * DEAL.gap, quick)));
    if (fresh.length > 2 && !quick) Promise.all(landings.values()).then(() => dealer.act('clear'));
    return landings;
  }

  // Where every card in `state` belongs. `order` is the order a dealer would deal them in.
  function cardSpots(state) {
    const spots = new Map();
    const dealerCards = state.dealer.cards;
    dealerCards.forEach((card, i) => {
      const position = DEALER.cards.clone();
      position.x += (i - (dealerCards.length - 1) / 2) * DEALER.cardStep;
      position.y += 0.004 + i * 0.004;
      spots.set(`d${i}`, { position, turn: 0, face: card.hidden ? null : card, order: i * 10 + SEATS });
    });
    state.seats.forEach((player, seat) => player?.hands.forEach((hand, h) => hand.cards.forEach((card, i) => {
      const position = handPoint(seat, h, player.hands.length, i);
      position.y += 0.004 + (h * 10 + i) * 0.004;
      spots.set(`s${seat}h${h}c${i}`, { position, turn: seatAngle(seat), face: card, order: i * 10 + SEATS - 1 - seat });
    })));
    return spots;
  }

  // A split moves the pair's second card across to start the new hand, rather than dealing it again.
  function keepSplitCard(state) {
    state.seats.forEach((player, seat) => {
      const moved = cards.get(`s${seat}h0c1`);
      if (!player || player.hands.length < 2 || cards.has(`s${seat}h1c0`) || !moved) return;
      cards.delete(`s${seat}h0c1`);
      cards.set(`s${seat}h1c0`, moved);
    });
  }

  function deal(key, spot, delay, quick) {
    const holder = new Group();
    const mesh = deck.card(spot.face);
    mesh.rotation.z = FACE_DOWN;
    holder.add(mesh);
    holder.position.copy(SHOE_MOUTH);
    holder.rotation.y = -0.7;
    holder.visible = quick;
    scene.add(holder);
    const card = { holder, mesh, faceUp: Boolean(spot.face), skew: (Math.random() * 2 - 1) * DEAL.skew };
    cards.set(key, card);

    if (!quick) {
      wait(delay).then(() => {
        holder.visible = true;
        cue('cardOut');
        dealer.act('deal');
        dealer.look(spot.position);
      });
    }
    // It slides a touch past its spot and settles back, the way a dealt card does.
    return tween({
      seconds: quick ? 0 : DEAL.flight,
      delay,
      easing: ease.back,
      update: (k) => {
        const flown = Math.min(1, k);
        holder.position.lerpVectors(SHOE_MOUTH, spot.position, k);
        holder.position.y += Math.sin(flown * Math.PI) * DEAL.arc;
        holder.rotation.y = -0.7 + (spot.turn + card.skew + 0.7) * flown;
        if (card.faceUp) mesh.rotation.z = FACE_DOWN * (1 - Math.max(0, (flown - 0.5) * 2));
      },
    }).then(() => quick || cue('cardLand'));
  }

  async function turnOver(card, face, quick) {
    deck.reveal(card.mesh, face);
    card.faceUp = true;
    if (!quick) {
      await wait(DEAL.holeCardHold);
      dealer.act('flip');
      cue('cardFlip');
    }
    const rest = card.holder.position.y;
    await tween({
      seconds: quick ? 0 : DEAL.flip,
      easing: ease.inOut,
      update: (k) => {
        card.mesh.rotation.z = FACE_DOWN * (1 - k);
        card.holder.position.y = rest + Math.sin(k * Math.PI) * 0.16;
      },
    });
  }

  // Back to its place in the hand, from wherever it lies: a card sent flying may be upside down on the floor.
  function slide(card, spot, quick) {
    const from = card.holder.position.clone();
    const fromTurn = card.holder.rotation.clone();
    if (from.distanceTo(spot.position) < 0.005) return;
    const lift = DEAL.arc * Math.min(1, Math.abs(from.y - spot.position.y)) + belowTable(from);
    tween({
      seconds: quick ? 0 : DEAL.slide,
      easing: ease.inOut,
      update: (k) => {
        overTheEdge(card.holder.position, from, spot.position, k, lift);
        turnFlat(card.holder, fromTurn, spot.turn + card.skew, k);
      },
    });
  }

  function sweep(key, n) {
    const { holder, mesh } = cards.get(key);
    cards.delete(key);
    const from = holder.position.clone();
    const fromTurn = holder.rotation.clone();
    const to = DEALER.discard.clone().setY(TABLE.height + 0.12);
    const lift = 0.12 + belowTable(from);
    tween({
      seconds: DEAL.sweep,
      delay: n * DEAL.sweepGap,
      easing: ease.inOut,
      update: (k) => {
        overTheEdge(holder.position, from, to, k, lift);
        turnFlat(holder, fromTurn, 0.5, k);
        mesh.rotation.z = Math.max(mesh.rotation.z, FACE_DOWN * Math.min(1, k * 2));
      },
    }).then(() => scene.remove(holder));
  }

  // Cards bursting out of the shoe, face down, from about `mouth`: they lie wherever they are thrown until the
  // next cards are raked in, and go to the discard rack with them.
  function spill(count, mouth) {
    return Array.from({ length: count }, () => {
      const holder = new Group();
      const mesh = deck.card(null);
      mesh.rotation.z = FACE_DOWN;
      holder.add(mesh);
      holder.position.copy(mouth).add(new Vector3().randomDirection().multiplyScalar(0.08));
      holder.rotation.y = Math.random() * Math.PI * 2;
      scene.add(holder);
      cards.set(`loose${spilt++}`, { holder, mesh, faceUp: false, skew: 0 });
      return holder;
    });
  }

  return {
    move,
    spill,
    get holders() {
      return [...cards.values()].map((card) => card.holder);
    },
  };
}

// How much higher than usual a card lying below the felt must rise to clear the table's edge.
function belowTable(from) {
  return Math.max(0, TABLE.height - from.y);
}

// Moves `position` `k` of the way from `from` to `to`, rising `lift` over the way. Off the floor, it rises
// before it moves across, so it comes up clear of the table's edge instead of through it.
export function overTheEdge(position, from, to, k, lift) {
  const across = from.y < TABLE.height ? k * k : k;
  position.lerpVectors(from, to, across);
  position.y = MathUtils.lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * lift;
}

// Turns a card's holder from `from` to lie flat at `turn`, `k` of the way.
function turnFlat(holder, from, turn, k) {
  holder.rotation.set(shortest(from.x) * (1 - k), from.y + shortest(turn - from.y) * k, shortest(from.z) * (1 - k));
}

function shortest(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function isSplit(before, state) {
  return state.seats.some((player, seat) => player && before.seats[seat] && player.hands.length > before.seats[seat].hands.length);
}
