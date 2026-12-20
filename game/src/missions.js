// missions.js — eight sorties, three fronts, twelve refits, fourteen feats.
// Each sortie is a chain of legs with different goals: gates, scooping, rescue,
// crosswind landings, a photo pass on the storm edge, a fuel decision, and worse.

import { RUNWAY, MEDEVAC_STRIP, FIRE_HILL, RAFT_SPOT, FAR_BEACON, LIGHTHOUSE } from './terrain.js';

export const REFITS = [
  { key: 'tank', name: 'Long-range tank', cost: 40, blurb: '45% more fuel aboard' },
  { key: 'hull', name: 'Reinforced hull', cost: 45, blurb: 'hard arrivals hurt half' },
  { key: 'engines', name: 'Uprated radials', cost: 60, blurb: 'thrust and cruise up' },
  { key: 'wing', name: 'Slotted leading edge', cost: 50, blurb: 'stalls later, steadier' },
  { key: 'scoop', name: 'Wide-mouth scoops', cost: 35, blurb: 'tank fills twice as fast' },
  { key: 'flaps', name: 'Big Fowler flaps', cost: 38, blurb: 'slower, kinder approaches' },
  { key: 'radar', name: 'Harbour radar', cost: 42, blurb: 'marker shows in rain' },
  { key: 'pump', name: 'Bilge pumps', cost: 30, blurb: 'hull seals itself slowly' },
  { key: 'floats', name: 'Armoured floats', cost: 28, blurb: 'wingtip dips forgiven' },
  { key: 'lights', name: 'Landing lamps', cost: 26, blurb: 'strip finds you at dusk' },
  { key: 'props', name: 'Three-blade props', cost: 48, blurb: 'bite harder, low speed' },
  { key: 'radio', name: 'Long-wire radio', cost: 24, blurb: 'earlier ops warnings' },
];

export const FEATS = [
  'First ring clean', 'Scoop at full step', 'Fire out in one drop', 'Raft crew dry',
  'Crosswind greaser', 'Photo inside the rain', 'Diverted and lived', 'Pushed home on fumes',
  'Dusk arrival', 'Eye-wall gate', 'No damage all sortie', 'Fuel to spare',
  'Stall recovered low', 'Harbour circuit under par',
];

const ring = (x, y, z, heading, radius = 46) => ({ x, y, z, heading, radius });

