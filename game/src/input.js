// Input, mouse and keyboard: clicks on tiles and buttons, and the keys that spell.
// The game never reads a key it does not name here.

import { SIZE } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './game.js';

const MOVES = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
  KeyW: [-1, 0], KeyS: [1, 0], KeyA: [0, -1], KeyD: [0, 1],
};

/**
 * Wire the page's input to the game. `handlers` is what the game does with each action:
 * tile(cell), submit(), clear(), pause(), resume(), start(). Returns the keyboard
 * cursor's tile, so the caller can show where it is.
 */
export function createInput(renderer, game) {
  const state = game.state;

  function clickTile(event) {
    // A keyboard Space/Enter on a focused tile also fires a click (detail 0); the
    // keydown handler already does that action, so only real mouse clicks count here.
    if (event.detail === 0) return;
    const target = event.target.closest('.tile');
    if (!target) return;
    if (state.screen !== SCREEN_PLAY) return;
    const cell = { row: Number(target.dataset.row), col: Number(target.dataset.col) };
    const inPath = state.path.some((p) => p.row === cell.row && p.col === cell.col);
    if (inPath) game.shortenPath(cell);
    else game.extendPath(cell);
    // Leave no tile focused, so a later Space cannot re-press it.
    target.blur();
  }

  renderer.tileAt(0, 0).parentElement.addEventListener('click', clickTile);

  renderer.weaveButton.addEventListener('click', (event) => {
    if (event.detail === 0) return;
    if (state.screen === SCREEN_PLAY) game.submitWord();
  });
  renderer.clearButton.addEventListener('click', (event) => {
    if (event.detail === 0) return;
    if (state.screen === SCREEN_PLAY) game.clearPath();
  });
  renderer.pauseButton.addEventListener('click', (event) => {
    if (event.detail === 0) return;
    if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED;
    else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
  });

  document.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const move = MOVES[event.code];
    if (move && state.screen === SCREEN_PLAY) {
      event.preventDefault();
      state.cursor = {
        row: Math.min(SIZE - 1, Math.max(0, state.cursor.row + move[0])),
        col: Math.min(SIZE - 1, Math.max(0, state.cursor.col + move[1])),
      };
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      if (state.screen === SCREEN_PLAY) {
        const cell = { row: state.cursor.row, col: state.cursor.col };
        const inPath = state.path.some((p) => p.row === cell.row && p.col === cell.col);
        if (inPath) game.shortenPath(cell);
        else game.extendPath(cell);
      } else if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) {
        game.startRound();
      }
      return;
    }
    if (event.code === 'Enter') {
      if (state.screen === SCREEN_PLAY) game.submitWord();
      else if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) game.startRound();
      else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
      return;
    }
    if (event.code === 'Backspace' && state.screen === SCREEN_PLAY) {
      event.preventDefault();
      state.path = state.path.slice(0, -1);
      return;
    }
    if (event.code === 'Escape') {
      if (state.screen === SCREEN_PLAY) game.clearPath();
      else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
      return;
    }
    if (event.code === 'KeyP') {
      if (state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSED;
      else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_PLAY;
    }
  });
}
