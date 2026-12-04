// Waits for the lettering, which is painted on to bibs and banners, and then starts the game.

const LETTERING = ['600 20px', '700 20px', 'italic 800 20px'];

Promise.all(LETTERING.map((font) => document.fonts.load(`${font} "Barlow Condensed"`)))
  .catch(console.warn)
  .then(() => import('./game.js'))
  .catch((problem) => {
    console.error(problem);
    document.querySelector('#problem').hidden = false;
  });
