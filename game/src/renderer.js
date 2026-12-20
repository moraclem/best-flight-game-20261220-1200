// Software-3D world renderer: shaded relief terrain, coast, town, runway,
// rings and weather, projected from a chase camera that never fights her.
import { terrainHeightAt, terrainColourAt, townHouseSpots, RUNWAY } from "./terrain.js";
import { drawAircraftShadow } from "./aircraft.js";

export function makeCamera(plane, view) {
  const h = plane.heading;
  const pitch = plane.pitch * 0.55 - 0.10;
  const fwd = [Math.sin(h) * Math.cos(pitch), Math.sin(pitch), Math.cos(h) * Math.cos(pitch)];
  const back = view === "cockpit" ? 2 : 52;
  const up = view === "cockpit" ? 3.2 : 15;
  const pos = [plane.x - fwd[0] * back, plane.y - fwd[1] * back + up, plane.z - fwd[2] * back];
  let right = [fwd[2], 0, -fwd[0]];
  const rl = Math.hypot(right[0], right[2]) || 1;
  right = [right[0] / rl, 0, right[2] / rl];
  const camUp = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  return { pos, fwd, right, up: camUp, focal: 780 };
}
export function projectPoint(cam, x, y, z) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  const depth = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (depth < 9) return null;
  const side = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const vert = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: 640 + side / depth * cam.focal, y: 360 - vert / depth * cam.focal, depth };
}
export function drawWorld(ctx, game) {
  const { plane, sortie, mission, timeSec, view } = game;
  drawSky(ctx, sortie, timeSec, plane);
  const cam = makeCamera(plane, view);
  drawTerrainMesh(ctx, cam, plane, sortie);
  drawRunwayStrip(ctx, cam);
  drawTownHouses(ctx, cam, sortie);
  drawPineForest(ctx, cam, plane, sortie);
  drawObjectiveMarkers(ctx, cam, game);
  drawClouds(ctx, cam, plane, sortie, timeSec);
  if (mission.crate && !mission.crateLanded) drawFallingCrate(ctx, cam, mission.crate);
  const groundY = terrainHeightAt(plane.x, plane.z, sortie.valley);
  const shadowAt = projectPoint(cam, plane.x + 26, groundY + 2, plane.z + 10);
  if (shadowAt && view !== "cockpit") {
    const agl = Math.max(0, plane.y - groundY);
    drawAircraftShadow(ctx, shadowAt.x, shadowAt.y,
      Math.max(18, 19000 / Math.max(60, shadowAt.depth)), Math.max(0.08, 0.4 - agl / 1400));
  }
  if (sortie.weather.rain > 0) drawRainStreaks(ctx, sortie.weather.rain, timeSec);
  return cam;
}
function drawSky(ctx, sortie, timeSec, plane) {
  const dusk = sortie.valley.dusk || 0;
  const storm = sortie.weather.rain;
  const grad = ctx.createLinearGradient(0, 0, 0, 470);
  grad.addColorStop(0, mixColour("#3f7fb8", "#2c3e63", dusk + storm * 0.4));
  grad.addColorStop(0.55, mixColour("#8fc3e4", "#c97b4a", dusk));
  grad.addColorStop(1, mixColour("#dceef7", "#f2b879", dusk));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // sun with a halo, low when the valley runs dusk
  const sunX = 168, sunY = 238 + dusk * 120;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, "rgba(255,244,200,.95)");
  halo.addColorStop(0.25, "rgba(255,220,150,.45)");
  halo.addColorStop(1, "rgba(255,220,150,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3c4"; ctx.fill();
  drawDistantRidges(ctx, sortie, plane);
}
function drawDistantRidges(ctx, sortie, plane) {
  // Two hazy ridge lines on the horizon, snow on the far one; they slide
  // slowly against the heading so the world feels wider than the mesh.
  const shift = -((plane ? plane.heading : 0) * 260) % 320;
  const layers = [
    { base: 404, amp: 118, colour: "#7d9db4", snow: true, seed: sortie.valley.seed },
    { base: 424, amp: 74, colour: "#5d8266", snow: false, seed: sortie.valley.seed * 3 + 5 },
  ];
  for (const layer of layers) {
    const peaks = [];
    for (let x = -320; x <= 1600; x += 160) {
      const n = Math.sin((x + layer.seed * 91) * 0.011) * 0.5 +
        Math.sin((x + layer.seed * 37) * 0.0047) * 0.5;
      peaks.push({ x: x + shift, y: layer.base - layer.amp * (0.45 + 0.55 * Math.abs(n)) });
    }
    ctx.beginPath();
    ctx.moveTo(-40, layer.base + 30);
    peaks.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(1320, layer.base + 30);
    ctx.closePath();
    ctx.fillStyle = layer.colour;
    ctx.fill();
    if (layer.snow) {
      ctx.fillStyle = "rgba(244,248,252,.92)";
      for (const p of peaks) {
        if (p.y > layer.base - layer.amp * 0.78) continue;
        ctx.beginPath();
        ctx.moveTo(p.x - 34, p.y + 30); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 34, p.y + 30);
        ctx.lineTo(p.x + 12, p.y + 22); ctx.lineTo(p.x, p.y + 32); ctx.lineTo(p.x - 14, p.y + 20);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}
function drawTerrainMesh(ctx, cam, plane, sortie) {
  const step = 170, span = 2720;
  const cx = Math.round(plane.x / step) * step;
  const cz = Math.round((plane.z + 900) / step) * step;
  const quads = [];
  for (let gx = cx - span; gx < cx + span; gx += step) {
    for (let gz = cz - span; gz < cz + span; gz += step) {
      const corners = [
        [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
      ].map(([x, z]) => {
        const h = terrainHeightAt(x, z, sortie.valley);
        return { x, z, h, p: projectPoint(cam, x, h, z) };
      });
      if (corners.some((c) => !c.p)) continue;
      const depth = corners.reduce((a, c) => a + c.p.depth, 0) / 4;
      if (depth > 6200) continue;
      const midH = corners.reduce((a, c) => a + c.h, 0) / 4;
      const slope = (corners[1].h + corners[2].h - corners[0].h - corners[3].h) / step;
      quads.push({ corners, depth, midH, slope, mx: gx + step / 2, mz: gz + step / 2 });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.beginPath();
    q.corners.forEach((c, i) => i ? ctx.lineTo(c.p.x, c.p.y) : ctx.moveTo(c.p.x, c.p.y));
    ctx.closePath();
    let colour = terrainColourAt(q.mx, q.mz, q.midH, sortie.valley);
    if (q.midH > 4 && q.midH < 78) {
      // patchwork fields on the valley floor, hashed by field block
      const fx = Math.floor(q.mx / 340), fz = Math.floor(q.mz / 340);
      const hash = Math.abs((fx * 73856093) ^ (fz * 19349663)) % 5;
      colour = ["#8aa860", "#c2a96b", "#75975a", "#a98a5a", "#7fae6d"][hash];
      if (Math.abs(q.mx) < 760 && Math.abs(q.mz - 300) < 1250) colour = "#b3a075";
    }
    const light = Math.max(-26, Math.min(30, q.slope * 82));
    colour = shiftColour(colour, light);
    const fog = Math.min(0.72, Math.max(0, (q.depth - 2400) / 5200));
    ctx.fillStyle = mixColour(colour, "#cfe0ea", fog);
    ctx.fill();
  }
}
function drawRunwayStrip(ctx, cam) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2;
  const slab = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
    .map(([x, z]) => projectPoint(cam, x, 19, z));
  if (slab.some((p) => !p)) return;
  ctx.beginPath();
  slab.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = "#3c434a"; ctx.fill();
  ctx.strokeStyle = "#e8e4d4"; ctx.lineWidth = 3; ctx.stroke();
  // centreline dashes and threshold bars, projected so they shrink honestly
  ctx.fillStyle = "#f5f2e2";
  for (let z = -hl + 90; z < hl - 60; z += 150) {
    const a = projectPoint(cam, -3, 20, z), b = projectPoint(cam, 3, 20, z + 74);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (const endZ of [-hl + 26, hl - 26]) {
    for (let i = -2; i <= 2; i++) {
      const p = projectPoint(cam, i * 11, 20, endZ);
      if (p) ctx.fillRect(p.x - 3, p.y - 8, 6, 16);
    }
  }
  const label = projectPoint(cam, 0, 24, -hl + 150);
  if (label && label.depth < 2600) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold " + Math.max(13, 9000 / label.depth) + "px Verdana";
    ctx.textAlign = "center";
    ctx.fillText("09", label.x, label.y);
  }
}
const townCache = new Map();
function drawTownHouses(ctx, cam, sortie) {
  if (!townCache.has(sortie.valley.id)) townCache.set(sortie.valley.id, townHouseSpots(sortie.valley));
  const houses = townCache.get(sortie.valley.id)
    .map((h) => ({ h, p: projectPoint(cam, h.x, 18, h.z) }))
    .filter((o) => o.p && o.p.depth < 4200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { h } of houses) {
    const base = [[-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [h.w / 2, h.d / 2], [-h.w / 2, h.d / 2]];
    const foot = base.map(([dx, dz]) => projectPoint(cam, h.x + dx, 18, h.z + dz));
    const top = base.map(([dx, dz]) => projectPoint(cam, h.x + dx, 18 + h.h, h.z + dz));
    if (foot.some((p) => !p) || top.some((p) => !p)) continue;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      ctx.beginPath();
      ctx.moveTo(foot[i].x, foot[i].y); ctx.lineTo(foot[j].x, foot[j].y);
      ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(top[i].x, top[i].y);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? shadeHex(h.wall, -22) : h.wall;
      ctx.fill();
    }
    const ridgeA = projectPoint(cam, h.x, 18 + h.h + h.w * 0.34, h.z - h.d / 2);
    const ridgeB = projectPoint(cam, h.x, 18 + h.h + h.w * 0.34, h.z + h.d / 2);
    if (ridgeA && ridgeB) {
      ctx.beginPath();
      ctx.moveTo(top[0].x, top[0].y); ctx.lineTo(top[3].x, top[3].y);
      ctx.lineTo(ridgeB.x, ridgeB.y); ctx.lineTo(ridgeA.x, ridgeA.y);
      ctx.closePath(); ctx.fillStyle = h.roof; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(top[1].x, top[1].y); ctx.lineTo(top[2].x, top[2].y);
      ctx.lineTo(ridgeB.x, ridgeB.y); ctx.lineTo(ridgeA.x, ridgeA.y);
      ctx.closePath(); ctx.fillStyle = shadeHex(h.roof, -26); ctx.fill();
    }
    // lit windows
    const win = projectPoint(cam, h.x, 18 + h.h * 0.55, h.z - h.d / 2 - 1);
    if (win && win.depth < 2400) {
      ctx.fillStyle = sortie.valley.dusk > 0.3 ? "#ffd97a" : "#bcd9ea";
      const s = Math.max(2, 2600 / win.depth);
      ctx.fillRect(win.x - s, win.y - s * 0.7, s * 0.8, s * 1.1);
      ctx.fillRect(win.x + s * 0.4, win.y - s * 0.7, s * 0.8, s * 1.1);
    }
  }
}
function drawPineForest(ctx, cam, plane, sortie) {
  let s = sortie.valley.seed * 31337;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const trees = [];
  for (let i = 0; i < 150; i++) {
    const x = plane.x + (next() - 0.5) * 5200;
    const z = plane.z + (next() - 0.28) * 5200;
    const h = terrainHeightAt(x, z, sortie.valley);
    if (h < 34 || h > 330 || Math.abs(x) < 150) continue;
    const p = projectPoint(cam, x, h, z);
    if (p && p.depth < 3800) trees.push({ p, h, size: 26 + next() * 30 });
  }
  trees.sort((a, b) => b.p.depth - a.p.depth);
  for (const t of trees) {
    const px = t.size * 780 / t.p.depth;
    if (px < 3) continue;
    ctx.fillStyle = "#5a4030";
    ctx.fillRect(t.p.x - px * 0.05, t.p.y - px * 0.3, px * 0.1, px * 0.3);
    ctx.fillStyle = "#2f5d33";
    for (let tier = 0; tier < 3; tier++) {
      const w = px * (0.62 - tier * 0.16), yBase = t.p.y - px * (0.22 + tier * 0.3);
      ctx.beginPath();
      ctx.moveTo(t.p.x - w / 2, yBase); ctx.lineTo(t.p.x + w / 2, yBase);
      ctx.lineTo(t.p.x, yBase - px * 0.52);
      ctx.closePath(); ctx.fill();
    }
  }
}
function drawObjectiveMarkers(ctx, cam, game) {
  const { sortie, mission, timeSec } = game;
  sortie.rings.forEach((ring, i) => {
    // Approach gates mark the run-in for every mission; ring/photo sorties
    // score them, the rest fly through on the way to the drop or the strip.
    const scored = sortie.mission.goal === "rings" || sortie.mission.goal === "photo";
    if (!scored && i > 0) return;
    const done = i < mission.ringIndex || (sortie.mission.goal === "photo" && i < mission.photos);
    const active = i === mission.ringIndex || (sortie.mission.goal === "photo" && i === mission.photos) || !scored;
    drawRingGate(ctx, cam, ring, done, active, timeSec);
  });
  if (sortie.mission.goal === "drop" || sortie.mission.goal === "storm-penetration")
    drawDropTarget(ctx, cam, sortie.dropZone, timeSec, "#ffb02e");
  if (sortie.mission.goal === "fire") drawFireLine(ctx, cam, sortie, timeSec);
  if (sortie.mission.goal === "rescue") drawRescueFlare(ctx, cam, sortie, timeSec);
}
function drawRingGate(ctx, cam, ring, done, active, timeSec) {
  const centre = projectPoint(cam, ring.x, ring.y, ring.z);
  if (!centre || centre.depth > 5200) return;
  const radiusPx = ring.r * 780 / centre.depth;
  if (radiusPx < 4) return;
  ctx.save();
  ctx.beginPath(); ctx.arc(centre.x, centre.y, radiusPx, 0, Math.PI * 2);
  ctx.strokeStyle = done ? "rgba(120,220,140,.55)" : active ? "#ffd23e" : "rgba(255,210,62,.5)";
  ctx.lineWidth = Math.max(3, radiusPx * 0.09);
  ctx.shadowColor = active ? "#ffae00" : "transparent";
  ctx.shadowBlur = active ? 18 : 0;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(centre.x, centre.y, radiusPx * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = Math.max(1.5, radiusPx * 0.03); ctx.stroke();
  // chevrons marching round the active ring
  if (active) {
    ctx.fillStyle = "#fff3c4";
    for (let i = 0; i < 8; i++) {
      const a = timeSec * 1.4 + i * Math.PI / 4;
      ctx.beginPath();
      ctx.arc(centre.x + Math.cos(a) * radiusPx, centre.y + Math.sin(a) * radiusPx,
        Math.max(2.5, radiusPx * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
function drawDropTarget(ctx, cam, zone, timeSec, colour) {
  const ground = terrainHeightAt(zone.x, zone.z, null);
  const centre = projectPoint(cam, zone.x, ground + 3, zone.z);
  if (!centre || centre.depth > 5200) return;
  const r = 300 * 780 / centre.depth;
  ctx.save();
  ctx.translate(centre.x, centre.y); ctx.scale(1, 0.34);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = colour; ctx.lineWidth = Math.max(3, r * 0.05); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * (0.55 + 0.1 * Math.sin(timeSec * 3)), 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.font = "bold " + Math.max(13, Math.min(30, r * 0.22)) + "px Verdana";
  ctx.textAlign = "center";
  ctx.fillText("DROP HERE", centre.x, centre.y - r * 0.42);
}
function drawFireLine(ctx, cam, sortie, timeSec) {
  const spot = sortie.fireSpot;
  for (let i = 0; i < 9; i++) {
    const x = spot.x + (i - 4) * 90, z = spot.z + Math.sin(i * 2.4) * 70;
    const ground = terrainHeightAt(x, z, sortie.valley);
    const p = projectPoint(cam, x, ground, z);
    if (!p || p.depth > 4800) continue;
    const s = 60 * 780 / p.depth;
    const flicker = 0.8 + 0.3 * Math.sin(timeSec * 9 + i * 2);
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.4, p.y); ctx.lineTo(p.x + s * 0.4, p.y);
    ctx.lineTo(p.x, p.y - s * flicker);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#e85d1f" : "#f59b23"; ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x + Math.sin(timeSec + i) * s * 0.3, p.y - s * (1.1 + 0.2 * Math.sin(timeSec * 2 + i)),
      s * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(70,66,64,.4)"; ctx.fill();
  }
}
function drawRescueFlare(ctx, cam, sortie, timeSec) {
  const p = projectPoint(cam, sortie.dropZone.x, terrainHeightAt(sortie.dropZone.x, sortie.dropZone.z, sortie.valley) + 6, sortie.dropZone.z);
  if (!p) return;
  ctx.beginPath(); ctx.arc(p.x, p.y, 10 + 5 * Math.sin(timeSec * 6), 0, Math.PI * 2);
  ctx.fillStyle = "#ff4d4d"; ctx.fill();
}
function drawClouds(ctx, cam, plane, sortie, timeSec) {
  let s = sortie.valley.seed * 1013;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const storm = sortie.weather.rain;
  for (let i = 0; i < 22; i++) {
    const x = plane.x + (next() - 0.5) * 9000;
    const z = plane.z + next() * 8000 - 1200;
    const y = 760 + next() * 420 - storm * 260;
    const p = projectPoint(cam, x + timeSec * sortie.weather.wind * 0.4 % 400, y, z);
    if (!p || p.depth > 8000) continue;
    const w = (240 + next() * 260) * 780 / p.depth;
    ctx.fillStyle = storm > 0.4 ? "rgba(88,96,110,.82)" : "rgba(255,255,255,.88)";
    for (let puff = 0; puff < 5; puff++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (puff - 2) * w * 0.22, p.y + Math.sin(puff * 2.1) * w * 0.05,
        w * (0.3 - Math.abs(puff - 2) * 0.045), w * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = storm > 0.4 ? "rgba(60,66,80,.5)" : "rgba(190,214,232,.55)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.09, w * 0.46, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawFallingCrate(ctx, cam, crate) {
  const p = projectPoint(cam, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = Math.max(6, 15000 / p.depth);
  ctx.fillStyle = "#a87c44";
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
  ctx.strokeStyle = "#4c3517"; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 0.9, s * 0.85, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#e4572e"; ctx.fill();
  ctx.strokeStyle = "rgba(60,40,20,.8)"; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.85, p.y - s * 0.9); ctx.lineTo(p.x - s / 2, p.y - s / 2);
  ctx.moveTo(p.x + s * 0.85, p.y - s * 0.9); ctx.lineTo(p.x + s / 2, p.y - s / 2);
  ctx.stroke();
}
function drawRainStreaks(ctx, amount, timeSec) {
  ctx.strokeStyle = "rgba(210,228,244,.4)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 90 * amount; i++) {
    const x = (i * 173 + timeSec * 620) % 1280;
    const y = (i * 291 + timeSec * 980) % 720;
    ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 26);
  }
  ctx.stroke();
}
export function mixColour(a, b, t) {
  const pa = parseColour(a), pb = parseColour(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return "rgb(" + r + "," + g + "," + bl + ")";
}
function parseColour(c) {
  if (c[0] === "#") {
    const n = parseInt(c.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  return c.match(/\d+/g).map(Number);
}
export function shiftColour(hex, amount) {
  if (hex[0] !== "#") return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amount)));
  return "rgb(" + f(n >> 16) + "," + f((n >> 8) & 255) + "," + f(n & 255) + ")";
}
function shadeHex(hex, amount) { return shiftColour(hex, amount); }
