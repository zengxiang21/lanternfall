// Lanternfall: the session. It owns the duel, the screens, the effects and
// the clock, routes input to the right action, and lets the Warden take its
// turn a beat at a time so the table can show each card land.

import { BALANCE, LAYOUT, VIEW } from './config.js';
import { COURTS } from './cards.js';
import { Table, SCREEN, handLayout, hearthLayout } from './render.js';
import { COMBO_TEXT, createDuel, endTurn, playCard, totalCharge, wardCard, WARDEN, YOU } from './rules.js';
import { advanceWarden, previewWardenStrike } from './warden.js';
import { Effects } from './fx.js';
import { Sound } from './audio.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const table = new Table(ctx);
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const baseSeed = Number(params.get('seed')) || 1;

/** Everything the session knows, read by the renderer as one object. */
const game = {
  screen: SCREEN.TITLE,
  duel: createDuel(baseSeed),
  effects: new Effects(),
  sound: new Sound(),
  hover: null,
  hoverIndex: -1,
  selectedIndex: -1,
  help: false,
  muted: false,
  intent: null,
  wardenTimer: 0,
  wardenWindup: false,
  overTimer: -1,
  time: 0,
  seed: baseSeed,
  shots: Boolean(shotName),
  frozen: false,
};

// ---- the stage ------------------------------------------------------------

/** Fit the 1280x720 stage into the window, keeping its proportions. */
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const scale = Math.min(width / VIEW.width, height / VIEW.height);
  table.viewport = {
    scale,
    ox: (width - VIEW.width * scale) / 2,
    oy: (height - VIEW.height * scale) / 2,
    dpr,
  };
}

/** Draw one frame of the session. */
function frame() {
  const vp = table.viewport;
  // Fill the letterbox with the table's own night before drawing the stage.
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  ctx.fillStyle = '#060a0c';
  ctx.fillRect(0, 0, canvas.width / vp.dpr, canvas.height / vp.dpr);
  ctx.setTransform(vp.dpr * vp.scale, 0, 0, vp.dpr * vp.scale, vp.dpr * vp.ox, vp.dpr * vp.oy);
  table.hover = game.hover;
  table.draw(game);
}

// ---- the duel's events, made visible --------------------------------------

/** Where a side's Hearth card sits on the stage, for bursts and numbers. */
function hearthCenter(side, index) {
  const player = game.duel[side];
  const geo = side === WARDEN ? LAYOUT.wardenHearth : LAYOUT.youHearth;
  const rows = hearthLayout(player.hearth, geo);
  const row = rows[Math.max(0, Math.min(index, rows.length - 1))];
  return row ? { x: row.x + row.w / 2, y: row.y + row.h / 2 } : { x: geo.x, y: geo.y + geo.cardH / 2 };
}

/** Where a side's light bar sits. */
function lightCenter(side) {
  const bar = side === YOU ? LAYOUT.youBar : LAYOUT.wardenBar;
  return { x: bar.x + bar.w / 2, y: bar.y + bar.h / 2 };
}

/** The colour of a combo's banner. */
function comboColor(kind) {
  return { resonance: '#ffc79a', echo: '#a9dcff', clash: '#ff8a4c', prism: '#ffe3a6' }[kind] ?? '#e8c27a';
}

