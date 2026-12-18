// Lanternfall: everything the table shows. This file only draws and lays
// out; it never changes a rule. Each frame it also records the rectangles of
// what can be clicked in `hits`, which the input layer tests against.

import { BALANCE, COLOR, LAYOUT, VIEW } from './config.js';
import { COURTS, cardName } from './cards.js';
import { COMBO_TEXT, evaluatePlay, totalCharge } from './rules.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', WIN: 'win', LOSS: 'loss' };

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, sans-serif';

/** Where the title screen's two buttons sit. */
export const TITLE_BUTTONS = {
  begin: { x: 500, y: 508, w: 280, h: 58 },
  help: { x: 520, y: 582, w: 240, h: 44 },
};

/** Where the ending screens' button sits, and the help panel's close button. */
export const END_BUTTON = { x: 505, y: 566, w: 270, h: 56 };
export const HELP_CLOSE = { x: 880, y: 588, w: 160, h: 46 };

/** The grounded hand's geometry: a fan of cards, the middle one highest. */
export function handLayout(cards, hovered = -1, selected = -1) {
  const n = cards.length;
  const center = (n - 1) / 2;
  const spread = n <= 1 ? 0 : Math.min(LAYOUT.hand.spread, 760 / (n - 1));
  return cards.map((card, index) => {
    const off = index - center;
    const lifted = index === hovered || index === selected;
    return {
      card,
      index,
      x: VIEW.width / 2 + off * spread - LAYOUT.hand.cardW / 2,
      y: LAYOUT.hand.y + off * off * 2.4 - (lifted ? 26 : 0),
      angle: lifted ? 0 : off * 0.035,
      w: LAYOUT.hand.cardW,
      h: LAYOUT.hand.cardH,
      lifted,
    };
  });
}

/** The hearth's row: cards laid left to right, centred on the stage. */
export function hearthLayout(hearth, geo) {
  const n = hearth.length;
  const spread = n <= 1 ? 0 : Math.min(geo.spread, 520 / (n - 1));
  const totalW = (n - 1) * spread + geo.cardW;
  return hearth.map((laid, index) => ({
    laid,
    index,
    x: geo.x - totalW / 2 + index * spread,
    y: geo.y,
    w: geo.cardW,
    h: geo.cardH,
  }));
}

/** The table's renderer: draw one frame of whatever the session is showing. */
export class Table {
  constructor(ctx) {
    this.ctx = ctx;
    this.hits = [];
    this.time = 0;
  }

  /** Draw one frame; `game` is the session state from main.js. */
  draw(game) {
    const ctx = this.ctx;
    this.hits = [];
    this.time = game.time;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawBackground(game.time);
    const shake = game.effects.shakeOffset();
    ctx.translate(shake.x, shake.y);
    if (game.screen === SCREEN.TITLE) {
      this.drawTitle(game);
    } else {
      this.drawTable(game);
      if (game.screen === SCREEN.WIN) this.drawEnding(game, true);
      else if (game.screen === SCREEN.LOSS) this.drawEnding(game, false);
    }
    if (game.help) this.drawHelp(game);
    ctx.restore();
  }

  // ---- the room -----------------------------------------------------------

