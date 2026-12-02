// Boot and the one loop: input is read as it arrives, the clock advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the board. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { createGame, EVENT_OVER, SCREEN_PLAY } from './game.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const app = document.getElementById('app');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(app, game);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      announce(scene.screen === 'over'
        ? `Game over. Score ${game.state.score}.`
        : scene.screen === 'play'
          ? `Playing. Score ${game.state.score}.`
          : 'Letterloom. Press Enter or click to start.');
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput(renderer, game);
  let last = performance.now();
  let accumulator = 0;
  let announcedOver = false;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      const events = game.step(STEP);
      accumulator -= STEP;
      if (events & EVENT_OVER) {
        game.endRound();
        announce(`Time's up! Score ${game.state.score}. ${game.state.wordsWoven} words woven.`);
        announcedOver = true;
      }
    }
    if (game.state.screen === SCREEN_PLAY) announcedOver = false;
    renderer.draw();
    void announcedOver;
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state.screen === SCREEN_PLAY) {
      game.state.screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Letterloom. Press Enter or click Start to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
