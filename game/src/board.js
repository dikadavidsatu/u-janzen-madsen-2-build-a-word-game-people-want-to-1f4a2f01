// The letter board: a SIZE by SIZE grid of single letters, built from a seed, and the
// loom's weave. A fresh board is laid by walking a few dictionary words onto it as
// paths, so there is always something to weave, then dealing random letters into the
// cells that are still empty.

import { LETTER_BAG, MAX_WORD, MIN_WORD, SEED_WORDS, SIZE } from './config.js';
import { pick, shuffled } from './random.js';
import { PREFIX_SET, WORD_SET, WORDS } from './words.js';

/** The eight directions a path may step to its next tile (rows, columns, diagonals). */
const STEPS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function adjacent(a, b) {
  return Math.abs(a.row - b.row) <= 1 && Math.abs(a.col - b.col) <= 1 &&
    !(a.row === b.row && a.col === b.col);
}

/**
 * Walk `word` onto `grid` from a random start, stepping to a neighbouring cell each
 * letter. A cell already holding the letter the walk needs may be reused; a cell
 * holding another letter blocks the walk. Returns the path, or null when the walk
 * cannot be placed after its tries.
 */
function layWord(random, grid, word) {
  const starts = shuffled(random, allCells());
  for (const start of starts) {
    const path = tryWalk(random, grid, word, start, 24);
    if (path !== null) {
      for (let i = 0; i < word.length; i += 1) grid[path[i].row][path[i].col] = word[i];
      return path;
    }
  }
  return null;
}

function allCells() {
  const cells = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) cells.push({ row, col });
  }
  return cells;
}

function tryWalk(random, grid, word, start, tries) {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const path = [{ row: start.row, col: start.col }];
    let ok = grid[start.row][start.col] === '' || grid[start.row][start.col] === word[0];
    for (let i = 1; i < word.length && ok; i += 1) {
      const last = path[path.length - 1];
      const nexts = shuffled(random, STEPS.map(([dr, dc]) => ({ row: last.row + dr, col: last.col + dc })))
        .filter((cell) => inside(cell.row, cell.col) &&
          !path.some((p) => p.row === cell.row && p.col === cell.col) &&
          (grid[cell.row][cell.col] === '' || grid[cell.row][cell.col] === word[i]));
      if (nexts.length === 0) { ok = false; break; }
      path.push(nexts[0]);
    }
    if (ok) return path;
  }
  return null;
}

/** A fresh board: `SEED_WORDS` dictionary words laid as paths, the rest dealt letters. */
export function createBoard(random) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(''));
  const longWords = WORDS.filter((w) => w.length >= 4 && w.length <= 6);
  const seeds = shuffled(random, longWords).slice(0, SEED_WORDS);
  for (const word of seeds) layWord(random, grid, word);
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (grid[row][col] === '') grid[row][col] = pick(random, LETTER_BAG);
    }
  }
  return grid;
}

/** The word a path of tiles spells on `grid`. */
export function wordOf(grid, path) {
  return path.map((cell) => grid[cell.row][cell.col]).join('');
}

/** Whether `cell` may follow `path`: next to its last tile and not already in it. */
export function canExtend(path, cell) {
  if (path.some((p) => p.row === cell.row && p.col === cell.col)) return false;
  if (path.length === 0) return true;
  return adjacent(path[path.length - 1], cell);
}

/**
 * The loom weaves after a woven word: the row of the word's last tile slides one step
 * left (wrapping around), and that column then drops one step down (wrapping around).
 * The two moves share the crossing tile, so one weave visibly stirs the whole board.
 * Returns the two lines that moved, for the message that names them.
 */
export function weave(grid, last) {
  const row = grid[last.row];
  const first = row[0];
  for (let col = 0; col < SIZE - 1; col += 1) row[col] = row[col + 1];
  row[SIZE - 1] = first;
  const bottom = grid[SIZE - 1][last.col];
  for (let r = SIZE - 1; r > 0; r -= 1) grid[r][last.col] = grid[r - 1][last.col];
  grid[0][last.col] = bottom;
  return { row: last.row + 1, col: last.col + 1 };
}

/**
 * Find one dictionary word traceable on `grid` as an adjacent path, preferring longer
 * words, skipping any word in `exclude` (already woven this round). The search walks
 * the board building prefixes and stops following a path whose letters cannot begin
 * any word. Returns the word and its path, or null.
 */
export function findWordPath(grid, exclude) {
  let best = null;
  const used = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  function walk(row, col, letters, path) {
    if (letters.length > MAX_WORD) return;
    if (letters.length >= MIN_WORD && WORD_SET.has(letters) && !(exclude && exclude.has(letters))) {
      if (best === null || letters.length > best.word.length) {
        best = { word: letters, path: path.slice() };
      }
    }
    if (letters.length === MAX_WORD) return;
    if (!PREFIX_SET.has(letters)) return;
    for (const [dr, dc] of STEPS) {
      const r = row + dr;
      const c = col + dc;
      if (!inside(r, c) || used[r][c]) continue;
      used[r][c] = true;
      path.push({ row: r, col: c });
      walk(r, c, letters + grid[r][c], path);
      path.pop();
      used[r][c] = false;
    }
  }
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      used[row][col] = true;
      walk(row, col, grid[row][col], [{ row, col }]);
      used[row][col] = false;
    }
  }
  return best;
}