  /** The dark room, its table and its drifting dust. */
  drawBackground(time) {
    const ctx = this.ctx;
    const glow = ctx.createRadialGradient(640, 340, 30, 640, 340, 560);
    glow.addColorStop(0, '#1d2f2c');
    glow.addColorStop(0.45, '#101c1d');
    glow.addColorStop(1, COLOR.night);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // The table itself: an ellipse of worn felt with a faint ring.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(640, 380, 600, 300, 0, 0, Math.PI * 2);
    const felt = ctx.createRadialGradient(640, 360, 40, 640, 380, 620);
    felt.addColorStop(0, '#123330');
    felt.addColorStop(1, '#07110f');
    ctx.fillStyle = felt;
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,194,122,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(640, 380, 520, 250, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,194,122,0.08)';
    ctx.stroke();
    ctx.restore();

    // Dust in the lamplight.
    for (let i = 0; i < 42; i += 1) {
      const seed = Math.sin(i * 12.9898) * 43758.5453;
      const px = ((seed - Math.floor(seed)) * VIEW.width + time * (6 + (i % 5) * 3)) % VIEW.width;
      const py = ((Math.sin(i * 7.233) * 10000) % 700 + 700) % 700 - ((time * (8 + (i % 4) * 5)) % 720);
      const yy = ((py % 720) + 720) % 720;
      ctx.fillStyle = `rgba(255, 226, 178, ${0.04 + 0.05 * Math.abs(Math.sin(i + time * 0.6))})`;
      ctx.beginPath();
      ctx.arc(px, yy, 1 + (i % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lantern light from the far end, candlelight from near.
    const warm = ctx.createRadialGradient(110, 100, 10, 110, 100, 340);
    warm.addColorStop(0, 'rgba(255,190,110,0.16)');
    warm.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // ---- the duel -----------------------------------------------------------

  /** The whole playing table: both sides, the Hearth and the hand. */
  drawTable(game) {
    const duel = game.duel;
    const ui = game;
    this.drawWarden(duel, ui);
    this.drawDivider(duel);
    this.drawHearthRow('warden', duel.warden, game);
    this.drawHearthRow('you', duel.you, game);
    this.drawPlayerPanel(duel, ui);
    this.drawHand(duel.you, game);
    this.drawDecks(duel);
    this.drawButtons(game);
    this.drawEffects(game.effects);
  }

  /** The Warden: portrait, name, light, intent, ward and open hand. */
  drawWarden(duel, ui) {
    const ctx = this.ctx;
    const box = LAYOUT.wardenPortrait;
    const cx = box.x + 74;
    const cy = box.y + 74;

    // A ring of brass around a lantern sigil.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 14, 14, 0.7)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(232,194,122,0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,194,122,0.2)';
    ctx.stroke();
    this.drawLantern(cx, cy + 2, 44, ui.screen === SCREEN.WIN ? 0.25 : 1);
    ctx.restore();

    this.text('THE WARDEN', 206, 52, { size: 21, color: COLOR.gold, font: SERIF, spacing: 3 });
    this.text('keeper of the Wick', 206, 76, { size: 13, color: COLOR.ash, font: SANS, spacing: 1 });

    // What it is about to do, read from its open hand.
    const preview = ui.intent;
    const chip = { x: 206, y: 94, w: 230, h: 42 };
    this.panel(chip, { fill: 'rgba(10,20,20,0.72)', stroke: 'rgba(232,194,122,0.28)', radius: 8 });
    this.text('NEXT STRIKE', chip.x + 14, chip.y + 17, { size: 10, color: COLOR.ash, font: SANS, spacing: 2 });
    this.text(preview === null ? (duel.phase === 'over' ? 'the duel is done' : 'reading...') : `≈ ${preview}`, chip.x + 14, chip.y + 35, { size: 18, color: preview >= 10 ? COLOR.ember : COLOR.goldBright, font: SERIF });
    this.text('open hand', chip.x + chip.w - 16, chip.y + 26, { size: 11, color: COLOR.ash, font: SANS, align: 'right', italic: true });

    this.drawLightBar(LAYOUT.wardenBar, duel.warden.light, duel.warden.maxLight, 'LANTERN LIGHT', COLOR.gold);
    this.drawWard(LAYOUT.wardenBar.x + LAYOUT.wardenBar.w + 22, LAYOUT.wardenBar.y + 9, duel.warden.ward);
    this.drawOpenHand(duel.warden, ui);
  }

  /** The Warden's hand, face up and small, fanned at the upper right. */
  drawOpenHand(warden, ui) {
    const geo = LAYOUT.wardenHand;
    const n = warden.hand.length;
    const spread = n <= 1 ? 0 : Math.min(geo.spread, 380 / (n - 1));
    const totalW = (n - 1) * spread + geo.cardW;
    for (let i = 0; i < n; i += 1) {
      const card = warden.hand[i];
      const x = geo.x + (380 - totalW) / 2 + i * spread;
      const y = geo.y + Math.abs(i - (n - 1) / 2) * 2;
      const id = `warden-hand-${i}`;
      const hovered = ui.hover === id;
      this.drawCard(card, x, y, geo.cardW, geo.cardH, { mini: true, glow: hovered ? 0.8 : 0.25, lift: hovered ? 6 : 0 });
      this.hits.push({ id, x, y, w: geo.cardW, h: geo.cardH, card, side: 'warden', index: i, kind: 'wardencard' });
    }
  }

  /** The player's light, sparks, ward and end-turn panel. */
  drawPlayerPanel(duel, ui) {
    const you = duel.you;
    this.drawLightBar(LAYOUT.youBar, you.light, you.maxLight, 'YOUR LIGHT', '#7fd3ff');
    this.drawWard(LAYOUT.youBar.x + LAYOUT.youBar.w + 22, LAYOUT.youBar.y + 9, you.ward);
    this.drawSparks(36, 382, you.sparks);
    this.text(`SPARKS ${you.sparks}/6`, 36, 414, { size: 11, color: COLOR.ash, font: SANS, spacing: 2 });

    // Whose turn it is, beside the end-turn button (not on the ending screens).
    const mine = duel.turn === 'you';
    if (ui.screen === SCREEN.PLAY) {
      this.text(mine ? 'YOUR TURN' : "THE WARDEN'S TURN", 1140, 566, {
        size: 13,
        color: mine ? COLOR.goldBright : COLOR.ash,
        font: SANS,
        align: 'center',
        spacing: 3,
      });
      if (mine) this.button(LAYOUT.endTurn, 'END TURN', { primary: true, id: 'endturn' });
      else this.button(LAYOUT.endTurn, 'THE WARDEN PLAYS', { disabled: true, id: 'endturn' });
    }  }

  /** The divider between the two sides, with the table's mark. */
  drawDivider(duel) {
    const ctx = this.ctx;
    const y = LAYOUT.middleY;
    ctx.save();
    const line = ctx.createLinearGradient(120, y, 1160, y);
    line.addColorStop(0, 'rgba(232,194,122,0)');
    line.addColorStop(0.3, 'rgba(232,194,122,0.35)');
    line.addColorStop(0.7, 'rgba(232,194,122,0.35)');
    line.addColorStop(1, 'rgba(232,194,122,0)');
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(120, y);
    ctx.lineTo(560, y);
    ctx.moveTo(720, y);
    ctx.lineTo(1160, y);
    ctx.stroke();
    // The mark: a small diamond lantern.
    ctx.translate(640, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = 'rgba(232,194,122,0.55)';
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
    this.text(`TURN ${duel.turnNumber}`, 640, y + 26, { size: 10, color: COLOR.ash, font: SANS, align: 'center', spacing: 3 });
  }

  /** One side's Hearth: the cards laid this turn and their running charge. */
  drawHearthRow(side, player, game) {
    const geo = side === 'warden' ? LAYOUT.wardenHearth : LAYOUT.youHearth;
    const rows = hearthLayout(player.hearth, geo);
    const charge = totalCharge(player.hearth);
    for (const row of rows) {
      const laid = row.laid;
      const pop = laid.pop === undefined ? 1 : laid.pop;
      const scale = 0.72 + 0.28 * pop;
      const cx = row.x + row.w / 2;
      const cy = row.y + row.h / 2;
      this.ctx.save();
      this.ctx.translate(cx, cy);
      this.ctx.scale(scale, scale);
      this.ctx.translate(-cx, -cy);
      this.drawCard(laid.card, row.x, row.y, row.w, row.h, { mini: side === 'warden', glow: 0.5 + (1 - pop) * 1.6 });
      this.ctx.restore();
      if (laid.combos && laid.combos.length > 0) {
        this.text(laid.combos.join(' · ').toUpperCase(), row.x + row.w / 2, row.y + row.h + 16, {
          size: 9,
          color: COLOR.goldBright,
          font: SANS,
          align: 'center',
          spacing: 1,
        });
      } else {
        this.text(`+${laid.charge}`, row.x + row.w / 2, row.y + row.h + 16, { size: 10, color: COLOR.ash, font: SANS, align: 'center' });
      }
    }
    // The running charge, set beside the row.
    if (rows.length > 0) {
      const last = rows[rows.length - 1];
      const bx = last.x + last.w + 26;
      const by = geo.y + geo.cardH / 2;
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.arc(bx, by, 30, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(10,18,18,0.8)';
      this.ctx.fill();
      this.ctx.strokeStyle = side === 'you' ? 'rgba(255,138,76,0.6)' : 'rgba(232,194,122,0.6)';
      this.ctx.stroke();
      this.ctx.restore();
      this.text(`${charge}`, bx, by + 2, { size: 27, color: side === 'you' ? COLOR.ember : COLOR.goldBright, font: SERIF, align: 'center', baseline: 'middle' });
      this.text('CHARGE', bx, by + 20, { size: 8, color: COLOR.ash, font: SANS, align: 'center', spacing: 1 });
    }
    if (player.hearth.length === 0) {
      this.text(side === 'warden' ? 'its Hearth is cold' : 'lay a card to kindle your Hearth', geo.x, geo.y + geo.cardH / 2, {
        size: 12,
        color: 'rgba(140,154,158,0.5)',
        font: SANS,
        align: 'center',
        italic: true,
      });
    }
  }

  /** The player's hand, fanned at the bottom, each card playable or not. */
  drawHand(player, game) {
    const layout = handLayout(player.hand, game.hoverIndex, game.selectedIndex);
    const duel = game.duel;
    for (const slot of layout) {
      const playable = duel.turn === 'you' && duel.phase === 'play' && slot.card.cost <= player.sparks;
      const id = `hand-${slot.index}`;
      const preview = game.hoverIndex === slot.index && playable ? evaluatePlay(player.hearth, slot.card, player.prismThisTurn) : null;
      this.ctx.save();
      this.ctx.translate(slot.x + slot.w / 2, slot.y + slot.h / 2);
      this.ctx.rotate(slot.angle);
      this.ctx.translate(-(slot.x + slot.w / 2), -(slot.y + slot.h / 2));
      this.drawCard(slot.card, slot.x, slot.y, slot.w, slot.h, {
        glow: slot.lifted ? 1 : 0.35,
        dim: duel.turn !== 'you' || !playable,
        selected: game.selectedIndex === slot.index,
        preview: preview ? preview.charge : 0,
      });
      this.ctx.restore();
      this.hits.push({ id, x: slot.x, y: slot.y, w: slot.w, h: slot.h, card: slot.card, side: 'you', index: slot.index, kind: 'hand' });
    }
  }

  /** The deck and discard stacks, small, at the right of the hand. */
  drawDecks(duel) {
    const x = 1160;
    const y = 396;
    this.stack(x, y, duel.you.deck.length, 'DECK');
    this.stack(x + 52, y, duel.you.discard.length, 'SPENT');
  }

  stack(x, y, count, label) {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < Math.min(3, Math.max(1, Math.ceil(count / 8))); i += 1) {
      this.roundRect(x - 14 + i * 2, y - 20 + i * 2, 30, 42, 4);
      ctx.fillStyle = i % 2 ? '#1a2a2c' : '#16262a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,194,122,0.3)';
      ctx.stroke();
    }
    ctx.restore();
    this.text(`${count}`, x, y + 34, { size: 11, color: COLOR.ash, font: SANS, align: 'center' });
    this.text(label, x, y + 48, { size: 8, color: 'rgba(140,154,158,0.6)', font: SANS, align: 'center', spacing: 1 });
  }

  /** End turn, mute and help controls. */
  drawButtons(game) {
    this.iconButton(LAYOUT.help, '?', 'help', game.help);
    this.iconButton(LAYOUT.mute, game.muted ? '×' : '♪', 'mute', game.muted);
  }

  iconButton(rect, glyph, id, active) {
    const hovered = this.hover === id;
    this.panel(rect, {
      fill: hovered ? 'rgba(30,48,48,0.9)' : 'rgba(10,20,20,0.65)',
      stroke: active ? COLOR.gold : 'rgba(232,194,122,0.28)',
      radius: 8,
    });
    this.text(glyph, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
      size: 20,
      color: active ? COLOR.goldBright : COLOR.ash,
      font: SERIF,
      align: 'center',
      baseline: 'middle',
    });
    this.hits.push({ id, x: rect.x, y: rect.y, w: rect.w, h: rect.h, kind: 'button' });
  }

  // ---- the cards ----------------------------------------------------------

  /**
   * One card, face up: frame, court, value, cost and name, scaled to any size.
   * `opts`: mini, dim, glow (0..2), lift, selected, preview (projected charge).
   */
  drawCard(card, x, y, w, h, opts = {}) {
    const ctx = this.ctx;
    const court = COURTS[card.court];
    const mini = opts.mini === true;
    const radius = Math.max(4, w * 0.085);
    const glow = opts.glow ?? 0.4;
    const dim = opts.dim === true;
    const lift = opts.lift ?? 0;

    ctx.save();
    ctx.translate(0, -lift);
    ctx.globalAlpha = dim ? 0.62 : 1;

    // Shadow and court-coloured aura.
    ctx.save();
    ctx.shadowColor = court.color;
    ctx.shadowBlur = 10 + glow * 14;
    this.roundRect(x, y, w, h, radius);
    const face = ctx.createLinearGradient(x, y, x, y + h);
    face.addColorStop(0, court.deep);
    face.addColorStop(0.55, '#12191b');
    face.addColorStop(1, '#0a0f10');
    ctx.fillStyle = face;
    ctx.fill();
    ctx.restore();

    // Border: brass outside, the court's colour inside.
    this.roundRect(x, y, w, h, radius);
    ctx.strokeStyle = opts.selected ? COLOR.goldBright : 'rgba(232,194,122,0.6)';
    ctx.lineWidth = opts.selected ? 2.2 : 1.2;
    ctx.stroke();
    this.roundRect(x + 4, y + 4, w - 8, h - 8, Math.max(2, radius - 3));
    ctx.strokeStyle = court.color;
    ctx.globalAlpha *= 0.55;
    ctx.stroke();
    ctx.globalAlpha = dim ? 0.62 : 1;

    // A wash of the court's colour behind the sigil.
    ctx.save();
    this.roundRect(x + 5, y + 5, w - 10, h - 10, Math.max(2, radius - 3));
    ctx.clip();
    const wash = ctx.createRadialGradient(x + w / 2, y + h * 0.48, 2, x + w / 2, y + h * 0.48, w * 0.7);
    wash.addColorStop(0, `${court.color}55`);
    wash.addColorStop(1, `${court.color}00`);
    ctx.fillStyle = wash;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    // Value, top left.
    this.text(`${card.value}`, x + w * 0.12, y + h * 0.155, {
      size: h * 0.19,
      color: court.pale,
      font: SERIF,
      baseline: 'middle',
    });
    // Cost, top right, as spark pips.
    for (let i = 0; i < card.cost; i += 1) {
      this.spark(x + w - w * 0.12 - i * w * 0.085, y + h * 0.14, Math.max(3, w * 0.035), COLOR.goldBright);
    }

    // The court's own sigil, centre.
    this.drawGlyph(court.glyph, x + w / 2, y + h * (mini ? 0.5 : 0.46), Math.min(w, h) * (mini ? 0.3 : 0.27), court.color);

    // Name, bottom, when there is room: shrunk until it fits inside the frame.
    if (!mini && h > 90) {
      const name = cardName(card).toUpperCase();
      let nameSize = Math.max(7, h * 0.062);
      ctx.save();
      ctx.font = `${nameSize}px ${SANS}`;
      while (nameSize > 6 && ctx.measureText(name).width + name.length * 1.2 > w * 0.78) {
        nameSize -= 0.5;
        ctx.font = `${nameSize}px ${SANS}`;
      }
      ctx.restore();
      this.text(name, x + w / 2, y + h - h * 0.065, {
        size: nameSize,
        color: court.pale,
        font: SANS,
        align: 'center',
        spacing: 1.2,
        baseline: 'middle',
      });
      this.text(court.label.toUpperCase(), x + w / 2, y + h - h * 0.15, {
        size: Math.max(6, h * 0.048),
        color: 'rgba(232,194,122,0.62)',
        font: SANS,
        align: 'center',
        spacing: 2,
        baseline: 'middle',
      });
    }

    // A projected charge, shown while a card is hovered.
    if (opts.preview) {
      this.panel({ x: x + w / 2 - 22, y: y - 26, w: 44, h: 22 }, { fill: 'rgba(12,20,20,0.92)', stroke: COLOR.gold, radius: 11 });
      this.text(`+${opts.preview}`, x + w / 2, y - 14, { size: 13, color: COLOR.goldBright, font: SERIF, align: 'center', baseline: 'middle' });
    }
    ctx.restore();
  }

  /** The card's sigil, drawn as a shape so courts read by silhouette too. */
  drawGlyph(kind, cx, cy, size, color) {
    const ctx = this.ctx;
    const s = size * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (kind === 'flame') {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5);
      ctx.bezierCurveTo(-s * 0.5, s * 0.32, -s * 0.46, -s * 0.08, -s * 0.06, -s * 0.55);
      ctx.bezierCurveTo(-s * 0.02, -s * 0.24, s * 0.28, -s * 0.26, s * 0.26, s * 0.02);
      ctx.bezierCurveTo(s * 0.5, s * 0.3, s * 0.36, s * 0.48, 0, s * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.52);
      ctx.bezierCurveTo(s * 0.42, -s * 0.02, s * 0.44, s * 0.24, 0, s * 0.48);
      ctx.bezierCurveTo(-s * 0.44, s * 0.24, -s * 0.42, -s * 0.02, 0, -s * 0.52);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'leaf') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.52);
      ctx.bezierCurveTo(s * 0.48, -s * 0.2, s * 0.48, s * 0.22, 0, s * 0.52);
      ctx.bezierCurveTo(-s * 0.48, s * 0.22, -s * 0.48, -s * 0.2, 0, -s * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,10,10,0.55)';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(0, s * 0.36);
      ctx.stroke();
    } else {
      // A spiral gust.
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 3.1; a += 0.12) {
        const r = s * (0.06 + a * 0.055);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- gauges and controls -------------------------------------------------

  /** A labelled light bar with a lit fill and a number. */
  drawLightBar(rect, value, max, label, color) {
    const ctx = this.ctx;
    this.text(label, rect.x, rect.y - 8, { size: 10, color: COLOR.ash, font: SANS, spacing: 2 });
    this.text(`${value} / ${max}`, rect.x + rect.w, rect.y - 8, { size: 11, color: COLOR.parchment, font: SANS, align: 'right' });
    this.roundRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2);
    ctx.fillStyle = 'rgba(6,12,12,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,194,122,0.25)';
    ctx.stroke();
    const frac = Math.max(0, value / max);
    if (frac > 0) {
      this.roundRect(rect.x + 2, rect.y + 2, Math.max(2, (rect.w - 4) * frac), rect.h - 4, (rect.h - 4) / 2);
      const fill = ctx.createLinearGradient(rect.x, 0, rect.x + rect.w, 0);
      fill.addColorStop(0, color);
      fill.addColorStop(1, COLOR.goldBright);
      ctx.fillStyle = fill;
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.restore();
    }
    for (let i = 1; i < 10; i += 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(rect.x + (rect.w / 10) * i, rect.y + 3, 1, rect.h - 6);
    }
  }

  /** The ward shield, with its number when there is one. */
  drawWard(x, y, value) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(10, -6);
    ctx.lineTo(10, 4);
    ctx.quadraticCurveTo(10, 12, 0, 16);
    ctx.quadraticCurveTo(-10, 12, -10, 4);
    ctx.lineTo(-10, -6);
    ctx.closePath();
    ctx.fillStyle = value > 0 ? 'rgba(127,211,255,0.22)' : 'rgba(12,20,20,0.6)';
    ctx.fill();
    ctx.strokeStyle = value > 0 ? COLOR.ward : 'rgba(140,154,158,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    this.text(`${value}`, x, y + 2, { size: 13, color: value > 0 ? COLOR.ward : COLOR.ash, font: SERIF, align: 'center', baseline: 'middle' });
  }

  /** A row of spark pips, lit for what is left. */
  drawSparks(x, y, sparks) {
    for (let i = 0; i < 6; i += 1) {
      this.spark(x + 12 + i * 26, y, 9, i < sparks ? COLOR.goldBright : 'rgba(140,154,158,0.22)');
    }
  }

  /** A four-point spark, the game's unit of cost and energy. */
  spark(cx, cy, r, color) {
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.18, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.18, cy + r * 0.18, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.18, cy + r * 0.18, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.18, cx, cy - r);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /** A rounded action button, recorded as a hit. */
  button(rect, label, { primary = false, disabled = false, id = label } = {}) {
    const ctx = this.ctx;
    const hovered = this.hover === id && !disabled;
    this.panel(rect, {
      fill: primary ? (hovered ? 'rgba(72,48,20,0.95)' : 'rgba(46,32,16,0.9)') : 'rgba(12,20,20,0.8)',
      stroke: disabled ? 'rgba(140,154,158,0.25)' : hovered ? COLOR.goldBright : COLOR.goldDim,
      radius: 10,
    });
    this.text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, {
      size: 15,
      color: disabled ? 'rgba(140,154,158,0.5)' : primary ? COLOR.goldBright : COLOR.parchment,
      font: SANS,
      align: 'center',
      baseline: 'middle',
      spacing: 2,
    });
    if (!disabled) this.hits.push({ id, x: rect.x, y: rect.y, w: rect.w, h: rect.h, kind: 'button' });
  }

