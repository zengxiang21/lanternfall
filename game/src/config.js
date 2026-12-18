// Lanternfall: the shared stage, palette and timing constants.
// Everything is laid out on a fixed 1280x720 stage and scaled to the window,
// so a screenshot at any size shows the same composition.

export const VIEW = { width: 1280, height: 720 };

/** The table's palette: deep night glass, lantern gold, parchment and ash. */
export const COLOR = {
  night: '#060a0c',
  deep: '#0b1418',
  glass: '#102025',
  felt: '#0e2a28',
  gold: '#e8c27a',
  goldBright: '#ffe3a6',
  goldDim: '#8f7442',
  parchment: '#f1e6cf',
  ink: '#1c1a16',
  ash: '#8c9a9e',
  ember: '#ff8a4c',
  blood: '#ff5d5d',
  ward: '#7fd3ff',
  good: '#9be08a',
};

/** Where each part of the table sits on the 1280x720 stage. */
export const LAYOUT = {
  wardenHand: { x: 700, y: 18, cardW: 60, cardH: 82, spread: 64 },
  wardenHearth: { x: 640, y: 190, cardW: 60, cardH: 82, spread: 44 },
  wardenPortrait: { x: 36, y: 24, w: 150, h: 150 },
  wardenBar: { x: 36, y: 190, w: 300, h: 18 },
  middleY: 306,
  youHearth: { x: 640, y: 372, cardW: 82, cardH: 114, spread: 58 },
  hand: { y: 536, cardW: 116, cardH: 162, spread: 108, max: 7 },
  youBar: { x: 36, y: 342, w: 300, h: 18 },
  endTurn: { x: 1052, y: 588, w: 176, h: 56 },
  mute: { x: 1188, y: 24, w: 56, h: 40 },
  help: { x: 1124, y: 24, w: 56, h: 40 },
};

/** Durations in seconds for the table's motion. */
export const TIME = {
  play: 0.28,
  draw: 0.22,
  strike: 0.5,
  wardenStep: 0.62,
  banner: 1.1,
  float: 1.2,
  shake: 0.36,
};

/** The duel's starting numbers. */
export const BALANCE = {
  light: 70,
  handStart: 5,
  handMax: 8,
  sparksStart: 3,
  sparksPerTurn: 2,
  sparksMax: 6,
  drawPerTurn: 2,
  deckSize: 24,
};
