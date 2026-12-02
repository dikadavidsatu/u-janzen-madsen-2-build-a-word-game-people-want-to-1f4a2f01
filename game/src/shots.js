// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh board for a fixed number of steps, steered by a simple
// autopilot (find a word on the board, weave it, repeat), so the frame is what a short
// game really looks like and the same seed always gives the same frame.

import { findWordPath } from './board.js';
import { EVENT_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './game.js';

const STEP = 1 / 60;
const PLAY_WORDS = 2;

/** Weave up to `count` words with the autopilot, then leave the game as it stands. */
function autopilot(game, count) {
  const state = game.state;
  for (let n = 0; n < count; n += 1) {
    const found = findWordPath(state.grid, state.woven);
    if (found === null) return false;
    for (const cell of found.path) game.extendPath(cell);
    game.submitWord();
  }
  return true;
}

/**
 * Set the game to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, game) {
  const state = game.state;
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  game.startRound();
  autopilot(game, PLAY_WORDS);
  if (name === 'end') {
    // Weave a few more words, then let the clock run out for real.
    autopilot(game, 3);
    state.timeLeft = 1;
    for (let step = 0; step < 600; step += 1) {
      if (game.step(STEP) & EVENT_OVER) break;
    }
    if (state.screen !== SCREEN_OVER) game.endRound();
    return { screen: SCREEN_OVER };
  }
  // Play scene: a word half-spelled, so the frame shows the path, the word bar and
  // the feedback of the words already woven.
  const found = findWordPath(state.grid, state.woven);
  if (found !== null) {
    for (const cell of found.path.slice(0, 3)) game.extendPath(cell);
  }
  return { screen: SCREEN_PLAY };
}
