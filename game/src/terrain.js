// terrain.js — the strait itself: island heightfield, water, runway, harbour props.
// One deterministic world every sortie shares, so pilots learn the coastline.

import { shade, mixColour, smoothNoise, hashNoise } from './renderer3d.js';

export const RUNWAY = { x: 720, z: 60, length: 980, width: 64, elevation: 16, heading: 0 };
export const MEDEVAC_STRIP = { x: 1850, z: -2250, length: 520, width: 44, elevation: 22, heading: 0.5 };
export const HARBOUR = { x: -620, z: 420 };
export const LIGHTHOUSE = { x: -1080, z: 860 };
export const FIRE_HILL = { x: -260, z: 2650 };
export const RAFT_SPOT = { x: -1500, z: 1750 };
export const FAR_BEACON = { x: 3450, z: -650 };

const ISLANDS = [
  { x: 0, z: 0, radius: 1250, peak: 210 },        // harbour island
  { x: -320, z: 2700, radius: 1050, peak: 340 },  // fire hill island, north
  { x: 2700, z: 1500, radius: 1150, peak: 460 },  // east ridge
  { x: -1750, z: -1950, radius: 760, peak: 190 }, // south-west islet
  { x: 1900, z: -2300, radius: 820, peak: 230 },  // medevac island
  { x: 3500, z: -650, radius: 700, peak: 260 },   // far beacon rock
  { x: -2400, z: 300, radius: 620, peak: 150 },   // storm-edge skerry
  { x: 900, z: 3400, radius: 900, peak: 300 },    // north-east headland
];

function islandBump(x, z, island) {
  const dx = x - island.x, dz = z - island.z;
  const d2 = (dx * dx + dz * dz) / (island.radius * island.radius);
  if (d2 > 2.6) return 0;
  const fall = Math.exp(-d2 * 1.55);
  const ridge = 0.72 + 0.55 * smoothNoise(x + island.x, z - island.z, 520);
  const detail = 0.9 + 0.28 * smoothNoise(x, z, 190);
  return island.peak * fall * ridge * detail - 26 * Math.exp(-d2 * 0.4);
}

function flattenToward(height, x, z, cx, cz, halfW, halfL, target, feather) {
  const dx = Math.max(0, Math.abs(x - cx) - halfW);
  const dz = Math.max(0, Math.abs(z - cz) - halfL);
  const outside = Math.hypot(dx, dz);
  if (outside > feather) return height;
  const t = 1 - outside / feather;
  const s = t * t * (3 - 2 * t);
  return height + (target - height) * s;
}

export function terrainHeight(x, z) {
  let h = -34 + 10 * smoothNoise(x, z, 900);
  for (const island of ISLANDS) h += islandBump(x, z, island);
  h = flattenToward(h, x, z, RUNWAY.x, RUNWAY.z, RUNWAY.width * 1.5, RUNWAY.length * 0.62, RUNWAY.elevation, 340);
  h = flattenToward(h, x, z, HARBOUR.x, HARBOUR.z, 260, 300, 10, 300);
  h = flattenToward(h, x, z, MEDEVAC_STRIP.x, MEDEVAC_STRIP.z, 90, 330, MEDEVAC_STRIP.elevation, 260);
  return h;
}

export function groundAt(x, z) {
  const h = terrainHeight(x, z);
  return { height: Math.max(0, h), terrain: h, water: h < 0.5 };
}

const SUN = [0.52, 0.78, -0.34];

