# Every Crate You Drop Makes Her Lighter — 2,304 Sorties

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/moraclem/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Bounty: https://make.fun/bounty/best-flight-game-20261220-1200

A bush-flying game about one physical fact: **mass changes how she flies.**
Take off with a 420 kg crate slung under the belly and she stalls at 61 kt,
climbs like a piano, and rolls through treacle. Press Space over the drop
field and the crate falls away — stall speed drops to 53 kt in the same
second, the nose rises, and she climbs and banks like a different aeroplane.
Every sortie is that decision: carry it, drop it true, then bring her home
light and land slow.

## The counted scale

**2,304 sorties** = 12 mission kinds × 8 valleys × 6 aircraft × 4
weather/fault sets. Every combination is generated deterministically from
its index (seeded rings, drop zones, fuel and pay), listed on the ops board,
and flyable. The board shows the formula and the count; nothing is padded.

- **12 mission kinds:** gate threading, crate drop, water over fire, mail
  run crosswind, photo pass, rescue landing, beacon race, dusk lights,
  canyon run, escort waypoints, engine-out glide, storm penetration.
- **8 valleys:** Kestrel Vale, Brine Coast, Anvil Range, Saffron Basin,
  Marrow Canyon, Tarn Lakes, Ember Foothills, Northlight Shelf — each with
  its own ridge height, coastline, town and dusk.
- **6 aircraft:** Mule K-2, Sparrow S-1, Oxcart O-4, Kite K-7, Badger B-3,
  Heron H-5 — different empty mass, power and wing, so the same crate is a
  different problem in each.
- **4 weather/fault sets:** clear morning; crosswind with a rough magneto;
  gust front with a sticky trim tab; storm cell with a weak fuel pump.
- **12 refits** bought with salvage between sorties (coarse-pitch prop,
  longer wing tips, balsa crate frames, bush gear, belly tank, trim servo,
  bubble canopy, cargo rail, spray bar, dusk lamps, patch kit, salvage
  winch), saved in `localStorage`.
- **6 damage parts** — left wing, right wing, tail, engine, gear, prop —
  each with a handling consequence: a hurt wing pulls the roll trim, bent
  gear punishes the next landing, a dead engine turns the sortie into a
  glide.

## How to play

Open `game/index.html` in desktop Chrome (any static server works; no
network, no build step). You start on the ops board: browse the generated
sorties, check the damage diagram, spend salvage, then fly.

| Key | Action |
| --- | --- |
| ↑ / ↓ or W / S | pitch (S climbs, W dives — like a stick) |
| ← / → or A / D | roll into the turn |
| mouse held | steer toward the pointer |
| Shift / Ctrl, mouse wheel | throttle up / down |
| Space | drop the crate / water |
| C | cockpit ↔ chase view |
| B | ops board |
| P | pause |
| R | restart sortie |
| M | mute |
| H | help |

Throttle and turn discipline matter: bank hard while heavy and slow and she
stalls; dive to buy speed back. Fuel burns faster at full throttle, the
wind pushes you off the drop line, and a heavy or fast touchdown bends gear
or worse. Landings and crashes say what happened, in words, on the banner.

## Screens

- **Chase view** — the built aircraft large in frame (wings, tail, canopy,
  prop blur, roundels, gear, the labelled crate underneath), relief terrain
  with patchwork fields, coast, town and runway below, the ring and drop
  target ahead, ALT/SPD/HDG and the payload/stall gauge across the top.
- **Cockpit view** — lit gauges (speed, altimeter, artificial horizon,
  fuel, RPM), compass tape, slip ball, throttle quadrant, and the payload
  placard, with terrain and ring still in the windscreen.
- **Ops board** — the 2,304-sortie roster, aircraft card, six-part damage
  diagram, refit shelf and salvage.
- **The drop** — crate away under its parachute, banner reading the exact
  mass and stall-speed change as she climbs out light.

Audio is WebAudio oscillators only: engine hum pitched with throttle, wind
rush with speed, and outcome stings. Source is split one job per file under
`game/src/` (generator, terrain, flight model, missions, renderer, aircraft,
cockpit, HUD, board, input, audio, save, main). Screenshot scenes are
deterministic: `?shot=cover`, `?shot=cockpit`, `?shot=board` and
`?shot=drop` compose the exact frames in `screenshots/`.
