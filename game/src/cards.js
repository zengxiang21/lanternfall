// Lanternfall: the four courts of the Wick and the cards dealt from them.
// A card is one court and one value from 1 to 6; its cost in sparks follows
// its value, so the heaviest cards are the ones a turn has to be built around.

/** The four courts, each with its own colour and its own drawn glyph. */
export const COURTS = {
  ember: {
    id: 'ember',
    label: 'Ember',
    color: '#ff8a4c',
    pale: '#ffc79a',
    deep: '#59251a',
    glyph: 'flame',
    opposite: 'tide',
    motto: 'Burn twice as bright.',
  },
  tide: {
    id: 'tide',
    label: 'Tide',
    color: '#5cb8ff',
    pale: '#a9dcff',
    deep: '#173a57',
    glyph: 'drop',
    opposite: 'ember',
    motto: 'Give and take.',
  },
  thorn: {
    id: 'thorn',
    label: 'Thorn',
    color: '#84d97d',
    pale: '#c3f0b8',
    deep: '#20432a',
    glyph: 'leaf',
    opposite: 'gale',
    motto: 'What holds, holds.',
  },
  gale: {
    id: 'gale',
    label: 'Gale',
    color: '#c79bff',
    pale: '#e3cdff',
    deep: '#3a2754',
    glyph: 'spiral',
    opposite: 'thorn',
    motto: 'Nothing stays put.',
  },
};

export const COURT_ORDER = ['ember', 'tide', 'thorn', 'gale'];

/** Flavour names for each court's values 1 to 6, shown on a card's tooltip. */
const NAMES = {
  ember: ['Cinder', 'Kindle', 'Torch', 'Blaze', 'Wildfire', 'Sunbrand'],
  tide: ['Ripple', 'Brine', 'Undertow', 'Current', 'Riptide', 'Deepwell'],
  thorn: ['Sprig', 'Bramble', 'Root', 'Thicket', 'Hollow', 'Crown'],
  gale: ['Whisper', 'Draught', 'Crosswind', 'Squall', 'Tempest', 'Starfall'],
};

/** Sparks a card of `value` costs to play. */
export function costOf(value) {
  return Math.floor((value - 1) / 2);
}

/** The display name of a card, such as "Wildfire". */
export function cardName(card) {
  return NAMES[card.court][card.value - 1];
}

/** A full 24-card deck: every court at every value, one of each. */
export function makeDeck() {
  const deck = [];
  for (const court of COURT_ORDER) {
    for (let value = 1; value <= 6; value += 1) {
      deck.push({ id: `${court}-${value}`, court, value, cost: costOf(value) });
    }
  }
  return deck;
}

/** Whether two courts are opposed (Ember and Tide, Thorn and Gale). */
export function opposes(a, b) {
  return COURTS[a].opposite === b;
}
