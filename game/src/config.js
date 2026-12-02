// Every tuning number and colour in one place. The board is a fixed 5x5 grid of letter
// tiles; the renderer lays it out from these numbers, so no rule below depends on the
// screen size.

/** The board is SIZE rows by SIZE columns. */
export const SIZE = 5;

/** A word must be at least this many letters to weave. */
export const MIN_WORD = 3;

/** The longest word the dictionary holds; paths longer than this cannot be words. */
export const MAX_WORD = 8;

/** Seconds on the clock when a round starts, and the most it can hold. */
export const TIME_START = 90;
export const TIME_MAX = 90;

/** Seconds a woven word adds back to the clock. */
export const TIME_BONUS = 4;

/** Points: each letter is worth this, before the rare-letter and combo bonuses. */
export const POINTS_PER_LETTER = 10;

/** Extra points for each of these letters in a woven word. */
export const RARE_LETTERS = new Set(['J', 'Q', 'X', 'Z']);
export const RARE_BONUS = 5;

/** A streak of this many woven words in a row earns the combo bonus, once per word. */
export const COMBO_AT = 3;
export const COMBO_BONUS = 25;

/** How many seed words are laid onto a fresh board as guaranteed paths. */
export const SEED_WORDS = 3;

/** Letters dealt onto the empty cells, weighted by how often they appear in English. */
export const LETTER_BAG =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

/** The grades a final score earns, worst first. */
export const GRADES = [
  [0, 'Apprentice Weaver'],
  [150, 'Journeyman Weaver'],
  [350, 'Master Weaver'],
  [600, 'Grand Loomkeeper'],
  [900, 'Legend of the Loom'],
];

export const BEST_KEY = 'letterloom.best';

/** The palette: a weaver's workshop at dusk — deep indigo, warm cream, amber thread. */
export const PALETTE = {
  backdrop: '#171224',
  panel: '#221b33',
  panelEdge: '#3a2f55',
  tile: '#f3ead3',
  tileInk: '#2b2138',
  tileSelected: '#f2b544',
  tileSelectedInk: '#2b2138',
  tileCursor: '#7dd3c8',
  tileWeave: '#c98bf0',
  text: '#f3ead3',
  muted: '#a99ec2',
  good: '#7dd3a8',
  bad: '#f08080',
  accent: '#f2b544',
};
