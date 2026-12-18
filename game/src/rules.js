// Lanternfall: the duel's rules, as one plain state object and the actions
// that move it. Every action appends to an event list; the table animates
// those events and never decides anything itself.
//
// A turn: gain sparks, draw a card, then play cards into your Hearth or set
// a card aside as a Ward. Card values stack into the Hearth's charge, and
// neighbouring cards combine (Resonance, Echo, Clash, Prism). Ending the turn
// strikes the other side for the Hearth's whole charge, less its Ward.

import { BALANCE } from './config.js';
import { COURTS, makeDeck, opposes } from './cards.js';
import { makeRng, shuffled } from './random.js';

export const YOU = 'you';
export const WARDEN = 'warden';

/** The other side of the table. */
export function other(side) {
  return side === YOU ? WARDEN : YOU;
}

/** One more step of the duel's own PRNG, kept as a number so a state clones. */
function nextRandom(state) {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A fresh side of the table with its own shuffled deck. */
function makeSide(rng) {
  return {
    light: BALANCE.light,
    maxLight: BALANCE.light,
    sparks: BALANCE.sparksStart,
    hand: [],
    deck: shuffled(makeDeck(), rng),
    discard: [],
    hearth: [],
    ward: 0,
    nextStrikeBonus: 0,
    prismThisTurn: false,
    playedThisTurn: 0,
  };
}

/** Start a duel from a seed: the same seed deals the same opening hands. */
export function createDuel(seed = 1) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rngState: (seed ^ 0x9e3779b9) >>> 0,
    you: makeSide(rng),
    warden: makeSide(rng),
    turn: YOU,
    turnNumber: 1,
    phase: 'play',
    winner: null,
    stats: { cardsPlayed: 0, damageDealt: 0, damageTaken: 0, maxCharge: 0, turns: 0, combos: 0 },
  };
  for (let i = 0; i < BALANCE.handStart; i += 1) {
    drawCards(state, YOU, 1, []);
    drawCards(state, WARDEN, 1, []);
  }
  return state;
}

/** A deep copy, safe to plan on: the state holds no functions. */
export function cloneDuel(state) {
  return JSON.parse(JSON.stringify(state));
}

/** Put the discard back under the deck, shuffled from the duel's own stream. */
function reshuffle(state, side) {
  const me = state[side];
  const pile = me.discard;
  for (let i = pile.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    const swap = pile[i];
    pile[i] = pile[j];
    pile[j] = swap;
  }
  me.deck = pile;
  me.discard = [];
}

/** Draw `count` cards for `side`, reshuffling when the deck runs out. */
export function drawCards(state, side, count, events) {
  const me = state[side];
  for (let i = 0; i < count; i += 1) {
    if (me.deck.length === 0) {
      if (me.discard.length === 0) return;
      reshuffle(state, side);
      events.push({ type: 'reshuffle', side });
    }
    const card = me.deck.pop();
    if (me.hand.length >= BALANCE.handMax) {
      me.discard.push(card);
      events.push({ type: 'overflow', side, card });
    } else {
      me.hand.push(card);
      events.push({ type: 'draw', side, card });
    }
  }
}

/** The charge of a Hearth: the sum of what each card laid down. */
export function totalCharge(hearth) {
  let total = 0;
  for (const laid of hearth) total += laid.charge;
  return total;
}

/**
 * What laying `card` on `hearth` would do, without doing it: the charge it
 * adds, the combos it makes and the extra draw, ward and sparks it brings.
 */
export function evaluatePlay(hearth, card, prismSpent = false) {
  const top = hearth[hearth.length - 1];
  let charge = card.value;
  let draw = 0;
  let ward = 0;
  let sparks = 0;
  const combos = [];
  if (top) {
    if (top.card.court === card.court) {
      charge += card.value;
      combos.push('resonance');
      if (card.court === 'tide') draw += 2;
      if (card.court === 'thorn') ward += card.value;
      if (card.court === 'gale') sparks += 1;
    } else if (top.card.value === card.value) {
      combos.push('echo');
      draw += 1;
    } else if (opposes(top.card.court, card.court)) {
      charge += 2;
      combos.push('clash');
    }
    const courts = new Set(hearth.map((laid) => laid.card.court));
    courts.add(card.court);
    if (courts.size === 4 && !prismSpent) {
      charge += 4;
      sparks += 1;
      combos.push('prism');
    }
  }
  return { charge, draw, ward, sparks, combos };
}

