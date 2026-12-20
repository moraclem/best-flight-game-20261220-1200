// weather.js — three storm fronts that march on the strait across the season.
// A front is a wall of cloud in the west, a wind field, rain and lightning.

import { billboard } from './terrain.js';
import { hashNoise, mixColour } from './renderer3d.js';

export const FRONTS = [
  { name: 'Front I — the Outer Squalls', wallX: -3400, wind: 7, gust: 4, rain: 0.25, dark: 0.25 },
  { name: 'Front II — the Monsoon Wall', wallX: -2750, wind: 12, gust: 8, rain: 0.6, dark: 0.55 },
  { name: 'Front III — Typhoon No. 9\'s shoulder', wallX: -2050, wind: 18, gust: 13, rain: 1, dark: 0.85 },
];

export function frontForSortie(sortieIndex) {
  if (sortieIndex < 3) return FRONTS[0];
  if (sortieIndex < 6) return FRONTS[1];
  return FRONTS[2];
}

// How deep inside the weather a point sits: 0 clear, 1 inside the wall.
export function stormDepth(front, x) {
  const t = (front.wallX + 1500 - x) / 1500;
  return Math.max(0, Math.min(1, t));
}

// Wind blows out of the west, veering and gusting harder near the wall.
export function windAt(front, x, z, time) {
  const depth = stormDepth(front, x);
  const gustWave = Math.sin(time * 0.9 + z * 0.004) + 0.6 * Math.sin(time * 2.3 + x * 0.002);
  const speed = front.wind * (0.45 + depth * 0.9) + front.gust * depth * gustWave * 0.5;
  const direction = Math.PI / 2 + 0.35 * Math.sin(time * 0.13) + depth * 0.3; // mostly toward east
  return {
    x: Math.sin(direction) * speed,
    z: Math.cos(direction) * speed,
    speed: Math.abs(speed),
    depth,
    gust: gustWave * depth,
  };
}