function faceShade(points) {
  const a = points[0], b = points[1], c = points[2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  return 0.58 + 0.52 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
}

function landColour(height, slope, x, z) {
  const patch = smoothNoise(x, z, 640);
  let base;
  if (height < 3.5) base = '#e0c48c';            // wet sand
  else if (height < 26) base = patch > 0.55 ? '#5c9a4c' : '#6da657';
  else if (height < 95) base = patch > 0.45 ? '#38703c' : '#437f40';
  else if (height < 190) base = patch > 0.5 ? '#2a6136' : '#34693c';
  else if (height < 300) base = '#64714c';
  else base = '#85765f';
  if (slope > 0.85) base = '#7c6c57';
  if (slope > 1.5) base = '#66584a';
  return base;
}

function waterColour(x, z, time, storm) {
  // Long, low-contrast swells only: neighbouring mesh cells must differ by a
  // whisper, or the sea reads as graph paper. Movement comes from the
  // whitecaps and the shore foam, not from checkerboard cell colours.
  const swell = smoothNoise(x + time * 18, z - time * 9, 2800);
  const glint = smoothNoise(x - time * 22, z * 0.6, 1500);
  let colour = mixColour('#175d70', '#1b6678', swell);
  if (glint > 0.9) colour = mixColour('#1c687a', '#5d9aa4', (glint - 0.9) * 2.2);
  if (storm > 0.4) colour = mixColour('#175d70', '#2c515e', storm * 0.55);
  return colour;
}

// Water fades toward the horizon haze much sooner than land, so the mesh
// grid dissolves with distance instead of marching to the skyline.
function waterFogged(rgb, distance) {
  const f = Math.max(0, Math.min(0.78, (distance - 650) / 2600));
  if (f <= 0) return rgb;
  const parts = rgb.match(/\d+/g).map(Number);
  const haze = [150, 190, 198];
  const mixed = parts.map((v, i) => Math.round(v + (haze[i] - v) * f));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

function fogged(rgb, distance) {
  const f = Math.max(0, Math.min(0.62, (distance - 1400) / 4200));
  if (f <= 0) return rgb;
  const parts = rgb.match(/\d+/g).map(Number);
  const fog = [168, 196, 202];
  const mixed = parts.map((v, i) => Math.round(v + (fog[i] - v) * f));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

// Draw the heightfield mesh and water in one pass around the camera.
export function drawTerrain(proj, cam, time, storm) {
  const cell = 115;
  const reach = 3300;
  const gx0 = Math.floor((cam.x - reach) / cell), gx1 = Math.ceil((cam.x + reach) / cell);
  const gz0 = Math.floor((cam.z - reach) / cell), gz1 = Math.ceil((cam.z + reach) / cell);
  const heights = new Map();
  const heightAt = (gx, gz) => {
    const key = gx * 100003 + gz;
    let h = heights.get(key);
    if (h === undefined) { h = terrainHeight(gx * cell, gz * cell); heights.set(key, h); }
    return h;
  };
  for (let gz = gz0; gz < gz1; gz++) {
    for (let gx = gx0; gx < gx1; gx++) {
      const x = gx * cell, z = gz * cell;
      const dx = x + cell / 2 - cam.x, dz = z + cell / 2 - cam.z;
      if (dx * dx + dz * dz > reach * reach) continue;
      const h00 = heightAt(gx, gz), h10 = heightAt(gx + 1, gz);
      const h11 = heightAt(gx + 1, gz + 1), h01 = heightAt(gx, gz + 1);
      const mid = (h00 + h10 + h11 + h01) / 4;
      const distance = Math.hypot(dx, dz);
      if (mid < -3) {
        // Open water: flat quad, colour carries the movement.
        proj.quad([[x, 0, z], [x + cell, 0, z], [x + cell, 0, z + cell], [x, 0, z + cell]],
          waterFogged(waterColour(x + cell / 2, z + cell / 2, time, storm), distance));
        continue;
      }
      const p00 = [x, Math.max(h00, -2), z], p10 = [x + cell, Math.max(h10, -2), z];
      const p11 = [x + cell, Math.max(h11, -2), z + cell], p01 = [x, Math.max(h01, -2), z + cell];
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
      const foam = mid < 2.2;
      const base = foam ? '#cfe8d8' : landColour(mid, slope, x, z);
      proj.quad([p00, p10, p11, p01], fogged(shade(base, faceShade([p00, p10, p11])), distance));
      if (mid < 0.5 && mid >= -3) {
        proj.quad([[x, 0.35, z], [x + cell, 0.35, z], [x + cell, 0.35, z + cell], [x, 0.35, z + cell]],
          'rgba(190,230,220,0.3)', 0.3);
      }
    }
  }
}

function stripQuad(proj, strip, along0, along1, across0, across1, colour, lift = 0.4, depthBias = 0) {
  const s = Math.sin(strip.heading), c = Math.cos(strip.heading);
  const pt = (along, across) => [
    strip.x + s * along + c * across,
    strip.elevation + lift,
    strip.z + c * along - s * across,
  ];
  proj.quad([pt(along0, across0), pt(along0, across1), pt(along1, across1), pt(along1, across0)],
    colour, 1, depthBias);
}

export function drawRunway(proj, time) {
  for (const strip of [RUNWAY, MEDEVAC_STRIP]) {
    const hl = strip.length / 2, hw = strip.width / 2;
    // Apron and asphalt in short sections along the strip: one 980 m quad
    // painter-sorts by its centre depth, so near terrain cells paint over
    // the far half of the runway and the strip vanishes into the grass.
    const sections = 10;
    for (let sIdx = 0; sIdx < sections; sIdx++) {
      const a0 = -hl - 26 + ((hl + 26) * 2 * sIdx) / sections;
      const a1 = -hl - 26 + ((hl + 26) * 2 * (sIdx + 1)) / sections;
      stripQuad(proj, strip, a0, a1, -hw - 14, hw + 14, '#8a7a5c', 0.55, 8); // graded apron
      const b0 = -hl + (hl * 2 * sIdx) / sections;
      const b1 = -hl + (hl * 2 * (sIdx + 1)) / sections;
      stripQuad(proj, strip, b0, b1, -hw, hw, '#33393f', 1.15, 18);        // asphalt
      stripQuad(proj, strip, b0, b1, -hw, -hw + 2.2, '#e8e4d2', 1.35, 28);
      stripQuad(proj, strip, b0, b1, hw - 2.2, hw, '#e8e4d2', 1.35, 28);
    }
    for (let i = -hl + 30; i < hl - 20; i += 64) {
      stripQuad(proj, strip, i, i + 30, -1.6, 1.6, '#f2f0e4', 1.4, 30);            // centreline
    }
    for (const end of [-hl + 14, hl - 14]) {
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        stripQuad(proj, strip, end - 16, end + 16, k * hw * 0.24 - 2.4, k * hw * 0.24 + 2.4, '#f6f3e6', 1.4, 30);
      }
    }
    // Edge lights, lit amber so the strip reads at dusk and in rain.
    // Vertical crossed markers plus a soft glow: a flat ground quad is
    // invisible from a low approach, a lit post is not.
    for (let i = -hl; i <= hl; i += 82) {
      for (const side of [-hw - 5, hw + 5]) {
        const s = Math.sin(strip.heading), c = Math.cos(strip.heading);
        const x = strip.x + s * i + c * side, z = strip.z + c * i - s * side;
        const lit = Math.sin(time * 2 + i) > -0.4;
        const tone = lit ? '#ffd98a' : '#c79a4e';
        const y0 = strip.elevation + 0.6, y1 = strip.elevation + 4.6;
        proj.quad([[x - 2.2, y0, z], [x + 2.2, y0, z], [x + 2.2, y1, z], [x - 2.2, y1, z]], tone);
        proj.quad([[x, y0, z - 2.2], [x, y0, z + 2.2], [x, y1, z + 2.2], [x, y1, z - 2.2]], tone);
        if (lit) proj.sprite(x, y1, z, 8.5, 'rgba(255,205,110,0.5)', 0.45, 1);
      }
    }
  }
}

// --- props -----------------------------------------------------------------
function box(proj, cx, cy, cz, sx, sy, sz, colour, yaw = 0) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const corner = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const faces = [
    { pts: [[-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]], f: 1.08 },   // roof
    { pts: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], f: 0.92 },   // south
    { pts: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], f: 0.66 }, // north
    { pts: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], f: 0.8 },    // east
    { pts: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], f: 0.72 }, // west
  ];
  for (const face of faces) {
    proj.quad(face.pts.map(([lx, ly, lz]) => corner(lx, ly, lz)), shade(colour, face.f));
  }
}

