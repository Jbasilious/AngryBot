// The first thing the activity loads. A link from the bot says which game it is for; opened from Discord's own app
// launcher it asks. Outside Discord it goes straight to blackjack, and `?menu` shows the question.

import './launcher.css';

const params = new URLSearchParams(location.search);
const games = document.querySelector('#games');
const horseGames = document.querySelector('#play-horse-games');

// Discord's SDK takes whichever page sent it here to be Discord, so the link is marked to send no referrer.
horseGames.href = `./horse-games.html${location.search}`;

function playBlackjack() {
  games.remove();
  import('./main.js');
}

document.querySelector('#play-blackjack').addEventListener('click', playBlackjack);
if (params.get('custom_id') === 'horse-games') horseGames.click();
else if (params.has('frame_id') || params.has('menu')) games.hidden = false;
else playBlackjack();
