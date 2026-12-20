// Relief terrain: one height function drives both the picture and the ground.
// A flat town shelf holds the runway; ridges rise east, the sea lies west.
export function terrainHeightAt(x, z, valley) {
  const coast = valley ? valley.coast : -2600;
  const ridgeScale = valley ? valley.ridge : 1;
  const seed = valley ? valley.seed : 11;
  if (x < coast) return -14;
  const shelf = smoothShelf(x, z);
  let h = 26
    + 150 * Math.max(0, Math.sin(x * 0.00042 + seed) * Math.cos(z * 0.00031 - seed * 0.7))
    + 430 * ridgeScale * Math.pow(Math.max(0, (x - 950) / 4200), 1.6)
    + 520 * ridgeScale * Math.pow(Math.max(0, (z - 2400) / 4600), 1.5)
    + 260 * ridgeScale * Math.pow(Math.max(0, (-x - 2100) / 4200), 1.5)
    + 90 * Math.sin(x * 0.0016 + z * 0.0011 + seed)
    + 46 * Math.sin(x * 0.004 - z * 0.0027);
  const beach = Math.min(1, Math.max(0, (x - coast) / 700));
  h = -14 + (h + 14) * beach;
  return h * (1 - shelf) + 18 * shelf;
}
function smoothShelf(x, z) {
  const dx = Math.max(0, Math.abs(x) - 620) / 900;
  const dz = Math.max(0, Math.abs(z - 300) - 1150) / 1100;
  const d = Math.sqrt(dx * dx + dz * dz);
  return Math.max(0, 1 - d);
}
export function terrainColourAt(x, z, h, valley) {
  const coast = valley ? valley.coast : -2600;
  if (x < coast + 60 || h < 2) return "#2e6f9e";
  if (h < 30) return "#bfa26e";
  if (h < 95) return "#6f9a52";
  if (h < 190) return "#527c40";
  if (h < 300) return "#6d7358";
  if (h < 430) return "#7e7668";
  return "#e8ecf0";
}
export function isOverWater(x, valley) {
  return x < (valley ? valley.coast : -2600) + 120;
}
export const RUNWAY = { x: 0, z: 0, length: 1500, width: 64, headingDeg: 0 };
export function isOnRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 + 14 &&
    Math.abs(z - RUNWAY.z) < RUNWAY.length / 2;
}
export function townHouseSpots(valley) {
  const spots = [];
  let s = (valley ? valley.seed : 11) * 7919;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    spots.push({
      x: side * (190 + next() * 420), z: -620 + next() * 1500,
      w: 34 + next() * 42, d: 34 + next() * 42, h: 22 + next() * 46,
      roof: ["#a84a32", "#7c4a2d", "#5d6d7e", "#b07a3f"][i % 4],
      wall: ["#e8dcc0", "#d9c9a8", "#efe6d4", "#cbb894"][i % 4],
    });
  }
  return spots;
}
