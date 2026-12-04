// The horses to ride as: blackjack's own, in the coats, ski pants and boots they wear at the table, with what they and
// their boards need for the hill. `art` picks the board's graphic (see board.js).

import { PLAYER_LOOKS } from '../../scene/coats.js';

const [BAY, GREY, CHESTNUT, BLACK, PALOMINO, PINTO] = PLAYER_LOOKS;

export const LOOKS = [
  {
    ...BAY, name: 'Full Send', number: '23',
    laces: '#f0502a', helmet: '#14161d', strap: '#f4f2ec', lens: ['#ff7a1f', '#ff2f6e', '#5a2bd8'],
    board: ['#101426', '#ff5a1f', '#ffd23e', '#f6f1e4'], art: 'sun',
  },
  {
    ...PALOMINO, name: 'Hay Fever', number: '07',
    laces: '#1fb5a2', helmet: '#f4efe2', strap: '#1a1d26', lens: ['#3ef0c8', '#1f8dff', '#3424c9'],
    board: ['#0c3a40', '#2be0c4', '#ffe36b', '#f7fbf2'], art: 'bolt',
  },
  {
    ...BLACK, name: 'Night Mare', number: '13',
    laces: '#d8ff3e', helmet: '#e2207f', strap: '#d8ff3e', lens: ['#d8ff3e', '#35d05e', '#0b6c86'],
    board: ['#1c0b18', '#ff3d9a', '#d8ff3e', '#ffeaf5'], art: 'hoof',
  },
  {
    ...GREY, name: 'Oat Couture', number: '88',
    laces: '#2a7fd4', helmet: '#e8e6ea', strap: '#e23b74', lens: ['#ff8fc1', '#b05cff', '#3f6bff'],
    board: ['#10233f', '#3f9bff', '#ff8fc1', '#f4f8ff'], art: 'sun',
  },
  {
    ...PINTO, name: 'Gallop Poll', number: '99',
    laces: '#f2c418', helmet: '#f2c418', strap: '#5b2aa0', lens: ['#ffd23e', '#ff7a1f', '#c9202a'],
    board: ['#22103f', '#9a5cff', '#ffd83e', '#f7f2ff'], art: 'bolt',
  },
  {
    ...CHESTNUT, name: 'Mane Event', number: '42',
    laces: '#f2c919', helmet: '#1a56c4', strap: '#f4f2ec', lens: ['#8ff7ff', '#2f9dff', '#1b3fd0'],
    board: ['#0f2450', '#2f7dff', '#ffd83e', '#f4f7ff'], art: 'hoof',
  },
];
