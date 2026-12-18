// Lanternfall: the screenshot scenes. `?shot=title|table|combo|win|loss&seed=N`
// stages one deterministic moment of a real game, so the maker's screenshots
// show the table itself, never a mock-up. Each scene plays the actual rules
// forward on a seeded duel and then settles the effects a fixed number of
// frames before the frame is drawn.

import { SCREEN } from './render.js';
import { createDuel, endTurn, evaluatePlay, playCard, wardCard, WARDEN, YOU } from './rules.js';
import { advanceWarden, previewWardenStrike } from './warden.js';
import { Effects } from './fx.js';

/** Run the effects forward `frames` fixed steps, so the scene settles. */
function settle(game, frames) {
  for (let i = 0; i < frames; i += 1) {
    game.effects.update(1 / 60);
    game.time += 1 / 60;
  }
}

/** Move one exact card into a side's hand, from wherever it is. */
function give(duel, side, court, value) {
  const me = duel[side];
  const card = [...me.hand, ...me.deck, ...me.discard].find((held) => held.court === court && held.value === value);
  if (!card) return -1;
  me.hand = me.hand.filter((held) => held !== card);
  me.deck = me.deck.filter((held) => held !== card);
  me.discard = me.discard.filter((held) => held !== card);
  me.hand.push(card);
  return me.hand.length - 1;
}

/** Lay the strongest affordable cards for a side, up to `limit`. */
function autoCards(duel, side, limit = 99) {
  let played = 0;
  while (played < limit && duel.phase === 'play' && duel.turn === side) {
    const me = duel[side];
    const options = me.hand
      .map((card, index) => ({ index, card, outcome: evaluatePlay(me.hearth, card, me.prismThisTurn) }))
      .filter((option) => option.card.cost <= me.sparks)
      .sort((a, b) => b.outcome.charge - a.outcome.charge);
    if (options.length === 0 || options[0].outcome.charge < 3) break;
    playCard(duel, side, options[0].index, []);
    played += 1;
  }
  return played;
}

/** Let the Warden finish its turn. */
function autoWardenTurn(duel) {
  for (let guard = 0; guard < 30 && duel.turn === WARDEN && duel.phase === 'play'; guard += 1) {
    const { action } = advanceWarden(duel);
    if (action.kind === 'strike') {
      endTurn(duel, []);
      return;
    }
  }
}

/** Play one whole round of the duel: the player, then the Warden. */
function autoRound(duel) {
  if (duel.phase !== 'play' || duel.turn !== YOU) return;
  autoCards(duel, YOU);
  endTurn(duel, []);
  autoWardenTurn(duel);
}

/** The title over a fan of cards. */
function titleScene(game) {
  game.duel = createDuel(3);
  game.screen = SCREEN.TITLE;
  settle(game, 30);
}

/** A honest mid-game table: two rounds played, then two cards laid. */
function tableScene(game) {
  const duel = createDuel(14);
  game.duel = duel;
  game.screen = SCREEN.PLAY;
  for (let round = 0; round < 2 && duel.phase === 'play'; round += 1) autoRound(duel);
  if (duel.phase === 'play' && duel.turn === YOU) autoCards(duel, YOU, 2);
  game.hoverIndex = Math.min(3, duel.you.hand.length - 1);
  game.selectedIndex = -1;
  settle(game, 80);
}

/** A Prism landing: four courts in the Hearth, the banner at its height. */
function comboScene(game) {
  const duel = createDuel(5);
  game.duel = duel;
  game.screen = SCREEN.PLAY;
  duel.you.hearth = [];
  const opener = [
    ['ember', 4],
    ['tide', 5],
    ['thorn', 3],
  ];
  for (const [court, value] of opener) {
    const index = give(duel, YOU, court, value);
    duel.you.sparks = 6;
    if (index >= 0) game.emit(playCard(duel, YOU, index, []));
    settle(game, 24);
  }
  settle(game, 70);
  game.effects.banners = [];
  duel.you.sparks = 6;
  const finisher = give(duel, YOU, 'gale', 6);
  if (finisher >= 0) game.emit(playCard(duel, YOU, finisher, []));
  settle(game, 18);
  game.effects.floatText(640, 350, '+4 CHARGE', '#ffe3a6', 26, 4);
  game.effects.floatText(790, 366, '+1 SPARK', '#ffc79a', 18, 4);
  game.hoverIndex = -1;
}

/** A winning strike, shown on the win screen over the final table. */
function winScene(game) {
  const duel = createDuel(12);
  game.duel = duel;
  game.screen = SCREEN.PLAY;
  for (let round = 0; round < 14 && duel.phase === 'play' && duel.warden.light > 20 && duel.you.light > 20; round += 1) {
    autoRound(duel);
  }
  if (duel.phase !== 'play') {
    game.screen = duel.winner === YOU ? SCREEN.WIN : SCREEN.LOSS;
    settle(game, 30);
    return;
  }
  duel.you.hearth = [];
  duel.you.sparks = 6;
  duel.warden.ward = 0;
  for (const [court, value] of [['ember', 6], ['ember', 5], ['ember', 3]]) {
    const index = give(duel, YOU, court, value);
    if (index >= 0) game.emit(playCard(duel, YOU, index, []));
    settle(game, 8);
  }
  settle(game, 12);
  game.emit(endTurn(duel));
  game.overTimer = -1;
  game.screen = SCREEN.WIN;
  game.effects.banners = [];
  game.effects.burst(640, 200, 70, '#ffe3a6', 1.5);
  game.effects.burst(640, 200, 36, '#ff8a4c', 1.1);
  settle(game, 30);
}

/** A losing strike, shown on the loss screen. */
function lossScene(game) {
  const duel = createDuel(5);
  game.duel = duel;
  game.screen = SCREEN.PLAY;
  for (let round = 0; round < 14 && duel.phase === 'play' && duel.you.light > 20 && duel.warden.light > 20; round += 1) {
    autoRound(duel);
  }
  if (duel.phase !== 'play') {
    game.screen = SCREEN.LOSS;
    settle(game, 30);
    return;
  }
  duel.turn = WARDEN;
  duel.you.light = Math.min(duel.you.light, 3);
  duel.warden.hearth = [];
  duel.warden.sparks = 6;
  for (const [court, value] of [['ember', 5], ['thorn', 4]]) {
    const index = give(duel, WARDEN, court, value);
    if (index >= 0) game.emit(playCard(duel, WARDEN, index, []));
    settle(game, 10);
  }
  settle(game, 10);
  game.emit(endTurn(duel));
  game.overTimer = -1;
  game.screen = SCREEN.LOSS;
  game.effects.banners = [];
  settle(game, 30);
}

const SCENES = { title: titleScene, table: tableScene, combo: comboScene, win: winScene, loss: lossScene };

/** Stage `name` into `game`; an unknown name stages the title. */
export function stageShot(name, game) {
  game.help = false;
  game.selectedIndex = -1;
  game.hoverIndex = -1;
  game.hover = null;
  game.overTimer = -1;
  game.effects = new Effects();
  const scene = SCENES[name] ?? titleScene;
  scene(game);
  if (game.duel && game.duel.phase === 'play' && game.duel.turn === YOU) game.intent = previewWardenStrike(game.duel).total;
}

export { wardCard };
