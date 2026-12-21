// terrain.js — one analytic heightfield: a river valley between two ridge lines,
// a lake basin, and a flattened bench where the strip and town sit. The renderer
// and the flight model read the same function, so what you see is what you hit.

export const WORLD = { valleyHalfM: 2150, ridgeM: 2400, benchZ: 0 };

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0016 + z * 0.0007) * 0.55
       + Math.sin(x * 0.0041 - z * 0.0019) * 0.3
       + Math.sin((x + z) * 0.009) * 0.15;
}

// Height in metres. Valley floor near 120 m, ridges to ~950 m, lake dips below 60 m.
export function terrainHeightM(x, z, seed = 11) {
  const bend = Math.sin(z * 0.00045 + seed) * 620;      // the valley snakes
  const d = Math.abs(x - bend) / WORLD.valleyHalfM;     // 0 centre, 1 at ridge foot
  const wall = Math.pow(Math.min(d, 1.9), 2.4) * 640;
  const rough = ridgeNoise(x + seed * 37, z) * 105 * Math.min(d, 1);
  const floor = 120 + Math.sin(z * 0.0011 + seed) * 26;
  let h = floor + wall + rough;
  const lakeD = Math.hypot(x - (bend + 500), (z - 5200) * 0.55);
  if (lakeD < 900) h = Math.min(h, 58 + lakeD * 0.05);   // lake basin
  return h;
}

export function groundFt(x, z, seed) {
  return terrainHeightM(x, z, seed) * 3.28084;
}

// Palette per season: [water, meadow, forest, rock, snow] as rgb triples.
const PALETTES = {
  autumn: [[64, 110, 138], [138, 152, 80], [62, 102, 56], [104, 104, 110], [240, 242, 246]],
  winter: [[72, 104, 128], [196, 204, 210], [96, 116, 118], [104, 108, 116], [246, 248, 252]],
  spring: [[58, 118, 140], [116, 160, 84], [62, 116, 66], [108, 98, 88], [240, 244, 246]],
  summer: [[52, 122, 146], [128, 172, 88], [54, 124, 70], [116, 102, 90], [242, 244, 246]],
};

export function terrainColour(heightM, slope, seasonName, snowLineFt, checker = 0) {
  const pal = PALETTES[seasonName] || PALETTES.autumn;
  const snowM = snowLineFt / 3.28084;
  if (heightM < 74) {
    const c = pal[0];
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  // Blend meadow -> forest -> rock -> snow by height so relief reads as land,
  // not as flat shards; steep faces pull toward rock, fields checker the valley.
  const stops = [[90, pal[1]], [snowM * 0.42, pal[2]], [snowM * 0.78, pal[3]], [snowM, pal[4]]];
  let c = stops[stops.length - 1][1];
  for (let i = 1; i < stops.length; i++) {
    if (heightM <= stops[i][0]) {
      const t = (heightM - stops[i - 1][0]) / Math.max(1, stops[i][0] - stops[i - 1][0]);
      c = stops[i - 1][1].map((v, k) => v + (stops[i][1][k] - v) * t);
      break;
    }
  }
  if (slope > 0.5) c = c.map((v, k) => v + (pal[3][k] - v) * Math.min(0.75, slope - 0.35));
  const field = heightM < snowM * 0.4 ? (checker ? 1.09 : 0.94) : 1;
  const shade = Math.max(0.58, Math.min(1.14, (1 - slope * 0.3) * field));
  return `rgb(${Math.round(c[0] * shade)},${Math.round(c[1] * shade)},${Math.round(c[2] * shade)})`;
}

// The town: a deterministic cluster of lit houses beside the strip bench.
export function townHouses(seed) {
  const houses = [];
  let h = (seed * 40503) >>> 0;
  const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 46; i++) {
    houses.push({
      x: 420 + rnd() * 900, z: 1500 + rnd() * 2600,
      w: 26 + rnd() * 30, d: 26 + rnd() * 34, hgt: 14 + rnd() * 30,
      warm: rnd() > 0.35,
    });
  }
  return houses;
}
