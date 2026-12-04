# Starward Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lhj289902417-glitch/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lhj289902417-glitch/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

You are the cartographer of a small survey ship, and the chart is blank.
Fourteen named worlds wait in a seeded star map — an ocean planet with no
shore, a golden ringed giant, a ruined ringworld someone charted before you,
an aurora crown at the far edge. Fly out, hold your scanner on each world,
and ink every one into the discovery log.

Fuel makes every route a decision. Thrust and drift carry you; braking costs
fuel too. Asteroid fields guard the rich middle reaches, and the Ember Storm
burns hull but hides a shortcut. Two stations — Lantern Dock and Farshore
Relay — refuel and repair you for free, and trade science for a stronger ion
engine, a longer scanner, and a deeper tank. Chart all fourteen worlds to
finish the voyage; lose the hull or drift dry and the chart stays unfinished.

## How to play

- **WASD / arrow keys** — thrust (the ship drifts; plan your stops)
- **Shift** — boost · **Space** — retro-brake
- **Hold E** (or hold the mouse) near a world — scan it into the log
- **Click** a planet or station — plot a dashed course to it
- **F** near a station — dock, refuel, repair · **1 / 2 / 3** — buy upgrades
- **P** pause · **M** mute · **R** restart the voyage

The HUD keeps fuel, hull and science in view at all times, the discovery log
records every find with its field note, and the star-chart minimap shows what
is charted, what is targeted, and where the storm sits. All art is drawn on a
canvas and every sound — thrust hum, scan ping, discovery chime — is
synthesized with WebAudio. No assets, no network, no fonts to load.

## Run it

Play in a browser by serving the `game/` folder with any static server, e.g.:

```sh
cd game && python3 -m http.server 8000
# then open http://localhost:8000/
```

Build the competition output (copies `game/` and `screenshots/` and writes
`dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

Staged scenes for screenshots live behind URL parameters:
`?scene=cover`, `?scene=scan`, `?scene=discovery`, `?scene=station`.
