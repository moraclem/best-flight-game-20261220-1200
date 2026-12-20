# GALE HARBOR: 8 sorties, 3 storm fronts, 12 refits, 6-part damage — rescue flying boat holding the strait against the monsoon wall

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Bounty: https://make.fun/bounty/best-flight-game-20261220-1200

A rescue flying boat, a strait of islands, and a monsoon wall marching in from
the west. Fly eight sorties across three storm fronts: thread harbour gates,
scoop water and drop it on a hillside fire, land beside a raft and bring the
crew home, take the mail into a gusting crosswind, photograph the storm wall
from inside the rain, round the far beacon on a fuel decision, fetch a surgeon
at dusk, and punch through the typhoon's shoulder. Between sorties, spend
salvage on twelve refits and mind six damageable parts of the airframe.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no build step.

- **Ops board:** ↑/↓ choose a sortie, ENTER fly, click a refit to buy it.
- **Throttle:** W/S (or mouse wheel, 9 full, 0 idle)
- **Stick:** ←/→ or A/D roll, ↑ pull to climb, ↓ push to descend; Q/E rudder
- **V** toggles mouse steering
- **B** hold on the water at speed to scoop, **X** drop the tank
- **F** flaps, **SPACE** brake, **C** chase/cockpit camera, **H** help,
  **P** pause, **M** mute, **R** restart sortie, **ESC** back to the board

Watch the stall, the fuel gauge and the west wind. She lands on water and on
the strip; hard arrivals are billed to hull, wings, engines, tail and floats.

## Layout

- `game/` — the static game (ES modules, software 3D on canvas, WebAudio)
- `screenshots/` — cover first, then cockpit, ops board, and the scoop run
- `main.ts` — copies `game/` + `screenshots/` to the output and writes
  `dossier.json` via `vendor/makefun-game.ts`