/** The words the table shows for a combo. */
export const COMBO_TEXT = {
  resonance: { label: 'RESONANCE', line: 'the same court answers itself' },
  echo: { label: 'ECHO', line: 'two of a value: draw a card' },
  clash: { label: 'CLASH', line: 'opposed courts: +2 charge, the Warden strikes +1' },
  prism: { label: 'PRISM', line: 'all four courts: +4 charge and a spark' },
};

/** Whether `side` may lay `card` right now. */
export function canPlay(state, side, card) {
  return state.phase === 'play' && state.turn === side && card.cost <= state[side].sparks;
}

/** Lay a card from `side`'s hand into its Hearth. Returns the event list. */
export function playCard(state, side, handIndex, events = []) {
  const me = state[side];
  const card = me.hand[handIndex];
  if (!card || !canPlay(state, side, card)) return events;
  me.hand.splice(handIndex, 1);
  me.sparks -= card.cost;
  const outcome = evaluatePlay(me.hearth, card, me.prismThisTurn);
  if (outcome.combos.includes('prism')) me.prismThisTurn = true;
  if (outcome.combos.includes('clash')) state[other(side)].nextStrikeBonus += 1;
  me.ward += outcome.ward;
  me.sparks = Math.min(BALANCE.sparksMax, me.sparks + outcome.sparks);
  me.hearth.push({ card, charge: outcome.charge, combos: outcome.combos });
  me.playedThisTurn += 1;
  state.stats.cardsPlayed += 1;
  state.stats.combos += outcome.combos.length;
  state.stats.maxCharge = Math.max(state.stats.maxCharge, totalCharge(me.hearth));
  events.push({ type: 'play', side, card, charge: outcome.charge, combos: outcome.combos });
  if (outcome.ward > 0) events.push({ type: 'ward', side, amount: outcome.ward, source: 'resonance' });
  if (outcome.sparks > 0) events.push({ type: 'sparks', side, amount: outcome.sparks });
  if (outcome.draw > 0) drawCards(state, side, outcome.draw, events);
  return events;
}

/** Set a card aside as a Ward: its value becomes damage absorbed. */
export function wardCard(state, side, handIndex, events = []) {
  const me = state[side];
  const card = me.hand[handIndex];
  if (!card || state.phase !== 'play' || state.turn !== side) return events;
  me.hand.splice(handIndex, 1);
  me.ward += card.value;
  events.push({ type: 'ward', side, amount: card.value, card, source: 'set aside' });
  return events;
}

/** Strike for a side's Hearth: the charge meets the other side's Ward. */
function strike(state, side, events) {
  const me = state[side];
  const foe = state[other(side)];
  const total = totalCharge(me.hearth) + me.nextStrikeBonus;
  const absorbed = Math.min(foe.ward, total);
  foe.ward -= absorbed;
  const damage = total - absorbed;
  foe.light = Math.max(0, foe.light - damage);
  if (side === YOU) state.stats.damageDealt += damage;
  else state.stats.damageTaken += damage;
  events.push({ type: 'strike', side, total, absorbed, damage, target: other(side), lethal: foe.light <= 0 });
  if (foe.light <= 0) {
    state.phase = 'over';
    state.winner = side;
    state.stats.turns = state.turnNumber;
    events.push({ type: 'over', winner: side });
  }
}

/** Give a side its start-of-turn sparks and cards. */
function beginTurn(state, side, events) {
  const me = state[side];
  me.sparks = Math.min(BALANCE.sparksMax, me.sparks + BALANCE.sparksPerTurn);
  me.playedThisTurn = 0;
  events.push({ type: 'turn', side });
  drawCards(state, side, BALANCE.drawPerTurn, events);
}

/** End the active turn: strike, clear the Hearth, pass to the other side. */
export function endTurn(state, events = []) {
  if (state.phase !== 'play') return events;
  const side = state.turn;
  const me = state[side];
  if (me.hearth.length > 0 || me.nextStrikeBonus > 0) strike(state, side, events);
  if (state.phase === 'over') return events;
  me.hearth = [];
  me.prismThisTurn = false;
  me.nextStrikeBonus = 0;
  state.turn = other(side);
  state.turnNumber += 1;
  beginTurn(state, state.turn, events);
  return events;
}