export const SORTIES = [
  {
    name: 'Sortie 1 — Harbour Rings',
    front: 0, reward: 55, par: 150,
    brief: 'Thread five gates over the harbour and put her back on the water. Learn her throttle hand.',
    spawn: { x: -1500, y: 240, z: -500, yaw: 0.9, speed: 42, throttle: 0.62 },
    rings: [ring(-900, 230, 100, 0.9), ring(-350, 270, 650, 1.1), ring(350, 300, 950, 1.5),
      ring(950, 260, 700, 2.4), ring(1050, 210, 0, 3.0)],
    legs: [
      { kind: 'rings', label: 'Thread the five harbour gates' },
      { kind: 'landWater', label: 'Land on the harbour water', x: -500, z: 250, dist: 900 },
    ],
    debrief: 'The harbourmaster nods once. From him, that is a parade.',
  },
  {
    name: 'Sortie 2 — Fire on the North Hill',
    front: 0, reward: 80, par: 240,
    brief: 'Scoop a tankful off the channel, climb, and drop it on the hillside fire. Twice if you must.',
    spawn: { x: -300, y: 320, z: 900, yaw: 0.1, speed: 46, throttle: 0.66 },
    fire: { x: FIRE_HILL.x, z: FIRE_HILL.z, strength: 1 },
    legs: [
      { kind: 'scoop', label: 'Land, scoop a full tank (hold B on the step)' },
      { kind: 'dropFire', label: 'Drop on the fire (X over the flames)', x: FIRE_HILL.x, z: FIRE_HILL.z, dist: 330 },
      { kind: 'landWater', label: 'Return and land in the harbour', x: -500, z: 250, dist: 1000 },
    ],
    debrief: 'Steam, ash, and a hillside that will be green again by spring.',
  },
  {
    name: 'Sortie 3 — The Raft',
    front: 0, reward: 95, par: 260,
    brief: 'A fishing crew is in a raft off the skerry. Land beside them, stop, take them aboard, bring them home.',
    spawn: { x: -200, y: 300, z: 300, yaw: -0.7, speed: 44, throttle: 0.62 },
    raft: { x: RAFT_SPOT.x, z: RAFT_SPOT.z },
    legs: [
      { kind: 'stopNear', label: 'Land and stop beside the raft', x: RAFT_SPOT.x, z: RAFT_SPOT.z, dist: 190 },
      { kind: 'landWater', label: 'Fly them home — land in the harbour', x: -500, z: 250, dist: 1000 },
    ],
    debrief: 'Four fishermen, one dog, and a story that improves every retelling.',
  },
  {
    name: 'Sortie 4 — Crosswind Mail',
    front: 1, reward: 110, par: 220,
    brief: 'Front II is ashore. Take the mail through two gates and land on the strip in a gusting crosswind.',
    spawn: { x: 1500, y: 380, z: 1500, yaw: 2.6, speed: 48, throttle: 0.68 },
    rings: [ring(1100, 330, 900, 2.8), ring(820, 240, 520, 3.05)],
    legs: [
      { kind: 'rings', label: 'Two gates on the way down' },
      { kind: 'landStrip', label: 'Land on the runway and stop', strip: 'runway' },
    ],
    debrief: 'The mail is wet, the pilot is wetter, the island eats tonight.',
  },
  {
    name: 'Sortie 5 — Photograph the Wall',
    front: 1, reward: 125, par: 280,
    brief: 'The weather office wants plates of the monsoon wall. Fly the photo line inside the rain, then come home.',
    spawn: { x: -700, y: 420, z: -600, yaw: -1.2, speed: 50, throttle: 0.7 },
    rings: [ring(-1750, 430, -350, -1.35, 58), ring(-2050, 470, 500, -0.5, 58), ring(-1850, 440, 1400, 0.5, 58)],
    legs: [
      { kind: 'rings', label: 'Three photo gates along the storm edge' },
      { kind: 'landWater', label: 'Land in the harbour', x: -500, z: 250, dist: 1100 },
    ],
    debrief: 'The plates show a wall of water standing on the sea. The office goes quiet.',
  },
  {
    name: 'Sortie 6 — The Long Leg',
    front: 1, reward: 140, par: 360,
    brief: 'Round the far beacon and decide: the tank will not do both ways at full throttle. Divert, or nurse her home.',
    spawn: { x: 300, y: 420, z: -200, yaw: 1.45, speed: 50, throttle: 0.7 },
    fuelStart: 0.62,
    rings: [ring(FAR_BEACON.x, 380, FAR_BEACON.z, 1.5, 70)],
    legs: [
      { kind: 'rings', label: 'Round the far beacon gate' },
      { kind: 'landAnywhere', label: 'Land — home harbour, or the medevac strip to divert' },
    ],
    debrief: 'Fuel gauges lie; arithmetic does not. You did the arithmetic.',
  },
  {
    name: 'Sortie 7 — Medevac at Dusk',
    front: 2, reward: 160, par: 330, dusk: true,
    brief: 'A surgeon waits on the south strip. Pick her up before dark and land by lamp-light in the harbour.',
    spawn: { x: 600, y: 460, z: -700, yaw: 2.75, speed: 52, throttle: 0.72 },
    legs: [
      { kind: 'stopStrip', label: 'Land and stop on the medevac strip', strip: 'medevac' },
      { kind: 'landWater', label: 'Bring her home — harbour water landing', x: -500, z: 250, dist: 1100 },
    ],
    debrief: 'The surgeon steps ashore already rolling her sleeves up.',
  },
  {
    name: 'Sortie 8 — Through the Shoulder',
    front: 2, reward: 220, par: 380,
    brief: 'Typhoon No. 9\'s shoulder is over the strait. Four gates through the rain, a raft below, then home — if the hull agrees.',
    spawn: { x: -400, y: 480, z: -1100, yaw: -0.9, speed: 54, throttle: 0.76 },
    raft: { x: -1950, z: 950 },
    rings: [ring(-1300, 460, -500, -1.1, 60), ring(-1900, 500, 350, -0.35, 60),
      ring(-1750, 470, 1250, 0.65, 60), ring(-900, 420, 1500, 1.5, 56)],
    legs: [
      { kind: 'rings', label: 'Four gates through the typhoon shoulder' },
      { kind: 'landWater', label: 'Land in the harbour and stop', x: -500, z: 250, dist: 1200 },
    ],
    debrief: 'Behind you the wall folds shut. The strait is still ours tonight.',
  },
];

export function makeSortieState(sortie) {
  return {
    sortie, legIndex: 0, ringIndex: 0, elapsed: 0, done: false,
    fireStrength: sortie.fire ? sortie.fire.strength : 0,
    drops: 0, message: sortie.brief, messageTimer: 7,
    featsEarned: [],
  };
}