function roofPrism(proj, cx, cy, cz, sx, sy, sz, colour, yaw = 0) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const corner = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const hx = sx / 2, hz = sz / 2;
  const ridgeA = corner(0, sy, -hz), ridgeB = corner(0, sy, hz);
  proj.quad([corner(-hx, 0, -hz), corner(-hx, 0, hz), ridgeB, ridgeA], shade(colour, 0.78));
  proj.quad([ridgeA, ridgeB, corner(hx, 0, hz), corner(hx, 0, -hz)], shade(colour, 1.05));
  proj.quad([corner(-hx, 0, hz), corner(hx, 0, hz), ridgeB], shade(colour, 0.9));
  proj.quad([corner(hx, 0, -hz), corner(-hx, 0, -hz), ridgeA], shade(colour, 0.62));
}

export function buildProps() {
  const props = { trees: [], houses: [], boats: [], buoys: [], rocks: [] };
  for (let i = 0; i < 2600; i++) {
    const x = (hashNoise(i, 7) - 0.5) * 8200;
    const z = (hashNoise(i, 13) - 0.5) * 8200;
    const h = terrainHeight(x, z);
    if (h < 7 || h > 210) continue;
    if (Math.abs(x - RUNWAY.x) < 190 && Math.abs(z - RUNWAY.z) < 640) continue;
    if (Math.hypot(x - HARBOUR.x, z - HARBOUR.z) < 300) continue;
    props.trees.push({ x, z, h, s: 0.75 + hashNoise(i, 21) * 0.9, tone: hashNoise(i, 29) });
    if (props.trees.length >= 900) break;
  }
  // A second, denser planting on the harbour island itself, so the coast
  // the pilot actually flies along reads as wooded relief — not bare
  // green facets — even at thumbnail size.
  for (let i = 0; i < 1600; i++) {
    const ang = hashNoise(i, 601) * Math.PI * 2;
    const rad = Math.sqrt(hashNoise(i, 607)) * 1250;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = terrainHeight(x, z);
    if (h < 6 || h > 115) continue;
    if (Math.abs(x - RUNWAY.x) < 210 && Math.abs(z - RUNWAY.z) < 660) continue;
    if (Math.hypot(x - HARBOUR.x, z - HARBOUR.z) < 340) continue;
    props.trees.push({ x, z, h, s: 0.95 + hashNoise(i, 613) * 1.05, tone: hashNoise(i, 617) });
    if (props.trees.length >= 1450) break;
  }
  // Shoreline rocks where the island meets the water.
  for (let i = 0; i < 900; i++) {
    const ang = hashNoise(i, 619) * Math.PI * 2;
    const rad = 700 + hashNoise(i, 631) * 750;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = terrainHeight(x, z);
    if (h < -3 || h > 5) continue;
    props.rocks.push({ x, z, s: 7 + hashNoise(i, 637) * 15, yaw: hashNoise(i, 641) * Math.PI });
    if (props.rocks.length >= 150) break;
  }
  const roofTones = ['#b5523c', '#c96a3f', '#8f4a38', '#a85f43', '#7d5a41'];
  for (let i = 0; i < 46; i++) {
    const ang = hashNoise(i, 41) * Math.PI * 2;
    const rad = 60 + hashNoise(i, 43) * 330;
    const x = HARBOUR.x + Math.cos(ang) * rad;
    const z = HARBOUR.z + Math.sin(ang) * rad * 0.8;
    const h = terrainHeight(x, z);
    if (h < 2) continue;
    props.houses.push({
      x, z, h, w: 22 + hashNoise(i, 47) * 26, d: 20 + hashNoise(i, 53) * 22,
      tall: 13 + hashNoise(i, 59) * 15, yaw: hashNoise(i, 61) * 0.9 - 0.45,
      wall: ['#e8dcc2', '#dfd2b4', '#e3cdb0', '#d8c8a8'][i % 4],
      roof: roofTones[i % roofTones.length],
    });
  }
  // Airfield village: a street of houses west of the strip, so the runway
  // approach has a town edge and lit windows to read against.
  for (let i = 0; i < 30; i++) {
    const x = RUNWAY.x - 300 - hashNoise(i, 643) * 190;
    const z = -430 + i * 32 + hashNoise(i, 647) * 46;
    const h = terrainHeight(x, z);
    if (h < 3) continue;
    props.houses.push({
      x, z, h, w: 26 + hashNoise(i, 653) * 24, d: 22 + hashNoise(i, 659) * 20,
      tall: 14 + hashNoise(i, 661) * 14, yaw: hashNoise(i, 673) * 0.7 - 0.35,
      wall: ['#e8dcc2', '#dfd2b4', '#e3cdb0', '#d8c8a8'][i % 4],
      roof: roofTones[(i + 2) % roofTones.length],
    });
  }
  for (let i = 0; i < 14; i++) {
    const x = HARBOUR.x - 260 - hashNoise(i, 67) * 420;
    const z = HARBOUR.z - 240 + hashNoise(i, 71) * 560;
    if (terrainHeight(x, z) > -2) continue;
    props.boats.push({ x, z, yaw: hashNoise(i, 73) * Math.PI, hue: ['#c84b32', '#2e6f7e', '#e0d6bc', '#3c5a78'][i % 4] });
  }
  for (let i = 0; i < 9; i++) {
    props.buoys.push({ x: -980 + i * 46, z: -700 + i * 210 });
  }
  return props;
}