  /** The brass-bordered lantern sigil of the Warden. */
  drawLantern(cx, cy, size, lit = 1) {
    const ctx = this.ctx;
    const s = size / 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (lit > 0) {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.5);
      glow.addColorStop(0, `rgba(255,205,120,${0.5 * lit})`);
      glow.addColorStop(1, 'rgba(255,205,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-s * 1.6, -s * 1.6, s * 3.2, s * 3.2);
    }
    ctx.strokeStyle = lit > 0 ? COLOR.gold : COLOR.ash;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.6);
    ctx.lineTo(s * 0.5, -s * 0.6);
    ctx.moveTo(0, -s * 0.8);
    ctx.lineTo(0, -s * 0.6);
    ctx.moveTo(-s * 0.42, -s * 0.6);
    ctx.lineTo(-s * 0.42, s * 0.6);
    ctx.lineTo(s * 0.42, s * 0.6);
    ctx.lineTo(s * 0.42, -s * 0.6);
    ctx.moveTo(-s * 0.56, s * 0.6);
    ctx.lineTo(s * 0.56, s * 0.6);
    ctx.stroke();
    if (lit > 0) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.42);
      ctx.bezierCurveTo(-s * 0.4, s * 0.16, -s * 0.24, -s * 0.24, 0, -s * 0.44);
      ctx.bezierCurveTo(s * 0.24, -s * 0.24, s * 0.4, s * 0.16, 0, s * 0.42);
      const flame = ctx.createLinearGradient(0, -s * 0.4, 0, s * 0.4);
      flame.addColorStop(0, `rgba(255,236,180,${lit})`);
      flame.addColorStop(1, `rgba(255,138,76,${lit})`);
      ctx.fillStyle = flame;
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- screens ------------------------------------------------------------

  /** The title: wordmark, a fan of cards and the way in. */
  drawTitle(game) {
    const ctx = this.ctx;
    const t = game.time;
    // Cards behind the name.
    const teaser = ['ember-6', 'tide-3', 'thorn-5', 'gale-2', 'ember-4'].map((id) => {
      const [court, value] = id.split('-');
      return { id, court, value: Number(value), cost: Math.floor((Number(value) - 1) / 2) };
    });
    const n = teaser.length;
    for (let i = 0; i < n; i += 1) {
      const card = teaser[i];
      const off = i - (n - 1) / 2;
      const angle = off * 0.1 + Math.sin(t * 0.4 + i) * 0.012;
      const x = 640 + off * 106 - 60;
      const y = 268 + Math.abs(off) * 18 + Math.sin(t * 0.7 + i) * 3;
      ctx.save();
      ctx.translate(x + 60, y + 84);
      ctx.rotate(angle);
      ctx.translate(-(x + 60), -(y + 84));
      this.drawCard(card, x, y, 120, 168, { glow: 0.5 });
      ctx.restore();
    }
    // Wordmark.
    const titleY = 176;
    ctx.save();
    ctx.textAlign = 'center';
    const shine = ctx.createLinearGradient(0, titleY - 60, 0, titleY + 20);
    shine.addColorStop(0, '#fff2cf');
    shine.addColorStop(0.5, COLOR.gold);
    shine.addColorStop(1, '#a9823f');
    ctx.fillStyle = shine;
    ctx.font = `700 84px ${SERIF}`;
    ctx.shadowColor = 'rgba(255,190,110,0.55)';
    ctx.shadowBlur = 34;
    ctx.fillText('LANTERNFALL', 640, titleY);
    ctx.restore();
    this.text('A DUEL AT THE WICK', 640, 214, { size: 15, color: COLOR.parchment, font: SANS, align: 'center', spacing: 6 });

    this.button(TITLE_BUTTONS.begin, 'BEGIN THE DUEL', { primary: true, id: 'begin' });
    this.button(TITLE_BUTTONS.help, 'HOW TO PLAY', { id: 'titlehelp' });
    this.text('play with the mouse, or 1-8 · Enter · G · Space', 640, 660, {
      size: 12,
      color: 'rgba(140,154,158,0.7)',
      font: SANS,
      align: 'center',
      spacing: 1,
    });
    this.drawEffects(game.effects);
  }

  /** The win or loss screen over the finished table. */
  drawEnding(game, won) {
    const ctx = this.ctx;
    const duel = game.duel;
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,9,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
    const panel = { x: 360, y: 120, w: 560, h: 520 };
    this.panel(panel, { fill: 'rgba(10,18,18,0.92)', stroke: won ? 'rgba(232,194,122,0.55)' : 'rgba(120,140,140,0.4)', radius: 16 });
    this.drawLantern(640, 196, 70, won ? 1 : 0.25);
    this.text(won ? 'THE LANTERN FLARES' : 'YOUR WICK FADES', 640, 286, {
      size: won ? 40 : 38,
      color: won ? COLOR.goldBright : '#a9b6b8',
      font: SERIF,
      align: 'center',
      spacing: 3,
    });
    this.text(won ? 'The Warden bows. The Wick is yours tonight.' : 'The Warden gathers your last ember.', 640, 320, {
      size: 14,
      color: COLOR.ash,
      font: SANS,
      align: 'center',
      italic: true,
    });
    const stats = duel.stats;
    const rows = [
      ['Turns survived', `${stats.turns}`],
      ['Cards laid', `${stats.cardsPlayed}`],
      ['Combos struck', `${stats.combos}`],
      ['Biggest Hearth', `${stats.maxCharge}`],
      [won ? 'Light remaining' : 'Warden light left', won ? `${duel.you.light}` : `${duel.warden.light}`],
    ];
    rows.forEach((row, i) => {
      const y = 372 + i * 32;
      this.text(row[0], 430, y, { size: 13, color: COLOR.ash, font: SANS });
      this.text(row[1], 850, y, { size: 15, color: COLOR.parchment, font: SERIF, align: 'right' });
      if (i < rows.length - 1) {
        ctx.fillStyle = 'rgba(232,194,122,0.12)';
        ctx.fillRect(430, y + 12, 420, 1);
      }
    });
    this.button(END_BUTTON, won ? 'PLAY AGAIN' : 'TRY AGAIN', { primary: true, id: 'again' });
    this.drawEffects(game.effects);
  }

  /** The how-to-play parchment. */
  drawHelp(game) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,7,0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const panel = { x: 250, y: 60, w: 780, h: 600 };
    this.panel(panel, { fill: 'rgba(14,22,22,0.97)', stroke: 'rgba(232,194,122,0.5)', radius: 14 });
    this.text('HOW TO PLAY', 640, 112, { size: 26, color: COLOR.goldBright, font: SERIF, align: 'center', spacing: 4 });
    const lines = [
      ['The duel', `Burn the Warden's lantern to 0 before your own light runs out. Both start with ${BALANCE.light}.`],
      ['Your turn', `Gain ${BALANCE.sparksPerTurn} sparks (max ${BALANCE.sparksMax}) and draw ${BALANCE.drawPerTurn} cards. Cards cost sparks: 0 for 1-2, 1 for 3-4, 2 for 5-6.`],
      ['The Hearth', 'Lay cards into your Hearth. Their values stack into charge; ending the turn strikes with it.'],
      ['Combos', "Same court in a row: RESONANCE, doubled, with the court's own gift. Same value: ECHO, draw one."],
      ['', 'Opposed courts (Ember/Tide, Thorn/Gale): CLASH, +2 charge but the Warden strikes +1. All four courts: PRISM, +4 and a spark.'],
      ['Wards', 'Right-click a card or press G to set it aside: its value absorbs the next strike.'],
      ['The Warden', 'It plays an open hand. Read its cards, watch its intent, and ward what it is about to do.'],
    ];
    let y = 160;
    for (const [head, body] of lines) {
      if (head) {
        this.text(head.toUpperCase(), 300, y, { size: 12, color: COLOR.gold, font: SANS, spacing: 2 });
        y += 20;
      }
      const drawn = this.wrap(body, 300, y, 640, { size: 14, color: COLOR.parchment, font: SANS, line: 21 });
      y += 16 + drawn * 21;
    }
    this.button(HELP_CLOSE, 'CLOSE', { id: 'closehelp' });
    ctx.restore();
  }

  // ---- effects ------------------------------------------------------------

  /** Embers, floating words, banners and the strike flash. */
  drawEffects(effects) {
    const ctx = this.ctx;
    for (const p of effects.particles) {
      const fade = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + fade * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of effects.floats) {
      const fade = Math.min(1, (f.life / f.maxLife) * 1.8);
      ctx.globalAlpha = Math.max(0, fade);
      this.text(f.text, f.x, f.y, {
        size: f.size,
        color: f.color,
        font: SERIF,
        align: 'center',
        baseline: 'middle',
        shadow: true,
      });
    }
    ctx.globalAlpha = 1;
    for (const b of effects.banners) {
      const t = b.life / b.maxLife;
      const appear = Math.min(1, t * 6);
      const fade = Math.min(1, (1 - t) * 4);
      ctx.globalAlpha = Math.min(appear, fade) * 0.95;
      const y = 300;
      ctx.save();
      ctx.fillStyle = 'rgba(8,14,14,0.78)';
      ctx.fillRect(0, y - 34, VIEW.width, 68);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.moveTo(280, y - 34);
      ctx.lineTo(1000, y - 34);
      ctx.moveTo(280, y + 34);
      ctx.lineTo(1000, y + 34);
      ctx.stroke();
      ctx.restore();
      this.text(b.label, 640, y - 4, { size: 30, color: b.color, font: SERIF, align: 'center', spacing: 6, shadow: true });
      this.text(b.line, 640, y + 22, { size: 13, color: COLOR.parchment, font: SANS, align: 'center', italic: true });
    }
    ctx.globalAlpha = 1;
  }

  // ---- small helpers ------------------------------------------------------

  /** A rounded rectangle path on the context. */
  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /** A filled, outlined panel. */
  panel(rect, { fill = 'rgba(10,18,18,0.8)', stroke = 'rgba(232,194,122,0.3)', radius = 10 } = {}) {
    const ctx = this.ctx;
    this.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /** One line of text with the game's type defaults. */
  text(str, x, y, { size = 14, color = COLOR.parchment, font = SANS, align = 'left', baseline = 'alphabetic', spacing = 0, italic = false, shadow = false } = {}) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${italic ? 'italic ' : ''}${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.letterSpacing = `${spacing}px`;
    if (shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 8;
    }
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  /** Word-wrapped text within `width`, returning how many lines it drew. */
  wrap(str, x, y, width, { size = 14, color = COLOR.parchment, font = SANS, line = 20 } = {}) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${size}px ${font}`;
    const words = str.split(' ');
    let row = '';
    let cursor = y;
    let count = 0;
    for (const word of words) {
      const test = row ? `${row} ${word}` : word;
      if (ctx.measureText(test).width > width && row) {
        this.text(row, x, cursor, { size, color, font });
        count += 1;
        row = word;
        cursor += line;
      } else {
        row = test;
      }
    }
    if (row) {
      this.text(row, x, cursor, { size, color, font });
      count += 1;
    }
    ctx.restore();
    return count;
  }
}

export { COMBO_TEXT };
