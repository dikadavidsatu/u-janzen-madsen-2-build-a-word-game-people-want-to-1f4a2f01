// The game's rules and state, with no drawing and no browser in it: the board, the path
// being spelled, the clock, the score and the screens. step() advances one fixed slice
// of time and returns what happened as flags, so the caller can react without the game
// knowing about screens or sound.

import {
  BEST_KEY, COMBO_AT, COMBO_BONUS, GRADES, MIN_WORD, POINTS_PER_LETTER,
  RARE_BONUS, RARE_LETTERS, TIME_BONUS, TIME_MAX, TIME_START,
} from './config.js';
import { canExtend, createBoard, findWordPath, weave, wordOf } from './board.js';
import { WORD_SET } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A weave happened (a word was accepted) — the caller repaints and announces it. */
export const EVENT_WEAVE = 1;
/** The clock ran out — the round is over. */
export const EVENT_OVER = 2;

export function gradeFor(score) {
  let grade = GRADES[0][1];
  for (const [at, name] of GRADES) if (score >= at) grade = name;
  return grade;
}

/** Points a word earns, before the combo bonus: length plus rare letters. */
export function pointsFor(word) {
  let points = word.length * POINTS_PER_LETTER;
  for (const letter of word) if (RARE_LETTERS.has(letter)) points += RARE_BONUS;
  return points;
}

export function createGame(random) {
  const state = {
    screen: SCREEN_TITLE,
    grid: createBoard(random),
    path: [],
    cursor: { row: 2, col: 2 },
    score: 0,
    combo: 0,
    bestCombo: 0,
    wordsWoven: 0,
    bestWord: '',
    bestWordPoints: 0,
    found: [],
    woven: new Set(),
    timeLeft: TIME_START,
    message: '',
    messageKind: '',
    weaveLine: null,
    best: 0,
  };

  function reset() {
    state.grid = createBoard(random);
    state.path = [];
    state.cursor = { row: 2, col: 2 };
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.wordsWoven = 0;
    state.bestWord = '';
    state.bestWordPoints = 0;
    state.found = [];
    state.woven = new Set();
    state.timeLeft = TIME_START;
    state.message = 'Weave a word of 3 letters or more to begin.';
    state.messageKind = '';
    state.weaveLine = null;
  }

  function currentWord() {
    return wordOf(state.grid, state.path);
  }

  /** Add `cell` to the path being spelled, when the rules allow it. */
  function extendPath(cell) {
    if (canExtend(state.path, cell)) {
      state.path.push({ row: cell.row, col: cell.col });
      state.cursor = { row: cell.row, col: cell.col };
      return true;
    }
    return false;
  }

  /** Tap a tile already in the path: keep the path up to that tile, drop the rest. */
  function shortenPath(cell) {
    const index = state.path.findIndex((p) => p.row === cell.row && p.col === cell.col);
    if (index === -1) return false;
    state.path = state.path.slice(0, index + 1);
    state.cursor = { row: cell.row, col: cell.col };
    return true;
  }

  function clearPath() {
    state.path = [];
  }

  /**
   * Weave the word on the path. A word shorter than MIN_WORD, one not in the word
   * list, or one already woven this round is refused with a message and breaks the
   * combo; a good word scores, adds time, and shifts the loom.
   */
  function submitWord() {
    const word = currentWord();
    if (state.path.length === 0) return { ok: false, reason: 'empty' };
    if (word.length < MIN_WORD) {
      state.combo = 0;
      state.message = `"${word}" is too short — weave at least ${MIN_WORD} letters.`;
      state.messageKind = 'bad';
      clearPath();
      return { ok: false, reason: 'short' };
    }
    if (!WORD_SET.has(word)) {
      state.combo = 0;
      state.message = `"${word}" is not in the loom's word list.`;
      state.messageKind = 'bad';
      clearPath();
      return { ok: false, reason: 'unknown' };
    }
    if (state.woven.has(word)) {
      state.combo = 0;
      state.message = `"${word}" is already woven — find a new word.`;
      state.messageKind = 'bad';
      clearPath();
      return { ok: false, reason: 'repeat' };
    }
    const points = pointsFor(word);
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    let earned = points;
    let comboNote = '';
    if (state.combo >= COMBO_AT) {
      earned += COMBO_BONUS;
      comboNote = ` Combo x${state.combo} (+${COMBO_BONUS})!`;
    }
    state.score += earned;
    state.wordsWoven += 1;
    state.woven.add(word);
    state.found.unshift({ word, points: earned });
    if (state.found.length > 6) state.found.length = 6;
    if (earned > state.bestWordPoints) {
      state.bestWord = word;
      state.bestWordPoints = earned;
    }
    const last = state.path[state.path.length - 1];
    state.weaveLine = weave(state.grid, last);
    state.timeLeft = Math.min(TIME_MAX, state.timeLeft + TIME_BONUS);
    state.message = `"${word}" woven for ${earned} points! +${TIME_BONUS}s. ` +
      `The loom shifts: row ${state.weaveLine.row} slides left, column ${state.weaveLine.col} drops down.${comboNote}`;
    state.messageKind = 'good';
    clearPath();
    // A weave can, over a long round, leave a board with no word on it. The loom
    // then re-threads itself with fresh letters rather than leaving the player stuck.
    if (findWordPath(state.grid, state.woven) === null) {
      state.grid = createBoard(random);
      state.message += ' No words left on the loom — it re-threads itself with fresh letters!';
    }
    return { ok: true, word, points: earned, events: EVENT_WEAVE };
  }

  /** One fixed slice of time; only the clock moves, and only while playing. */
  function step(dt) {
    if (state.screen !== SCREEN_PLAY) return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.screen = SCREEN_OVER;
      if (state.score > state.best) state.best = state.score;
      return EVENT_OVER;
    }
    return 0;
  }

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest() {
    try {
      window.localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Storage can be off (private windows): the best score then lasts this visit only.
    }
  }

  function startRound() {
    reset();
    state.screen = SCREEN_PLAY;
  }

  function endRound() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) {
      state.best = state.score;
      saveBest();
    }
  }

  state.best = readBest();
  state.message = 'Weave a word of 3 letters or more to begin.';
  return {
    state, reset, startRound, endRound, step,
    currentWord, extendPath, shortenPath, clearPath, submitWord,
  };
}