function dist2d(plane, x, z) { return Math.hypot(plane.x - x, plane.z - z); }

// Advance the current leg when its condition is met. Returns an event or null.
export function checkLeg(state, plane, context) {
  const leg = state.sortie.legs[state.legIndex];
  if (!leg || state.done) return null;
  let complete = false;
  let note = '';
  if (leg.kind === 'rings') {
    const target = state.sortie.rings[state.ringIndex];
    if (target && Math.hypot(plane.x - target.x, plane.y - target.y, plane.z - target.z) < target.radius + 14) {
      state.ringIndex += 1;
      note = `Gate ${state.ringIndex} of ${state.sortie.rings.length} — clean`;
      if (state.ringIndex >= state.sortie.rings.length) complete = true;
      else return { kind: 'gate', text: note };
    }
  } else if (leg.kind === 'scoop') {
    complete = plane.waterLoad > 0.92;
    note = 'Tank full and heavy — climb gently';
  } else if (leg.kind === 'dropFire') {
    if (context.dropped) {
      const near = dist2d(plane, leg.x, leg.z) < leg.dist && plane.y < 620;
      state.drops += 1;
      if (near) {
        state.fireStrength = Math.max(0, state.fireStrength - 0.62);
        note = state.fireStrength <= 0.05 ? 'Fire out — the hill steams' : 'Good drop — she still burns, scoop again';
        complete = state.fireStrength <= 0.05;
        if (!complete) { state.legIndex = 0; return { kind: 'note', text: note }; }
      } else {
        note = 'That water fell on wet rock — scoop again';
        state.legIndex = 0;
        return { kind: 'warn', text: note };
      }
    }
  } else if (leg.kind === 'landWater') {
    complete = plane.onWater && plane.speed < 9 && dist2d(plane, leg.x, leg.z) < leg.dist;
    note = 'Home on the harbour water';
  } else if (leg.kind === 'stopNear') {
    complete = (plane.onWater || plane.onGround) && plane.speed < 4 && dist2d(plane, leg.x, leg.z) < leg.dist;
    note = 'Crew aboard, dog included — throttle up when ready';
  } else if (leg.kind === 'landStrip' || leg.kind === 'stopStrip') {
    const strip = leg.strip === 'medevac' ? MEDEVAC_STRIP : RUNWAY;
    complete = plane.onGround && plane.speed < 6 && dist2d(plane, strip.x, strip.z) < strip.length / 2;
    note = leg.strip === 'medevac' ? 'Surgeon aboard — turn her around' : 'Mail delivered, strip behind you';
  } else if (leg.kind === 'landAnywhere') {
    complete = (plane.onWater || plane.onGround) && plane.speed < 7 && state.elapsed > 20;
    note = plane.fuel < 0.08 ? 'Down on fumes — the gauge told the truth' : 'Down safe with fuel to spare';
  }
  if (!complete) return null;
  state.legIndex += 1;
  if (state.legIndex >= state.sortie.legs.length) {
    state.done = true;
    return { kind: 'sortie-done', text: state.sortie.debrief };
  }
  return { kind: 'leg', text: note || 'Leg complete' };
}

// Where the objective marker should point right now.
export function objectivePoint(state, plane) {
  const leg = state.sortie.legs[state.legIndex];
  if (!leg) return null;
  if (leg.kind === 'rings') {
    const target = state.sortie.rings[state.ringIndex];
    return target ? { x: target.x, y: target.y, z: target.z, label: `GATE ${state.ringIndex + 1}/${state.sortie.rings.length}` } : null;
  }
  if (leg.kind === 'scoop') return { x: plane.x, y: 0, z: plane.z, label: 'SCOOP ON WATER' };
  if (leg.kind === 'dropFire') return { x: leg.x, y: 300, z: leg.z, label: 'FIRE' };
  if (leg.kind === 'landStrip' || leg.kind === 'stopStrip') {
    const strip = leg.strip === 'medevac' ? MEDEVAC_STRIP : RUNWAY;
    return { x: strip.x, y: strip.elevation + 30, z: strip.z, label: leg.strip === 'medevac' ? 'SOUTH STRIP' : 'RUNWAY' };
  }
  if (leg.x !== undefined) return { x: leg.x, y: 60, z: leg.z, label: leg.kind === 'stopNear' ? 'RAFT' : 'HARBOUR' };
  return { x: LIGHTHOUSE.x, y: 120, z: LIGHTHOUSE.z, label: 'LAND' };
}
