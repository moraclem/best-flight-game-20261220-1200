// renderer.js — software-3D world: gradient sky with sun, a projected heightfield
// mesh (valley, river, lake, snow ridges), town houses with lit windows, the strip
// with threshold markings, gate rings, sun-break shafts and the icing cloud deck.

import { terrainHeightM, terrainColour, townHouses } from "./terrain.js";
import { drawAircraft } from "./aircraft.js";
import { drawCockpit } from "./cockpit.js";

const FT = 3.28084;

export function makeCamera(flight, mode) {
  const rad = flight.headingDeg * Math.PI / 180;
  const back = mode === "cockpit" ? 0 : 58;
  const up = mode === "cockpit" ? 2.2 : 15;
  return {
    x: flight.x - Math.sin(rad) * back,
    z: flight.z - Math.cos(rad) * back,
    altM: flight.altFt / FT + up,
    headingDeg: flight.headingDeg,
    pitchDeg: flight.pitchDeg * 0.5 - (mode === "cockpit" ? 3 : 7.5),
    bankDeg: flight.bankDeg * (mode === "cockpit" ? 0.85 : 0.35),
  };
}

// Project a world point (metres, altM) to screen; null when behind the camera.
export function project(cam, W, H, x, z, altM) {
  const rad = cam.headingDeg * Math.PI / 180;
  const dx = x - cam.x, dz = z - cam.z;
  const fwd = dx * Math.sin(rad) + dz * Math.cos(rad);
  const right = dx * Math.cos(rad) - dz * Math.sin(rad);
  if (fwd < 6) return null;
  const pitch = cam.pitchDeg * Math.PI / 180;
  const dy = altM - cam.altM;
  const upCam = dy * Math.cos(pitch) - fwd * Math.sin(pitch);
  const fwdCam = fwd * Math.cos(pitch) + dy * Math.sin(pitch);
  if (fwdCam < 6) return null;
  const focal = W * 0.62;
  let sx = W / 2 + right / fwdCam * focal;
  let sy = H / 2 - upCam / fwdCam * focal;
  const bank = cam.bankDeg * Math.PI / 180;
  const ox = sx - W / 2, oy = sy - H / 2;
  sx = W / 2 + ox * Math.cos(bank) - oy * Math.sin(bank);
  sy = H / 2 + ox * Math.sin(bank) + oy * Math.cos(bank);
  return { x: sx, y: sy, fwd, scale: focal / fwdCam };
}

export function drawWorld(ctx, W, H, state, timeS) {
  const { flight, sortie, ice, cameraMode } = state;
  const cam = makeCamera(flight, cameraMode);
  drawSky(ctx, W, H, sortie, cam, timeS);
  drawTerrainMesh(ctx, W, H, cam, sortie);
  drawSunBreakShafts(ctx, W, H, cam, sortie, timeS);
  drawTown(ctx, W, H, cam, sortie);
  drawRunway(ctx, W, H, cam, sortie, timeS);
  drawCloudDeck(ctx, W, H, cam, sortie, flight, timeS);
  drawGateRings(ctx, W, H, cam, sortie, state, timeS);
  if (cameraMode === "cockpit") drawCockpit(ctx, W, H, flight, sortie, ice, timeS);
  else drawAircraft(ctx, W / 2, H * 0.69, W / 1280 * 0.94, flight, sortie, ice, timeS);
  if (ice.inDeck) drawDeckFog(ctx, W, H, ice);
}

function drawSky(ctx, W, H, sortie, cam, timeS) {
  const winter = sortie.season.palette === "winter";
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, winter ? "#7fa8c8" : "#5d9fd0");
  grad.addColorStop(0.55, "#a8cfe4");
  grad.addColorStop(1, "#e6eef0");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Sun with a cold halo, fixed to the north-east so turns read against it.
  const sun = project(cam, W, H, cam.x + 26000, cam.z + 42000, cam.altM + 15000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 6, sun.x, sun.y, 190);
    halo.addColorStop(0, "rgba(255,246,214,.95)");
    halo.addColorStop(0.25, "rgba(255,238,190,.45)");
    halo.addColorStop(1, "rgba(255,238,190,0)");
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = "#fff7dc";
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, 7); ctx.fill();
  }
  // Distant ridge silhouettes for depth — soft, hazy, low on the horizon.
  for (const [alpha, lift, freq] of [[0.22, 0.045, 1.7], [0.34, 0.028, 2.6]]) {
    ctx.fillStyle = `rgba(96,128,152,${alpha})`;
    ctx.beginPath(); ctx.moveTo(0, H * 0.54);
    for (let i = 0; i <= 40; i++) {
      const x = i / 40 * W;
      const y = H * 0.54 - (Math.sin(i * freq * 0.42 + sortie.route.seed) * 0.5 + 0.75) * H * lift * 2;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.58); ctx.lineTo(0, H * 0.58); ctx.closePath(); ctx.fill();
  }
}

