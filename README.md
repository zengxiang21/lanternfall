# Lanternfall

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zengxiang21/lanternfall/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zengxiang21/lanternfall/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Lanternfall is a card duel at the Wick, played against the Warden of the Lantern. You both start with 70 light. Each turn you gain sparks and draw cards, then lay cards into your Hearth: their values stack into charge, and ending the turn strikes with it. Neighbouring cards combine - the same court in a row is a Resonance (doubled, and each court has its own gift), the same value is an Echo (draw one), opposed courts Clash (+2 charge, but the Warden strikes +1), and all four courts at once is a Prism (+4 and a spark). Any card can instead be set aside as a Ward, absorbing the next strike. The Warden plays an open hand: read its cards and its next strike, and decide when to race and when to hold.

Everything is original: the courts, the cards, the art (drawn in code), the sounds (synthesised with WebAudio) and the music.

## Run it

```sh
node serve.mjs
# then open http://127.0.0.1:8080
```

Play with the mouse, or with the keyboard: `1`-`8` pick a card, `Enter` lay it, `G` set it aside as a Ward, `Space` end the turn, `H` help, `M` mute.

The game is plain static files under `game/`: any static server will do, and `game/index.html` opens in a desktop browser.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the output directory and writes the dossier with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
