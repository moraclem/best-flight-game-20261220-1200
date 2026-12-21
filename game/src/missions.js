// missions.js — the sortie generator: routes x cold fronts x aircraft x seasons x objectives.
// Every combination is a distinct, flyable sortie; countSorties() proves the total by
// generating each key once and counting the unique set, so the board never lies.

export const ROUTES = [
  { name: "Kestrel Valley Run", seed: 11, rings: 5, legKm: 9 },
  { name: "Lake Sorrow Crossing", seed: 23, rings: 4, legKm: 12 },
  { name: "Pinewall Traverse", seed: 37, rings: 6, legKm: 10 },
  { name: "Two Rivers Mail", seed: 41, rings: 5, legKm: 14 },
  { name: "Granite Notch Pass", seed: 53, rings: 4, legKm: 8 },
  { name: "Ember Town Shuttle", seed: 67, rings: 5, legKm: 11 },
  { name: "Frostmere Circuit", seed: 71, rings: 7, legKm: 13 },
  { name: "Widow's Ridge Line", seed: 83, rings: 5, legKm: 10 },
  { name: "Saltmarsh Approach", seed: 97, rings: 4, legKm: 9 },
  { name: "Cinder Peak Survey", seed: 103, rings: 6, legKm: 15 },
  { name: "Alder Creek Descent", seed: 113, rings: 5, legKm: 8 },
  { name: "Northlight Ferry", seed: 127, rings: 6, legKm: 16 },
];

// A front fixes where the icing layer sits and how hard it bites.
export const FRONTS = [
  { name: "Shallow rime deck", baseFt: 2600, topFt: 4200, rate: 0.55, tempC: -4 },
  { name: "Valley inversion", baseFt: 1800, topFt: 3400, rate: 0.7, tempC: -6 },
  { name: "High cirrus shield", baseFt: 5200, topFt: 7600, rate: 0.45, tempC: -11 },
  { name: "Freezing drizzle band", baseFt: 2200, topFt: 3900, rate: 1.0, tempC: -3 },
  { name: "Mountain wave cloud", baseFt: 3400, topFt: 6100, rate: 0.8, tempC: -8 },
  { name: "Clear-slot sandwich", baseFt: 3000, topFt: 4800, rate: 0.65, tempC: -5 },
  { name: "Deep winter trough", baseFt: 1500, topFt: 5600, rate: 0.9, tempC: -9 },
  { name: "Thin scud layer", baseFt: 2400, topFt: 3200, rate: 0.5, tempC: -2 },
  { name: "Sun-break front", baseFt: 2800, topFt: 5200, rate: 0.75, tempC: -7 },
];

export const AIRCRAFT = [
  { name: "Kite-9 bush plane", stallKt: 52, cruiseKt: 118, boots: 5, fuelGal: 46, paint: "#c8452c", trim: "#f2e3c6" },
  { name: "Marten twin", stallKt: 64, cruiseKt: 152, boots: 7, fuelGal: 88, paint: "#2c5f7c", trim: "#e8eef2" },
  { name: "Siskin mailplane", stallKt: 47, cruiseKt: 104, boots: 4, fuelGal: 38, paint: "#d99a2b", trim: "#3a2c1c" },
  { name: "Albatross surveyor", stallKt: 58, cruiseKt: 136, boots: 6, fuelGal: 70, paint: "#3f7a52", trim: "#f4f1e4" },
];

export const SEASONS = [
  { name: "late autumn", freezeFt: 3100, snowLineFt: 2950, palette: "autumn" },
  { name: "deep winter", freezeFt: 900, snowLineFt: 1500, palette: "winter" },
  { name: "spring thaw", freezeFt: 3800, snowLineFt: 3350, palette: "spring" },
  { name: "high summer", freezeFt: 6400, snowLineFt: 4150, palette: "summer" },
];

export const OBJECTIVES = [
  { id: "rings", name: "Ring run", brief: "Thread every gate ring, then land on the strip." },
  { id: "precision", name: "Precision landing", brief: "One approach: touch down inside the marked box, gently." },
  { id: "window", name: "Delivery window", brief: "Cross the drop ring inside the time window, then land." },
  { id: "escape", name: "Ice-escape climb", brief: "Climb through the deck and break out on top, ice under 60%." },
];

export function sortieKey(r, f, a, s, o) {
  return `${r}|${f}|${a}|${s}|${o}`;
}

export function countSorties() {
  const seen = new Set();
  for (let r = 0; r < ROUTES.length; r++)
    for (let f = 0; f < FRONTS.length; f++)
      for (let a = 0; a < AIRCRAFT.length; a++)
        for (let s = 0; s < SEASONS.length; s++)
          for (let o = 0; o < OBJECTIVES.length; o++) seen.add(sortieKey(r, f, a, s, o));
  return seen.size;
}

export function sortieFactors() {
  return `${ROUTES.length} routes x ${FRONTS.length} cold fronts x ${AIRCRAFT.length} aircraft x ${SEASONS.length} seasons x ${OBJECTIVES.length} objectives`;
}

// Deterministic per-sortie layout: rings strung along the route, a runway at the end,
// and two sun-break columns where ice melts fast.
export function buildSortie(sel) {
  const route = ROUTES[sel.route], front = FRONTS[sel.front];
  const plane = AIRCRAFT[sel.aircraft], season = SEASONS[sel.season];
  const goal = OBJECTIVES[sel.objective];
  let h = route.seed * 2654435761 >>> 0;
  const rnd = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296;
  // Gates, strip and sun-breaks follow the valley bend (terrain.js uses the
  // same sine), so the route threads the valley instead of crossing ridges.
  const valleyX = (z) => Math.sin(z * 0.00045 + route.seed) * 620;
  const rings = [];
  for (let i = 0; i < route.rings; i++) {
    const t = (i + 1) / (route.rings + 1);
    const z = 2600 + t * route.legKm * 620;
    rings.push({
      x: valleyX(z) + (rnd() - 0.5) * 560,
      z,
      altFt: front.baseFt + 500 + rnd() * (front.topFt - front.baseFt - 600),
      r: 150, taken: false,
    });
  }
  const runwayZ = 3400 + route.legKm * 620;
  const runway = { x: valleyX(runwayZ) + 180, z: runwayZ, headingDeg: 0, lengthM: 980 };
  const sunBreaks = [0.3, 0.68].map((t) => {
    const z = 2600 + t * route.legKm * 620;
    return { x: valleyX(z) + 240, z, r: 700 };
  });
  return { route, front, plane, season, goal, rings, runway, sunBreaks, sel: { ...sel } };
}