/** Play the table's reaction to a list of rule events. */
function processEvents(events) {
  for (const event of events) {
    if (event.type === 'play') {
      const player = game.duel[event.side];
      const laid = player.hearth[player.hearth.length - 1];
      if (laid) {
        laid.pop = 0;
        game.effects.tween(0.28, (progress) => {
          laid.pop = progress;
        });
      }
      const at = hearthCenter(event.side, player.hearth.length - 1);
      game.effects.burst(at.x, at.y, 16, COURTS[event.card.court].color, 0.8);
      game.sound.lay(event.card.court, totalCharge(player.hearth));
      if (event.combos.length > 0) {
        const label = event.combos.map((kind) => COMBO_TEXT[kind].label).join(' + ');
        game.effects.banner(label, COMBO_TEXT[event.combos[event.combos.length - 1]].line, comboColor(event.combos[event.combos.length - 1]));
        for (const kind of event.combos) game.sound.combo(kind);
      }
      refreshIntent();
    } else if (event.type === 'draw') {
      game.sound.draw();
    } else if (event.type === 'ward') {
      const at = lightCenter(event.side);
      game.effects.floatText(at.x + 180, at.y, `+${event.amount} WARD`, '#7fd3ff', 20, 1.1);
      game.sound.ward();
    } else if (event.type === 'sparks') {
      game.effects.floatText(300, 432, `+${event.amount} SPARK`, '#ffe3a6', 18, 1);
    } else if (event.type === 'strike') {
      const target = lightCenter(event.target);
      const toward = event.target === YOU ? -1 : 1;
      if (event.damage > 0) {
        game.effects.burst(target.x, target.y, 30 + event.damage, '#ff8a4c', 1.2);
        game.effects.floatText(target.x, target.y - 18, `-${event.damage}`, '#ff8a4c', 34 + Math.min(18, event.damage), 1.4);
        game.effects.shakeScreen(3 + event.damage * 0.5, 0.36);
        game.sound.strike(event.damage);
      } else {
        game.effects.floatText(target.x, target.y - 18, 'HELD', '#7fd3ff', 24, 1.2);
        game.effects.burst(target.x, target.y, 14, '#7fd3ff', 0.7);
        game.sound.ward();
      }
      if (event.absorbed > 0) game.effects.floatText(target.x + toward * 40, target.y + 22, `${event.absorbed} warded`, '#7fd3ff', 16, 1.2);
    } else if (event.type === 'turn') {
      game.sound.turn();
      refreshIntent();
    } else if (event.type === 'over') {
      game.overTimer = 1.2;
      if (event.winner === YOU) game.sound.win();
      else game.sound.lose();
    }
  }
}

/** Keep the Warden's shown intent current with the table. */
function refreshIntent() {
  const duel = game.duel;
  if (duel.phase !== 'play') {
    game.intent = null;
  } else if (duel.turn === WARDEN) {
    game.intent = totalCharge(duel.warden.hearth) + duel.warden.nextStrikeBonus;
  } else {
    game.intent = previewWardenStrike(duel).total;
  }
}

// ---- the Warden's turn ----------------------------------------------------

/** Let the Warden take one beat of its turn when its timer comes up. */
function wardenTick(dt) {
  game.wardenTimer -= dt;
  if (game.wardenTimer > 0) return;
  if (game.wardenWindup) {
    game.wardenWindup = false;
    processEvents(endTurn(game.duel));
    game.wardenTimer = 0.9;
    return;
  }
  const { action, events } = advanceWarden(game.duel);
  processEvents(events);
  if (action.kind === 'strike') {
    game.wardenWindup = true;
    game.wardenTimer = 0.55;
  } else {
    game.wardenTimer = 0.62;
  }
}

// ---- the session's clock --------------------------------------------------

/** Advance the session by `dt` seconds. */
function update(dt) {
  if (game.frozen) return;
  game.time += dt;
  game.effects.update(dt);
  if (game.screen !== SCREEN.PLAY || game.help) return;
  if (game.overTimer > 0) {
    game.overTimer -= dt;
    if (game.overTimer <= 0) finishDuel();
    return;
  }
  if (game.duel.turn === WARDEN && game.duel.phase === 'play') wardenTick(dt);
}

/** Move from the finished table to the win or loss screen. */
function finishDuel() {
  game.overTimer = -1;
  const won = game.duel.winner === YOU;
  game.screen = won ? SCREEN.WIN : SCREEN.LOSS;
  game.effects.banners = [];
  if (won) {
    game.effects.burst(640, 200, 80, '#ffe3a6', 1.6);
    game.effects.burst(640, 200, 40, '#ff8a4c', 1.2);
  } else {
    game.effects.burst(640, 200, 26, '#8c9a9e', 0.5);
  }
}

// ---- what the player can do ----------------------------------------------

/** Start a fresh duel and go to the table. */
function startDuel() {
  game.seed = (game.seed * 7 + 13) >>> 0;
  game.duel = createDuel(game.seed);
  game.screen = SCREEN.PLAY;
  game.help = false;
  game.selectedIndex = -1;
  game.hoverIndex = -1;
  game.overTimer = -1;
  game.wardenTimer = 0.9;
  game.wardenWindup = false;
  game.effects = new Effects();
  game.sound.startAmbience();
  refreshIntent();
}

/** Lay the selected hand card, if it can be laid. */
function playSelected() {
  const duel = game.duel;
  if (game.selectedIndex < 0 || game.selectedIndex >= duel.you.hand.length) return;
  const events = playCard(duel, YOU, game.selectedIndex);
  if (events.length > 0) {
    game.selectedIndex = -1;
    processEvents(events);
  } else {
    game.sound.tone(130, 0.12, { type: 'square', gain: 0.05 });
  }
}

