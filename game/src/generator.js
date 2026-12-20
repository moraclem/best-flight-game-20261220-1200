// Seeded sortie generator: every counted sortie is a real combination
// of one mission kind, one valley, one aircraft frame and one weather set.
export const MISSION_KINDS = [
  { id: "gate-thread", name: "Gate Threading", verb: "Thread every ring, then land", payloadKg: 0, goal: "rings" },
  { id: "crate-drop", name: "Crate Drop", verb: "Drop the crate in the marked field", payloadKg: 420, goal: "drop" },
  { id: "water-fire", name: "Water over Fire", verb: "Scoop the lake, douse the fire", payloadKg: 380, goal: "fire" },
  { id: "mail-crosswind", name: "Mail Run Crosswind", verb: "Carry the mail sack to the far strip", payloadKg: 180, goal: "land-far" },
  { id: "photo-pass", name: "Photo Pass", verb: "Low pass over the survey marks", payloadKg: 60, goal: "photo" },
  { id: "rescue-land", name: "Rescue Landing", verb: "Land beside the flare, lift the walker", payloadKg: 0, goal: "rescue" },
  { id: "beacon-race", name: "Beacon Race", verb: "Beat the clock round the beacons", payloadKg: 40, goal: "rings" },
  { id: "dusk-lights", name: "Dusk Lights", verb: "Follow the lit rings home at dusk", payloadKg: 120, goal: "rings" },
  { id: "canyon-run", name: "Canyon Run", verb: "Stay in the canyon, thread the gates", payloadKg: 0, goal: "rings" },
  { id: "escort-waypoints", name: "Escort Waypoints", verb: "Shadow the waypoints in order", payloadKg: 90, goal: "rings" },
  { id: "engine-out-glide", name: "Engine-Out Glide", verb: "Dead engine: glide her home", payloadKg: 240, goal: "glide" },
  { id: "storm-penetration", name: "Storm Penetration", verb: "Punch the front, drop, climb out light", payloadKg: 460, goal: "drop" },
];
export const VALLEYS = [
  { id: "kestrel", name: "Kestrel Vale", seed: 11, ridge: 1.0, coast: -2600, town: "Kestrel Town", dusk: 0 },
  { id: "brine", name: "Brine Coast", seed: 23, ridge: 0.72, coast: -900, town: "Brineport", dusk: 0 },
  { id: "anvil", name: "Anvil Range", seed: 37, ridge: 1.45, coast: -5200, town: "Anvil Flats", dusk: 0 },
  { id: "saffron", name: "Saffron Basin", seed: 41, ridge: 0.55, coast: -7000, town: "Saffron Wells", dusk: 0.25 },
  { id: "marrow", name: "Marrow Canyon", seed: 53, ridge: 1.25, coast: -6000, town: "Marrow Gate", dusk: 0 },
  { id: "tarn", name: "Tarn Lakes", seed: 67, ridge: 0.9, coast: -3400, town: "Tarnside", dusk: 0.1 },
  { id: "ember", name: "Ember Foothills", seed: 71, ridge: 0.85, coast: -4600, town: "Ember Row", dusk: 0.45 },
  { id: "northlight", name: "Northlight Shelf", seed: 83, ridge: 1.1, coast: -1500, town: "Northlight", dusk: 0.7 },
];
export const AIRCRAFT_FRAMES = [
  { id: "mule", name: "Mule K-2", emptyKg: 1180, power: 1.0, wing: 1.0, paint: "#c8432b", trim: "#f4e3c2", blurb: "honest hauler" },
  { id: "sparrow", name: "Sparrow S-1", emptyKg: 820, power: 0.92, wing: 0.9, paint: "#27618f", trim: "#ffd166", blurb: "light and twitchy" },
  { id: "oxcart", name: "Oxcart O-4", emptyKg: 1540, power: 1.12, wing: 1.16, paint: "#3d6b35", trim: "#e8e3d0", blurb: "slow, carries anything" },
  { id: "kite", name: "Kite K-7", emptyKg: 690, power: 0.84, wing: 1.08, paint: "#7a4a9e", trim: "#ffe9f4", blurb: "floats like a leaf" },
  { id: "badger", name: "Badger B-3", emptyKg: 1320, power: 1.2, wing: 0.94, paint: "#37474f", trim: "#ffb74d", blurb: "power to spare" },
  { id: "heron", name: "Heron H-5", emptyKg: 980, power: 1.04, wing: 1.22, paint: "#0f7a6d", trim: "#ffffff", blurb: "long wing, gentle stall" },
];
export const WEATHER_SETS = [
  { id: "clear", name: "Clear morning", wind: 2, gust: 1, fault: "none", rain: 0 },
  { id: "crosswind", name: "Crosswind + rough mag", wind: 11, gust: 5, fault: "rough magneto", rain: 0 },
  { id: "gust-front", name: "Gust front + sticky trim", wind: 16, gust: 12, fault: "sticky trim tab", rain: 0.35 },
  { id: "storm-cell", name: "Storm cell + weak pump", wind: 22, gust: 18, fault: "weak fuel pump", rain: 0.8 },
];
export const TOTAL_SORTIES =
  MISSION_KINDS.length * VALLEYS.length * AIRCRAFT_FRAMES.length * WEATHER_SETS.length;

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateSortie(index) {
  const total = TOTAL_SORTIES;
  const i = ((index % total) + total) % total;
  // A coprime stride permutes the combinations (977 is coprime to 2304),
  // so consecutive board rows vary mission, valley, aircraft and weather
  // while every one of the 2,304 combinations still occurs exactly once.
  const p = (i * 977) % total;
  const mission = MISSION_KINDS[p % MISSION_KINDS.length];
  const valley = VALLEYS[Math.floor(p / 12) % VALLEYS.length];
  const frame = AIRCRAFT_FRAMES[Math.floor(p / 96) % AIRCRAFT_FRAMES.length];
  const weather = WEATHER_SETS[Math.floor(p / 576) % WEATHER_SETS.length];
  const rng = seededRandom(9000 + i * 37);
  const rings = [];
  let rx = 300, rz = 1500;
  for (let k = 0; k < 5; k++) {
    rx += (rng() - 0.42) * 1400;
    rz += 1250 + rng() * 650;
    rings.push({ x: Math.round(rx), y: Math.round(240 + rng() * 260), z: Math.round(rz), r: 95 });
  }
  return {
    index: i, mission, valley, frame, weather, rings,
    dropZone: { x: Math.round((rng() - 0.5) * 1600), z: Math.round(4200 + rng() * 1800) },
    fireSpot: { x: Math.round((rng() - 0.5) * 2000), z: Math.round(4600 + rng() * 1600) },
    fuelLitres: Math.round(150 + rng() * 130),
    paySalvage: Math.round(90 + rng() * 220),
    code: "S-" + String(i + 1).padStart(4, "0"),
  };
}

export function describeSortieCount() {
  return MISSION_KINDS.length + " mission kinds x " + VALLEYS.length + " valleys x " +
    AIRCRAFT_FRAMES.length + " aircraft x " + WEATHER_SETS.length + " weather/fault sets = " +
    TOTAL_SORTIES.toLocaleString("en-US") + " sorties";
}