function drawTerrainMesh(ctx, W, H, cam, sortie) {
  const rad = cam.headingDeg * Math.PI / 180;
  const fx = Math.sin(rad), fz = Math.cos(rad);
  const rx = Math.cos(rad), rz = -Math.sin(rad);
  const rows = [];
  const ROWS = 40, COLS = 46;
  for (let i = 0; i <= ROWS; i++) {
    const dist = 26 * Math.pow(1.17, i);           // 26 m .. ~14 km
    const halfWidth = 70 + dist * 1.02;
    const row = [];
    for (let j = 0; j <= COLS; j++) {
      const lat = (j / COLS - 0.5) * 2 * halfWidth;
      const wx = cam.x + fx * dist + rx * lat;
      const wz = cam.z + fz * dist + rz * lat;
      const h = terrainHeightM(wx, wz, sortie.route.seed);
      row.push({ p: project(cam, W, H, wx, wz, h), h, wx, wz });
    }
    rows.push(row);
  }
  for (let i = ROWS - 1; i >= 0; i--) {
    for (let j = 0; j < COLS; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const hMid = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(b.h - a.h) / 90 + Math.abs(d.h - a.h) / 90;
      const checker = (Math.floor(a.wx / 420) + Math.floor(a.wz / 420)) % 2;
      ctx.fillStyle = terrainColour(hMid, slope, sortie.season.palette, sortie.season.snowLineFt, checker);
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.1; // seal antialias seams
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  drawRiverGlints(ctx, W, H, cam, sortie);
}

function drawRiverGlints(ctx, W, H, cam, sortie) {
  // A proper ribbon of water down the valley floor, glinting on top.
  const left = [], right = [];
  for (let z = cam.z - 300; z < cam.z + 10000; z += 220) {
    const bend = Math.sin(z * 0.00045 + sortie.route.seed) * 620 - 140;
    const h = terrainHeightM(bend, z, sortie.route.seed) + 1.5;
    const a = project(cam, W, H, bend - 34, z, h);
    const b = project(cam, W, H, bend + 34, z, h);
    if (a && b) { left.push(a); right.push(b); }
  }
  if (left.length > 1) {
    ctx.fillStyle = "rgba(74,138,172,.92)";
    ctx.beginPath();
    left.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    right.reverse().forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(205,238,252,.8)"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    left.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
  }
}

function drawTown(ctx, W, H, cam, sortie) {
  const houses = townHouses(sortie.route.seed)
    .map((h) => ({ h, base: terrainHeightM(h.x, h.z, sortie.route.seed) }))
    .sort((a, b) => Math.hypot(b.h.x - cam.x, b.h.z - cam.z) - Math.hypot(a.h.x - cam.x, a.h.z - cam.z));
  for (const { h, base } of houses) {
    const p = project(cam, W, H, h.x, h.z, base);
    if (!p || p.fwd > 7000) continue;
    const w = Math.max(2, h.w * p.scale), hh = Math.max(2, h.hgt * p.scale);
    ctx.fillStyle = "#8a7a68";
    ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
    ctx.fillStyle = "#5d4a3a";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - hh); ctx.lineTo(p.x, p.y - hh * 1.42);
    ctx.lineTo(p.x + w * 0.62, p.y - hh); ctx.closePath(); ctx.fill();
    if (w > 9) {
      ctx.fillStyle = h.warm ? "#ffd98a" : "#cfe6f4";
      ctx.fillRect(p.x - w * 0.28, p.y - hh * 0.62, Math.max(2, w * 0.18), Math.max(2, hh * 0.24));
      ctx.fillRect(p.x + w * 0.12, p.y - hh * 0.62, Math.max(2, w * 0.18), Math.max(2, hh * 0.24));
    }
  }
}

function drawRunway(ctx, W, H, cam, sortie, timeS) {
  const rw = sortie.runway;
  const altM = 132;
  const corners = [[-26, -rw.lengthM / 2], [26, -rw.lengthM / 2], [26, rw.lengthM / 2], [-26, rw.lengthM / 2]]
    .map(([dx, dz]) => project(cam, W, H, rw.x + dx, rw.z + dz, altM));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = "#3c434a";
  poly(ctx, corners); ctx.fill();
  ctx.strokeStyle = "#e8eef2"; ctx.lineWidth = 2.5;
  poly(ctx, corners); ctx.stroke();
  // Centreline dashes + threshold bars + touchdown box.
  ctx.fillStyle = "#f2f5f7";
  for (let i = 0; i < 9; i++) {
    const z0 = rw.z - rw.lengthM / 2 + 60 + i * 95;
    const a = project(cam, W, H, rw.x - 1.6, z0, altM + 0.4);
    const b = project(cam, W, H, rw.x + 1.6, z0 + 42, altM + 0.4);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let i = -2; i <= 2; i++) {
    const a = project(cam, W, H, rw.x + i * 9 - 2.4, rw.z - rw.lengthM / 2 + 14, altM + 0.4);
    const b = project(cam, W, H, rw.x + i * 9 + 2.4, rw.z - rw.lengthM / 2 + 62, altM + 0.4);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  // PAPI-style approach lights, blinking in sequence.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, W, H, rw.x - 44, rw.z - rw.lengthM / 2 + 90 + i * 26, altM + 3);
    if (!p) continue;
    ctx.fillStyle = Math.floor(timeS * 2 + i) % 4 === 0 ? "#ffffff" : "#ff5a4e";
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 3.2 * p.scale), 0, 7); ctx.fill();
  }
  const label = project(cam, W, H, rw.x, rw.z - rw.lengthM / 2 - 120, altM + 26);
  if (label && label.fwd < 3600) {
    ctx.fillStyle = "rgba(14,22,30,.72)";
    ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "center";
    const text = "STRIP 36 · LAND HERE";
    ctx.fillRect(label.x - 96, label.y - 17, 192, 24);
    ctx.fillStyle = "#ffe9a8"; ctx.fillText(text, label.x, label.y);
  }
}