export function drawProps(proj, cam, props, time) {
  for (const tree of props.trees) {
    const dx = tree.x - cam.x, dz = tree.z - cam.z;
    if (dx * dx + dz * dz > 2600 * 2600) continue;
    const s = tree.s;
    const green = tree.tone > 0.5 ? '#2e6b38' : '#3a7d40';
    // Two crossed cones read as a pine from any heading.
    for (const turn of [0, Math.PI / 2]) {
      const ox = Math.cos(turn) * 7 * s, oz = Math.sin(turn) * 7 * s;
      proj.quad([[tree.x - ox, tree.h + 2, tree.z - oz], [tree.x + ox, tree.h + 2, tree.z + oz],
        [tree.x, tree.h + 30 * s, tree.z]], shade(green, 0.85 + tree.tone * 0.3));
    }
    proj.segment([tree.x, tree.h, tree.z], [tree.x, tree.h + 7 * s, tree.z], '#5a4630', 3);
  }
  for (const rock of props.rocks || []) {
    if (Math.hypot(rock.x - cam.x, rock.z - cam.z) > 2400) continue;
    box(proj, rock.x, rock.s * 0.22, rock.z, rock.s * 1.5, rock.s * 0.75, rock.s, '#6d6a60', rock.yaw);
  }
  for (const house of props.houses) {
    if (Math.hypot(house.x - cam.x, house.z - cam.z) > 3200) continue;
    box(proj, house.x, house.h + house.tall / 2, house.z, house.w, house.tall, house.d, house.wall, house.yaw);
    roofPrism(proj, house.x, house.h + house.tall, house.z, house.w * 1.12, house.tall * 0.55, house.d * 1.1, house.roof, house.yaw);
  }
  // Hangars and the ops shed beside the runway.
  for (const [hx, hz, tone] of [[RUNWAY.x + 150, -260, '#7d8a8c'], [RUNWAY.x + 150, -90, '#6d7d80'], [RUNWAY.x + 150, 300, '#8a7a5e']]) {
    box(proj, hx, RUNWAY.elevation + 17, hz, 92, 34, 120, tone, 0);
    roofPrism(proj, hx, RUNWAY.elevation + 34, hz, 98, 20, 126, '#54666b', 0);
  }
  box(proj, RUNWAY.x - 130, RUNWAY.elevation + 22, 420, 30, 44, 30, '#d8cdb2', 0); // tower cab block
  box(proj, RUNWAY.x - 130, RUNWAY.elevation + 50, 420, 38, 13, 38, '#2c4a56', 0);
  // Lighthouse on the point, striped, lamp sweeping.
  const lh = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  for (let band = 0; band < 5; band++) {
    box(proj, LIGHTHOUSE.x, lh + 12 + band * 17, LIGHTHOUSE.z, 26 - band * 1.6, 17, 26 - band * 1.6,
      band % 2 ? '#e8e2d2' : '#c23b2a', band * 0.2);
  }
  box(proj, LIGHTHOUSE.x, lh + 102, LIGHTHOUSE.z, 20, 14, 20, '#22333c', 0);
  const beamAng = time * 0.5;
  proj.segment([LIGHTHOUSE.x, lh + 104, LIGHTHOUSE.z],
    [LIGHTHOUSE.x + Math.sin(beamAng) * 620, lh + 60, LIGHTHOUSE.z + Math.cos(beamAng) * 620],
    '#ffe9a8', 5, 0.35);
  for (const boat of props.boats) {
    box(proj, boat.x, 3.5, boat.z, 11, 6, 34, boat.hue, boat.yaw);
    box(proj, boat.x, 9, boat.z, 8, 6, 12, '#ece4ce', boat.yaw);
    const mx = boat.x + Math.sin(boat.yaw) * 6, mz = boat.z + Math.cos(boat.yaw) * 6;
    proj.segment([mx, 6, mz], [mx, 34, mz], '#6b543a', 2.4);
    proj.quad([[mx, 33, mz], [mx, 10, mz],
      [mx - Math.cos(boat.yaw) * 15, 11, mz + Math.sin(boat.yaw) * 15]], 'rgba(240,236,220,0.92)', 0.92);
  }
  for (const buoy of props.buoys) {
    const bob = Math.sin(time * 1.6 + buoy.z * 0.01) * 1.2;
    box(proj, buoy.x, 2 + bob, buoy.z, 6, 7, 6, '#d8542e', time * 0.1);
  }
}

