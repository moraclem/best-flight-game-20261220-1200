# Rime Line — wing-icing flight

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Bounty: https://make.fun/bounty/best-flight-game-20261220-1200

A flight game about one physical consequence: **wing ice**. Fly inside the cold
cloud deck and rime ice grows on your leading edges — visible on the wing, and
on the ICE gauge. Ice raises your stall speed, adds drag, and makes the controls
heavy, so every sortie is an altitude-vs-ice-vs-fuel decision: descend into warm
air, cross a golden sun-break to melt, or crack the de-ice boots (limited
charges, cooldown, fuel cost) before the stall margin runs out. Then land the
strip.

6,912 verified sorties = 12 routes × 9 cold fronts × 4 aircraft × 4 seasons ×
4 objectives (ring run, precision landing, delivery window, ice-escape climb),
counted unique by the generator itself on the mission board.

## Play

Serve `game/` with any static server and open `index.html` — no network, no
libraries, vanilla canvas.

- W/S throttle · ↑/↓ pitch · A/D bank · Q/E rudder
- SPACE/B de-ice boots · C chase/cockpit camera · P pause · R restart
- Mouse drag steers, wheel is throttle; on the mission board ←/→ route, ↑/↓ front,
  1–4 aircraft, Q/E season, TAB objective, ENTER launches.

## Layout

- `game/src/flight-model.js` — throttle/drag/pitch/bank/stall, landing judgement
- `game/src/icing.js` — accretion, melting, sun-breaks, boots, ice penalties
- `game/src/terrain.js` — the heightfield both renderer and flight model read
- `game/src/renderer.js` — software-3D valley, town, strip, rings, cloud deck
- `game/src/aircraft.js` / `cockpit.js` / `hud.js` — plane, gauges, HUD + board
- `game/src/missions.js` — the sortie generator and its verified count
- `main.ts` — hands `game/` + `screenshots/` + `dossier.json` to the grader