function drawGateRings(ctx, W, H, cam, sortie, state, timeS) {
  sortie.rings.forEach((ring, idx) => {
    const p = project(cam, W, H, ring.x, ring.z, ring.altFt / FT);
    if (!p || p.fwd > 9500) return;
    const r = Math.max(7, ring.r * p.scale);
    const isNext = idx === state.nextRing;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.94);
    ctx.strokeStyle = ring.taken ? "rgba(80,220,150,.5)" : isNext ? "#ffb02e" : "rgba(140,210,245,.85)";
    ctx.lineWidth = Math.max(2.5, r * 0.09);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, 7); ctx.stroke();
    // Rotating chevrons on the next ring so the eye finds it.
    if (isNext && !ring.taken) {
      ctx.fillStyle = "#ffb02e";
      for (let i = 0; i < 4; i++) {
        const a = timeS * 1.6 + i * Math.PI / 2;
        ctx.save(); ctx.rotate(a); ctx.translate(r, 0); ctx.rotate(Math.PI / 4);
        const s = Math.max(5, r * 0.14);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      }
    }
    ctx.restore();
    if (isNext && !ring.taken) {
      ctx.fillStyle = "#ffb02e";
      ctx.font = "bold 16px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`GATE ${idx + 1}`, p.x, p.y - r - 12);
    }
  });
}

function drawSunBreakShafts(ctx, W, H, cam, sortie, timeS) {
  for (const b of sortie.sunBreaks) {
    const base = project(cam, W, H, b.x, b.z, 160);
    const top = project(cam, W, H, b.x + 260, b.z, sortie.front.topFt / FT + 500);
    if (!base || !top || base.fwd > 9000) continue;
    const wBase = Math.max(14, b.r * base.scale), wTop = Math.max(10, b.r * 0.55 * top.scale);
    const grad = ctx.createLinearGradient(top.x, top.y, base.x, base.y);
    grad.addColorStop(0, "rgba(255,236,170,.30)");
    grad.addColorStop(1, "rgba(255,236,170,.04)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(top.x - wTop, top.y); ctx.lineTo(top.x + wTop, top.y);
    ctx.lineTo(base.x + wBase, base.y); ctx.lineTo(base.x - wBase, base.y);
    ctx.closePath(); ctx.fill();
  }
}

// The icing deck itself: a broken layer of cold cloud at the front's altitudes,
// drawn as drifting puffs above and below depending where the pilot sits.
function drawCloudDeck(ctx, W, H, cam, sortie, flight, timeS) {
  const deckMidM = (sortie.front.baseFt + sortie.front.topFt) / 2 / FT;
  const puffs = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996; // golden angle scatter
    const dist = 1100 + (i * 211) % 7600;
    const x = cam.x + Math.cos(a + sortie.route.seed) * dist * 0.8;
    const z = cam.z + Math.abs(Math.sin(a + sortie.route.seed)) * dist + 500;
    const y = deckMidM + Math.sin(i * 7.3) * 110;
    const p = project(cam, W, H, x, z, y);
    if (p && p.fwd > 1000) puffs.push({ p, i });
  }
  puffs.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { p, i } of puffs) {
    const r = Math.max(12, 210 * p.scale);
    const grad = ctx.createRadialGradient(p.x, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, "rgba(252,253,255,.42)");
    grad.addColorStop(0.65, "rgba(226,236,244,.24)");
    grad.addColorStop(1, "rgba(210,226,238,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.6, r * 0.46, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(150,175,196,.20)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.28, r * 1.3, r * 0.26, 0, 0, 7); ctx.fill();
    void i; void timeS; void flight;
  }
}

function drawDeckFog(ctx, W, H, ice) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, H * 0.85);
  grad.addColorStop(0, "rgba(238,246,252,0)");
  grad.addColorStop(1, `rgba(238,246,252,${0.28 + ice.pct / 100 * 0.3})`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath();
}