// A target ring: segmented torus standing vertical, facing a heading.
export function drawRing(proj, ring, time, active) {
  const segs = 22;
  const s = Math.sin(ring.heading), c = Math.cos(ring.heading);
  const pulse = active ? 1 + Math.sin(time * 4) * 0.03 : 1;
  const r = ring.radius * pulse;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const pt = (a, rr) => [
      ring.x + Math.cos(a) * rr * c,
      ring.y + Math.sin(a) * rr,
      ring.z - Math.cos(a) * rr * s,
    ];
    const colour = active
      ? (i % 2 ? '#ffb02e' : '#ff7a1a')
      : 'rgba(160,190,200,0.75)';
    proj.quad([pt(a0, r - 2.6), pt(a1, r - 2.6), pt(a1, r + 2.6), pt(a0, r + 2.6)], colour, active ? 1 : 0.75);
  }
  if (active) {
    proj.segment([ring.x, ring.y - r, ring.z], [ring.x, 0, ring.z], '#ffb02e', 2, 0.4);
  }
}

// Hillside fire: flame cones plus a smoke column of camera-facing puffs.
export function drawFire(proj, fire, time, strength) {
  if (strength <= 0.02) return;
  const baseY = terrainHeight(fire.x, fire.z);
  for (let i = 0; i < 26; i++) {
    const ox = (hashNoise(i, 83) - 0.5) * 190;
    const oz = (hashNoise(i, 89) - 0.5) * 150;
    const gy = terrainHeight(fire.x + ox, fire.z + oz);
    const flick = 0.75 + 0.45 * Math.sin(time * 9 + i * 2.4);
    const hgt = (26 + hashNoise(i, 97) * 30) * strength * flick;
    proj.quad([[fire.x + ox - 11, gy, fire.z + oz], [fire.x + ox + 11, gy, fire.z + oz],
      [fire.x + ox, gy + hgt, fire.z + oz]], i % 3 ? '#e86a1c' : '#f5a623', 0.92);
    proj.quad([[fire.x + ox - 6, gy, fire.z + oz], [fire.x + ox + 6, gy, fire.z + oz],
      [fire.x + ox, gy + hgt * 0.62, fire.z + oz]], '#ffd23e', 0.95);
  }
  for (let i = 0; i < 12; i++) {
    const rise = ((time * 0.07 + i / 12) % 1);
    const cx = fire.x + rise * 260 + Math.sin(i * 3.1) * 30;
    const cy = baseY + 60 + rise * 380;
    const cz = fire.z + rise * 90;
    const rad = 34 + rise * 95;
    billboard(proj, cx, cy, cz, rad, 'rgba(74,72,70,0.5)', 0.5 * strength * (1 - rise * 0.5));
  }
}

export function billboard(proj, cx, cy, cz, radius, colour, alpha, squash) {
  // Soft sprite with a deterministic size wobble so puffs never look stamped.
  const seed = Math.round(cx * 0.37 + cz * 0.91);
  const wobble = 0.88 + hashNoise(seed, 401) * 0.3;
  proj.sprite(cx, cy, cz, radius * wobble, colour, alpha, squash);
}

// Rescue raft with a flare, bobbing where the crew waits.
export function drawRaft(proj, raft, time) {
  const bob = Math.sin(time * 1.8) * 0.8;
  box(proj, raft.x, 2 + bob, raft.z, 15, 4, 15, '#e86a1c', time * 0.05);
  box(proj, raft.x, 5 + bob, raft.z, 10, 3, 10, '#f2e8d2', time * 0.05);
  proj.segment([raft.x, 6 + bob, raft.z], [raft.x + 4, 30 + bob, raft.z], '#ffd23e', 3, 0.9);
  billboard(proj, raft.x + 6, 40 + bob, raft.z, 13, 'rgba(255,150,60,0.55)', 0.55);
}
