// Drawing only, in the DOM: the board, the word bar, the clock and the panels. The
// renderer builds the page once and then repaints what changed, so a frame writes only
// the text and classes that moved.

import { SIZE, TIME_MAX } from './config.js';
import { gradeFor } from './game.js';
import { WORD_SET } from './words.js';

export const HOW_TO = [
  'Weave words on the letter grid: tap tiles next to each other — up, down, sideways or diagonal — to spell a word of 3 letters or more.',
  'The twist — the loom shifts: every word you weave slides its last row one step left and drops its column one step down. The board rearranges after every word, so plan where your word ends.',
  'Each woven word scores 10 points a letter, +5 for J, Q, X and Z, and +4 seconds on the clock. Three words in a row earn a +25 combo bonus. The clock starts at 90 seconds — when it runs out, the round ends.',
  'A word counts only when it is in the loom\'s word list, and each word can be woven once per round.',
];

const CONTROLS = [
  'Mouse: click tiles to spell, click a woven tile to shorten the word, WEAVE to submit.',
  'Keyboard: arrows or WASD move the cursor, Space adds a tile, Enter weaves the word, Backspace undoes a tile, Esc clears, P pauses.',
];

export function createRenderer(root, game) {
  const state = game.state;

  root.innerHTML = `
    <header class="top">
      <div class="brand"><span class="brand-mark">🧵</span> LETTERLOOM</div>
      <div class="scores"><span id="score">Score 0</span><span id="best">Best 0</span></div>
    </header>
    <div class="clock"><div id="clockfill"></div><span id="clocktext">90s</span></div>
    <main class="play">
      <div id="board" class="board" role="grid" aria-label="Letter board"></div>
      <aside class="side">
        <div class="wordbar"><span id="word" class="word"></span><span id="wordhint" class="wordhint"></span></div>
        <div class="buttons">
          <button id="weave" class="btn primary" type="button">Weave word ⏎</button>
          <button id="clear" class="btn" type="button">Clear ⎋</button>
          <button id="pause" class="btn" type="button">Pause P</button>
        </div>
        <p id="message" class="message" role="status"></p>
        <div class="found"><div class="found-title">Woven this round</div><ul id="foundlist"></ul></div>
      </aside>
    </main>
    <div id="overlay" class="overlay hidden"><div id="panel" class="panel"></div></div>`;

  const boardEl = root.querySelector('#board');
  const tiles = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.row = String(row);
      tile.dataset.col = String(col);
      tile.setAttribute('role', 'gridcell');
      boardEl.appendChild(tile);
      tiles.push(tile);
    }
  }

  const scoreEl = root.querySelector('#score');
  const bestEl = root.querySelector('#best');
  const clockFill = root.querySelector('#clockfill');
  const clockText = root.querySelector('#clocktext');
  const wordEl = root.querySelector('#word');
  const wordHint = root.querySelector('#wordhint');
  const messageEl = root.querySelector('#message');
  const foundList = root.querySelector('#foundlist');
  const overlayEl = root.querySelector('#overlay');
  const panelEl = root.querySelector('#panel');

  const cache = { score: -1, best: -1, time: -1, word: null, message: null, found: -1, screen: null };

  function tileAt(row, col) {
    return tiles[row * SIZE + col];
  }

  function paintBoard() {
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        const tile = tileAt(row, col);
        tile.textContent = state.grid[row][col];
        tile.setAttribute('aria-label', `Letter ${state.grid[row][col]}, row ${row + 1}, column ${col + 1}`);
        const inPath = state.path.findIndex((p) => p.row === row && p.col === col);
        tile.classList.toggle('selected', inPath !== -1);
        tile.classList.toggle('cursor', state.cursor.row === row && state.cursor.col === col && state.screen === 'play');
        tile.querySelector('.order')?.remove();
        if (inPath !== -1) {
          const badge = document.createElement('span');
          badge.className = 'order';
          badge.textContent = String(inPath + 1);
          tile.appendChild(badge);
        }
      }
    }
  }

  function paintHud() {
    if (state.score !== cache.score) {
      cache.score = state.score;
      scoreEl.textContent = `Score ${state.score}`;
    }
    if (state.best !== cache.best) {
      cache.best = state.best;
      bestEl.textContent = `Best ${state.best}`;
    }
    const seconds = Math.ceil(state.timeLeft);
    if (seconds !== cache.time) {
      cache.time = seconds;
      clockText.textContent = `${seconds}s`;
      clockFill.style.width = `${Math.max(0, (state.timeLeft / TIME_MAX) * 100)}%`;
      clockFill.classList.toggle('low', state.timeLeft <= 15);
    }
    const word = game.currentWord();
    if (word !== cache.word) {
      cache.word = word;
      wordEl.textContent = word === '' ? '—' : word;
      if (word === '') {
        wordHint.textContent = 'Tap tiles to spell a word';
        wordHint.className = 'wordhint';
      } else if (word.length < 3) {
        wordHint.textContent = 'Keep weaving…';
        wordHint.className = 'wordhint';
      } else if (WORD_SET.has(word)) {
        wordHint.textContent = `✓ A word! Worth ${word.length * 10} points — press Enter to weave`;
        wordHint.className = 'wordhint good';
      } else {
        wordHint.textContent = 'Not in the word list';
        wordHint.className = 'wordhint bad';
      }
    }
    if (state.message !== cache.message) {
      cache.message = state.message;
      messageEl.textContent = state.message;
      messageEl.className = `message ${state.messageKind}`;
    }
    if (state.found.length !== cache.found) {
      cache.found = state.found.length;
      foundList.innerHTML = '';
      if (state.found.length === 0) {
        const li = document.createElement('li');
        li.className = 'none';
        li.textContent = 'Nothing woven yet.';
        foundList.appendChild(li);
      }
      for (const entry of state.found) {
        const li = document.createElement('li');
        li.textContent = `${entry.word} · ${entry.points} pts`;
        foundList.appendChild(li);
      }
    }
  }

  function showTitle() {
    overlayEl.classList.remove('hidden');
    panelEl.innerHTML = `
      <h1>🧵 LETTERLOOM</h1>
      <p class="tagline">Weave words on a loom that shifts under your fingers.</p>
      <h2>How to play</h2>
      ${HOW_TO.map((line) => `<p>${line}</p>`).join('')}
      <h2>Controls</h2>
      ${CONTROLS.map((line) => `<p>${line}</p>`).join('')}
      <p class="bestline">Best score: ${state.best}</p>
      <button id="start" class="btn primary big" type="button">Start weaving ⏎</button>`;
  }

  function showPaused() {
    overlayEl.classList.remove('hidden');
    panelEl.innerHTML = `
      <h1>Paused</h1>
      <p>The loom waits for you.</p>
      <h2>How to play</h2>
      ${HOW_TO.map((line) => `<p>${line}</p>`).join('')}
      <button id="resume" class="btn primary big" type="button">Resume ⏎</button>`;
  }

  function showOver() {
    overlayEl.classList.remove('hidden');
    const grade = gradeFor(state.score);
    panelEl.innerHTML = `
      <h1>Time's up!</h1>
      <p class="tagline">The loom rests. Here is how you wove.</p>
      <div class="stats">
        <div><span class="statnum">${state.score}</span><span class="statlabel">points</span></div>
        <div><span class="statnum">${state.wordsWoven}</span><span class="statlabel">words woven</span></div>
        <div><span class="statnum">${state.bestCombo}</span><span class="statlabel">best combo</span></div>
      </div>
      <p>Best word: <strong>${state.bestWord === '' ? '—' : `${state.bestWord} (${state.bestWordPoints} pts)`}</strong></p>
      <p>Grade: <strong>${grade}</strong> · Best score: ${state.best}</p>
      <button id="again" class="btn primary big" type="button">Weave again ⏎</button>`;
  }

  function hideOverlay() {
    overlayEl.classList.add('hidden');
    panelEl.innerHTML = '';
  }

  /** Paint one frame: the board, the HUD, and the panel for the screen the game is on. */
  function draw() {
    paintBoard();
    paintHud();
    // The panel is rebuilt only when the screen changes, never every frame, so its
    // buttons stay put under the player's mouse.
    if (state.screen !== cache.screen) {
      cache.screen = state.screen;
      if (state.screen === 'title') showTitle();
      else if (state.screen === 'paused') showPaused();
      else if (state.screen === 'over') showOver();
      else hideOverlay();
    }
  }

  // The panels rebuild their buttons every frame; clicks are handled by delegation on
  // the overlay so a fresh button never loses its listener.
  overlayEl.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'start' || target.id === 'again') game.startRound();
    else if (target.id === 'resume') state.screen = 'play';
  });

  return { draw, tileAt, weaveButton: root.querySelector('#weave'), clearButton: root.querySelector('#clear'), pauseButton: root.querySelector('#pause') };
}