export function drawSky(ctx, w, h, front, plane, dusk) {
  const depth = stormDepth(front, plane.x);
  const horizon = h * 0.52 - plane.pitch * h * 0.55;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (dusk > 0.5) {
    grad.addColorStop(0, '#2c3a5e');
    grad.addColorStop(0.45, '#7a5a6e');
    grad.addColorStop(0.62, '#e88a4e');
    grad.addColorStop(1, '#3a4a5a');
  } else {
    grad.addColorStop(0, mixColour('#2e7fb8', '#46586a', depth * front.dark));
    grad.addColorStop(0.42, mixColour('#7fc3dd', '#6d7f8c', depth * front.dark));
    grad.addColorStop(0.6, mixColour('#cfe9ec', '#93a3a8', depth * front.dark));
    grad.addColorStop(1, mixColour('#9fc6c9', '#5d7078', depth * front.dark));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return horizon;
}

export function drawSunAndClouds(proj, ctx, w, h, front, plane, time, dusk) {
  // Sun disc placed by heading so it swings correctly in turns.
  const sunYaw = 1.15, sunPitch = dusk > 0.5 ? 0.06 : 0.52;
  const rel = Math.atan2(Math.sin(sunYaw - plane.yaw), Math.cos(sunYaw - plane.yaw));
  if (Math.abs(rel) < 1.15) {
    const sx = w / 2 + Math.tan(rel) * proj.focal;
    const sy = h / 2 - Math.tan(sunPitch - plane.pitch) * proj.focal;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
    glow.addColorStop(0, dusk > 0.5 ? 'rgba(255,170,90,0.95)' : 'rgba(255,246,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,226,150,0.45)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = dusk > 0.5 ? '#ffb36b' : '#fff6d8';
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Fair-weather cumulus scattered over the strait, drifting east.
  for (let i = 0; i < 30; i++) {
    const cx = ((hashNoise(i, 101) * 9800 + time * 14) % 9800) - 4900;
    const cz = (hashNoise(i, 103) - 0.5) * 9800;
    const cy = 980 + hashNoise(i, 107) * 460;
    if (cx < front.wallX + 700) continue;
    if (Math.hypot(cx - plane.x, cz - plane.z) < 1500) continue;
    const tone = dusk > 0.5 ? 'rgba(240,190,170,0.55)' : 'rgba(250,252,252,0.6)';
    billboard(proj, cx, cy, cz, 210 + hashNoise(i, 109) * 150, tone, 0.6, 0.46);
    billboard(proj, cx + 150, cy - 46, cz + 30, 150, 'rgba(214,230,236,0.5)', 0.52, 0.44);
    billboard(proj, cx - 145, cy - 34, cz - 20, 132, tone, 0.55, 0.44);
  }
}

// The wall itself: broad, flat, translucent strata along the front line —
// a few very large squashed layers at two depths, not a stack of bubbles —
// with rain streaks slanting out from under the cloud base.
export function drawStormWall(proj, front, plane, time) {
  const wallX = front.wallX - 420; // the visible face stands a little behind the wind line
  for (let i = 0; i < 26; i++) {
    const cz = -5000 + i * 400 + Math.sin(i * 2.7) * 90;
    const rows = 3;
    for (let row = 0; row < rows; row++) {
      const cy = 300 + row * 330 + hashNoise(i, row + 113) * 110;
      // Back layer: darker, larger, further west. Front layer: paler veil.
      for (const layer of [0, 1]) {
        const cx = wallX - layer * 520 - row * 180
          + Math.sin(time * 0.08 + i * 1.3 + layer) * 44
          + (hashNoise(i + layer * 40, row + 307) - 0.5) * 320;
        const dark = 0.2 + row * 0.09 + front.dark * 0.14 + layer * 0.12
          + hashNoise(i, row + 211) * 0.06;
        const alpha = layer === 0 ? 0.5 : 0.72;
        const tone = `rgba(${Math.round(96 - dark * 36)},${Math.round(114 - dark * 34)},${Math.round(130 - dark * 30)},${alpha})`;
        billboard(proj, cx, cy + layer * 60, cz + (layer ? 190 : 0),
          (layer ? 560 : 430) - row * 40, tone, alpha, 0.42);
      }
    }
    // Rain veil hanging under the wall, wide and faint.
    proj.quad([
      [wallX + 60, 430, cz - 230], [wallX + 60, 430, cz + 230],
      [wallX + 430, 0, cz + 280], [wallX + 430, 0, cz - 280],
    ], 'rgba(140,168,182,0.13)', 0.13);
    // Rain streaks beneath the cloud base, slanted east by the wind.
    for (let s = 0; s < 7; s++) {
      const rz = cz - 190 + s * 62 + hashNoise(i, s + 503) * 30;
      const topX = wallX + 130 + hashNoise(i, s + 509) * 220;
      const topY = 330 + hashNoise(i, s + 521) * 130;
      proj.segment([topX, topY, rz], [topX + 150, 0, rz + 26],
        'rgba(185,210,222,0.4)', 2.2, 0.34);
    }
  }
  // Lightning: a jagged bolt somewhere along the wall every few seconds.
  const cycle = Math.floor(time / 3.7);
  const phase = (time % 3.7) / 3.7;
  if (phase < 0.09) {
    const cz = -3200 + hashNoise(cycle, 127) * 6400;
    let px = wallX + 180, py = 880, pz = cz;
    for (let step = 0; step < 7; step++) {
      const nx = px + (hashNoise(cycle, step + 131) - 0.5) * 130;
      const ny = py - 125;
      const nz = pz + (hashNoise(cycle, step + 137) - 0.5) * 90;
      proj.segment([px, py, pz], [nx, ny, nz], '#fdf6c8', 6, 0.95);
      proj.segment([px, py, pz], [nx, ny, nz], 'rgba(190,210,255,0.6)', 13, 0.5);
      px = nx; py = ny; pz = nz;
    }
  }
}

// Rain streaks in a volume around the camera, slanted by the wind.
export function drawRain(proj, front, plane, time) {
  const depth = stormDepth(front, plane.x);
  const amount = front.rain * depth;
  if (amount < 0.04) return;
  const count = Math.floor(340 * amount);
  const wind = windAt(front, plane.x, plane.z, time);
  for (let i = 0; i < count; i++) {
    const seed = hashNoise(i, Math.floor(time * 2.2) + 139);
    const ox = (hashNoise(i, 149) - 0.5) * 340;
    const oz = (hashNoise(i, 151) - 0.5) * 340;
    const oy = ((seed * 260 - (time * 150) % 260) + 260) % 260 - 60;
    const x = plane.x + ox, y = plane.y + oy, z = plane.z + oz;
    if (y < 1) continue;
    proj.segment([x, y, z], [x - wind.x * 0.55, y - 15, z - wind.z * 0.55],
      'rgba(205,228,238,0.55)', 1.6, 0.5);
  }
}

// Whitecaps: foam flecks on the water where the wind is up.
export function drawWhitecaps(proj, front, plane, time) {
  const depth = stormDepth(front, plane.x);
  if (depth < 0.12 && front.wind < 10) return;
  for (let i = 0; i < 130; i++) {
    const x = plane.x + (hashNoise(i, 157) - 0.5) * 2600;
    const z = plane.z + (hashNoise(i, 163) - 0.5) * 2600;
    const drift = (time * (6 + front.wind)) % 90;
    proj.segment([x + drift, 0.7, z], [x + drift + 26 + hashNoise(i, 167) * 30, 0.7, z + 4],
      'rgba(232,246,246,0.7)', 2.4, 0.55);
  }
}
