// Lanternfall: the Warden's mind. It plays the same rules you do, but it
// plays an open hand, so its plan is readable from the table: it always
// lays the card that adds the most to its Hearth, sets a card aside when it
// is hurt and holding too many, and strikes when nothing better is left.

import { cloneDuel, evaluatePlay, playCard, totalCharge, wardCard, WARDEN } from './rules.js';

/** The charge the Warden will not grow past: past it, it strikes. */
const STRIKE_AT = 18;

/** How much the Warden likes laying `card` next: charge, combos, cost. */
function scorePlay(state, card) {
  const warden = state.warden;
  const outcome = evaluatePlay(warden.hearth, card, warden.prismThisTurn);
  let score = outcome.charge;
  if (outcome.combos.includes('echo')) score += 2;
  if (outcome.combos.includes('prism')) score += 3;
  if (outcome.combos.includes('clash')) score -= 1;
  score -= card.cost * 0.8;
  return score;
}

/**
 * The Warden's next move on its own turn: {kind: 'play'|'ward'|'strike', index?}.
 * Deterministic, so the intent the table shows is the turn it will take.
 */
export function chooseWardenAction(state) {
  const warden = state.warden;
  if (state.phase !== 'play' || state.turn !== WARDEN) return { kind: 'none' };
  // Enough gathered: the Warden strikes rather than overcommitting.
  if (totalCharge(warden.hearth) >= STRIKE_AT) return { kind: 'strike' };
  const ranked = warden.hand
    .map((card, index) => ({ index, card, score: scorePlay(state, card) }))
    .filter((play) => play.card.cost <= warden.sparks)
    .sort((a, b) => b.score - a.score || b.card.value - a.card.value);
  const best = ranked[0];

  // Hurt and holding more than it can use: the tallest card becomes a Ward.
  if (warden.light <= warden.maxLight * 0.45 && warden.hand.length >= 4 && warden.ward < 5) {
    const spare = warden.hand
      .map((card, index) => ({ index, card }))
      .sort((a, b) => b.card.value - a.card.value)
      .find((held) => held.index !== best?.index || best.score < 3);
    if (spare && spare.card.value >= 4) return { kind: 'ward', index: spare.index };
  }
  if (best && best.score >= 2) return { kind: 'play', index: best.index };
  return { kind: 'strike' };
}

/** Carry out the Warden's chosen move and return what happened. */
export function advanceWarden(state) {
  const action = chooseWardenAction(state);
  const events = [];
  if (action.kind === 'play') playCard(state, WARDEN, action.index, events);
  else if (action.kind === 'ward') wardCard(state, WARDEN, action.index, events);
  return { action, events };
}

/**
 * The strike the Warden is heading for, planned on a copy of the table
 * before it draws: {total, ward, cards}. Shown with a "≈" because the card it
 * draws at the start of its turn can still change the plan.
 */
export function previewWardenStrike(state) {
  const copy = cloneDuel(state);
  let cards = 0;
  for (let step = 0; step < 24; step += 1) {
    const action = chooseWardenAction(copy);
    if (action.kind === 'play') {
      playCard(copy, WARDEN, action.index, []);
      cards += 1;
    } else if (action.kind === 'ward') {
      wardCard(copy, WARDEN, action.index, []);
    } else {
      break;
    }
  }
  return { total: totalCharge(copy.warden.hearth) + copy.warden.nextStrikeBonus, ward: copy.warden.ward, cards };
}
