# SIEGEWORKS — Build the trebuchet. Break the castle.

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lycann666/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lycann666/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built for [make.fun's "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

![SIEGEWORKS](screenshots/1-cover.png)
![Build](screenshots/3-build.png)
![Fire](screenshots/2-flight.png)

A physics sandbox siege game: build a trebuchet part by part on the yard,
then loose stones at a procedurally built castle and bring its keep down.

## How to play

1. **Build mode** — pick a part from the toolbar (base, throwing arm,
   counterweight, wheels, sling, brace) and click the yard to place it on
   the grid. `R` rotates, arrow keys nudge, `Del` removes. Every part changes
   the throw: a longer arm flies farther, a heavier counterweight hits
   harder.
2. **Fire mode** — press **To fire mode** (or `F`). Drag on the yard or use
   the sliders to set the angle and power; the dotted arc shows the true
   flight path. Press **FIRE!** (or `Space`).
3. **Break the keep** — knock the flag down or smash enough of the wall.
   Score: 100 per block down, plus 250 per stone left over. Between shots
   you can rebuild and upgrade. Three keeps, each farther, taller, and
   heavier than the last.

## Tech

- Static files under `game/`, no build step, no network requests.
- Physics: [Matter.js](https://brm.io/matter-js/) 0.20.0, vendored as
  `game/vendor/matter.min.js`. All game logic is original code in
  `game/src/`, one job per file: `physics.js` (engine), `trebuchet.js`
  (assembly + throw), `castle.js` (procedural castle), `projectiles.js`
  (stone + trajectory), `particles.js` (dust/debris), `render.js` (canvas
  art), `input.js`, `ui.js`, `audio.js` (WebAudio synth), `levels.js`,
  `main.js` (loop + state machine).
- Sound is synthesized with WebAudio — no audio files.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Credits

SIEGEWORKS is an original game by lycann, built for the make.fun
"best physics sandbox game" bounty. Art, sounds, and levels are original.
Physics engine: Matter.js (MIT).