/** Set the selected hand card aside as a Ward. */
function wardSelected() {
  const duel = game.duel;
  if (game.selectedIndex < 0 || game.selectedIndex >= duel.you.hand.length) return;
  const events = wardCard(duel, YOU, game.selectedIndex);
  if (events.length > 0) {
    game.selectedIndex = -1;
    processEvents(events);
  }
}

/** End the player's turn. */
function passTurn() {
  if (game.duel.turn !== YOU || game.duel.phase !== 'play') return;
  game.selectedIndex = -1;
  processEvents(endTurn(game.duel));
}

/** Click on a recorded region. */
function onClick(hit) {
  game.sound.ensure();
  if (!hit) return;
  if (hit.kind === 'hand') {
    if (game.duel.turn === YOU && game.duel.phase === 'play' && !game.help) {
      const events = playCard(game.duel, YOU, hit.index);
      if (events.length > 0) {
        game.selectedIndex = -1;
        processEvents(events);
      } else {
        game.sound.tone(130, 0.12, { type: 'square', gain: 0.05 });
      }
    }
    return;
  }
  if (hit.id === 'endturn') {
    passTurn();
    return;
  }
  if (hit.id === 'begin' || hit.id === 'again') {
    game.sound.click();
    startDuel();
    return;
  }
  if (hit.id === 'help' || hit.id === 'titlehelp') {
    game.sound.click();
    game.help = true;
    return;
  }
  if (hit.id === 'closehelp') {
    game.sound.click();
    game.help = false;
    return;
  }
  if (hit.id === 'mute') {
    game.muted = !game.muted;
    game.sound.setEnabled(!game.muted);
    if (!game.muted) game.sound.ensure();
  }
}

/** Right-click: set a hand card aside as a Ward. */
function onRightClick(hit) {
  if (hit && hit.kind === 'hand' && game.duel.turn === YOU && game.duel.phase === 'play' && !game.help) {
    const events = wardCard(game.duel, YOU, hit.index);
    if (events.length > 0) {
      game.selectedIndex = -1;
      processEvents(events);
    }
  }
}

/** Hover: keep the hand index under the pointer for lift and previews. */
function onHover(hit) {
  const next = hit ? hit.id : null;
  if (next !== game.hover && hit && hit.kind === 'hand') game.sound.hover();
  game.hover = next;
  game.hoverIndex = hit && hit.kind === 'hand' ? hit.index : -1;
}

/** Keyboard: shortcuts for every mouse action. */
function onKey(key) {
  game.sound.ensure();
  if (key === 'm') {
    game.muted = !game.muted;
    game.sound.setEnabled(!game.muted);
    return;
  }
  if (key === 'h' || key === '?') {
    game.help = !game.help;
    return;
  }
  if (game.help) {
    if (key === 'escape') game.help = false;
    return;
  }
  if (game.screen === SCREEN.TITLE || game.screen === SCREEN.WIN || game.screen === SCREEN.LOSS) {
    if (key === 'enter' || key === ' ') startDuel();
    return;
  }
  const duel = game.duel;
  if (duel.turn !== YOU || duel.phase !== 'play') return;
  const count = duel.you.hand.length;
  if (key >= '1' && key <= '8') {
    const index = Number(key) - 1;
    if (index < count) {
      game.selectedIndex = index;
      game.sound.click();
    }
  } else if (key === 'arrowleft') {
    game.selectedIndex = Math.max(0, (game.selectedIndex < 0 ? count : game.selectedIndex) - 1);
  } else if (key === 'arrowright') {
    game.selectedIndex = Math.min(count - 1, game.selectedIndex + 1);
  } else if (key === 'enter') {
    playSelected();
  } else if (key === 'g') {
    wardSelected();
  } else if (key === ' ') {
    passTurn();
  }
}

// ---- boot ----------------------------------------------------------------

bindInput(canvas, table, { hover: onHover, click: onClick, right: onRightClick, key: onKey });
window.addEventListener('resize', resize);
resize();
refreshIntent();

game.emit = processEvents;
if (shotName) {
  stageShot(shotName, game);
  game.frozen = true;
} else {
  game.sound.setEnabled(true);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  frame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// The status line for screen readers follows the duel.
const live = document.getElementById('live');
setInterval(() => {
  const duel = game.duel;
  if (!duel) return;
  live.textContent = `Your light ${duel.you.light}, the Warden's ${duel.warden.light}. ${duel.turn === YOU ? 'Your turn' : "The Warden's turn"}.`;
}, 1200);

export { game };
