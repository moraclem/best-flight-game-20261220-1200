// aircraft.js — the aeroplane you fly, drawn big in the chase view: built-up
// fuselage, wing with ailerons and struts, spinning prop, tail feathers, livery,
// and rime ice that visibly grows along every leading edge as icePct rises.

export function drawAircraft(ctx, cx, cy, scale, flight, sortie, ice, timeS) {
  const paint = sortie.plane.paint, trim = sortie.plane.trim;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(timeS * 2.1) * 2.2 + flight.buffet * Math.sin(timeS * 47) * 3);
  ctx.rotate(flight.bankDeg * Math.PI / 180 * 0.82);
  ctx.scale(scale, scale);
  const iceT = ice.pct / 100;

  // Soft shadow blob far below is the renderer's job; here: airframe only.
  drawWing(ctx, -1, paint, trim, iceT);
  drawWing(ctx, 1, paint, trim, iceT);
  drawTail(ctx, paint, trim, iceT);
  drawFuselage(ctx, paint, trim);
  drawPropeller(ctx, flight, timeS);
  if (ice.shedFlashS > 0) drawShedChunks(ctx, ice.shedFlashS, timeS);
  ctx.restore();
}

function drawWing(ctx, side, paint, trim, iceT) {
  const tipX = side * 336, rootX = side * 34;
  const leadY = -42, tipLeadY = -58, trailY = 36, tipTrailY = -6; // dihedral: tips rise
  ctx.beginPath();
  ctx.moveTo(rootX, leadY);
  ctx.lineTo(tipX, tipLeadY);
  ctx.quadraticCurveTo(tipX + side * 16, 2, tipX - side * 6, tipTrailY);
  ctx.lineTo(rootX, trailY);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, leadY, 0, trailY);
  grad.addColorStop(0, paint); grad.addColorStop(1, shade(paint, 0.62));
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.55)"; ctx.lineWidth = 2; ctx.stroke();
  // Rib lines + aileron hinge + livery stripe.
  ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 1.4;
  for (let i = 1; i <= 6; i++) {
    const t = i / 7, x = rootX + (tipX - rootX) * t;
    ctx.beginPath();
    ctx.moveTo(x, leadY + (tipLeadY - leadY) * t + 4);
    ctx.lineTo(x, trailY + (tipTrailY - trailY) * t - 3);
    ctx.stroke();
  }
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(side * 238, -52); ctx.lineTo(side * 294, -56);
  ctx.lineTo(side * 290, -14); ctx.lineTo(side * 234, -2);
  ctx.closePath(); ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  // Struts down to the fuselage.
  ctx.strokeStyle = shade(paint, 0.7); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(side * 152, -12); ctx.lineTo(side * 26, 58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(side * 196, -18); ctx.lineTo(side * 26, 58); ctx.stroke();
  // Navigation light.
  ctx.fillStyle = side < 0 ? "#ff4b3e" : "#37e08b";
  ctx.beginPath(); ctx.arc(tipX, -34, 5, 0, 7); ctx.fill();
  drawRimeIce(ctx, rootX, leadY, tipX, tipLeadY, iceT, side);
}

// Jagged white rime along a leading edge; thickness and icicles grow with ice.
export function drawRimeIce(ctx, x0, y0, x1, y1, iceT, side = 1) {
  if (iceT < 0.03) return;
  const thick = 3 + iceT * 17;
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const jag = Math.sin(i * 12.9898) * 43758.5453 % 1;
    const bump = thick * (0.55 + Math.abs(jag) * 0.8);
    if (i === 0) ctx.moveTo(x, y + 2); else ctx.lineTo(x, y - bump * 0.55);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    ctx.lineTo(x, y + thick * 0.75);
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, y0 - thick, 0, y0 + thick);
  grad.addColorStop(0, "rgba(255,255,255,.98)");
  grad.addColorStop(0.6, "rgba(214,236,248,.95)");
  grad.addColorStop(1, "rgba(160,205,232,.9)");
  ctx.fillStyle = grad; ctx.fill();
  // Icicle teeth hanging off the rime.
  ctx.fillStyle = "rgba(226,243,252,.92)";
  for (let i = 2; i < steps; i += 3) {
    const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + thick * 0.6;
    const len = thick * (0.7 + (i % 5) * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - 3.2, y); ctx.lineTo(x + 3.2, y); ctx.lineTo(x + side * 1.5, y + len);
    ctx.closePath(); ctx.fill();
  }
}

function drawTail(ctx, paint, trim, iceT) {
  // Horizontal stabiliser + fin, close to the camera at the bottom of frame.
  ctx.fillStyle = shade(paint, 0.8);
  ctx.beginPath();
  ctx.moveTo(-118, 138); ctx.lineTo(118, 138); ctx.lineTo(96, 168); ctx.lineTo(-96, 168);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.5)"; ctx.lineWidth = 2; ctx.stroke();
  drawRimeIce(ctx, -112, 140, 112, 140, iceT * 0.8);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-7, 96); ctx.lineTo(9, 92); ctx.lineTo(14, 166); ctx.lineTo(-12, 166);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim;
  ctx.font = "bold 17px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("RL-9", 1, 140);
}

function drawFuselage(ctx, paint, trim) {
  const grad = ctx.createLinearGradient(-46, 0, 46, 0);
  grad.addColorStop(0, shade(paint, 0.55));
  grad.addColorStop(0.42, paint);
  grad.addColorStop(0.58, shade(paint, 1.18));
  grad.addColorStop(1, shade(paint, 0.5));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -148);                       // spinner backplate
  ctx.quadraticCurveTo(40, -118, 44, -52);   // cowling
  ctx.quadraticCurveTo(46, 26, 30, 96);
  ctx.quadraticCurveTo(18, 150, 0, 168);     // tail cone
  ctx.quadraticCurveTo(-18, 150, -30, 96);
  ctx.quadraticCurveTo(-46, 26, -44, -52);
  ctx.quadraticCurveTo(-40, -118, 0, -148);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.5)"; ctx.lineWidth = 2; ctx.stroke();
  // Cheatline + exhaust stubs + cowling panel seams.
  ctx.fillStyle = trim;
  ctx.fillRect(-43, -6, 86, 9);
  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(-38, -88, 10, 22); ctx.fillRect(28, -88, 10, 22);
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 1.6;
  for (const y of [-104, -64, 34, 78, 118]) {
    ctx.beginPath(); ctx.moveTo(-40 + Math.abs(y) * 0.08, y);
    ctx.quadraticCurveTo(0, y + 9, 40 - Math.abs(y) * 0.08, y); ctx.stroke();
  }
  // Fixed gear legs and spats peeking under the wing roots.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#2c333b"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(side * 30, 28); ctx.lineTo(side * 52, 62); ctx.stroke();
    ctx.fillStyle = shade(paint, 0.75);
    ctx.beginPath(); ctx.ellipse(side * 54, 68, 9, 14, side * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = "#161a1f";
    ctx.beginPath(); ctx.ellipse(side * 54, 75, 6.5, 9, side * 0.2, 0, 7); ctx.fill();
  }
  // Canopy glass with a sky glint.
  const glass = ctx.createLinearGradient(0, -84, 0, 8);
  glass.addColorStop(0, "#bfe2f2"); glass.addColorStop(0.5, "#4d7d99"); glass.addColorStop(1, "#274b61");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.quadraticCurveTo(30, -66, 31, -18);
  ctx.quadraticCurveTo(30, 14, 0, 22);
  ctx.quadraticCurveTo(-30, 14, -31, -18);
  ctx.quadraticCurveTo(-30, -66, 0, -86);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(16,24,32,.7)"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.5)";
  ctx.beginPath(); ctx.ellipse(-11, -52, 7, 22, 0.35, 0, 7); ctx.fill();
  // Pilot helmet silhouette.
  ctx.fillStyle = "#20262c";
  ctx.beginPath(); ctx.arc(0, -26, 13, 0, 7); ctx.fill();
  ctx.fillStyle = "#e8eef2"; ctx.fillRect(-13, -32, 26, 5);
}

function drawPropeller(ctx, flight, timeS) {
  const spin = timeS * (14 + flight.throttle * 46);
  ctx.save();
  ctx.translate(0, -152);
  // Blur disc.
  ctx.fillStyle = "rgba(30,36,42,.16)";
  ctx.beginPath(); ctx.ellipse(0, 0, 104, 17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(30,36,42,.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 104, 17, 0, 0, 7); ctx.stroke();
  // Two blades caught mid-spin.
  for (const a of [spin, spin + Math.PI]) {
    const x = Math.cos(a) * 100, y = Math.sin(a) * 15;
    ctx.strokeStyle = "#23282e"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = "#e8c33a"; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(x * 0.86, y * 0.86); ctx.lineTo(x, y); ctx.stroke();
  }
  ctx.fillStyle = "#39424c";
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
  ctx.restore();
}

function drawShedChunks(ctx, flashS, timeS) {
  ctx.fillStyle = "rgba(235,248,255,.95)";
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (60 + (i * 53) % 260);
    const y = -30 + (1 - flashS) * 190 + (i * 29) % 40;
    const s = 3 + (i % 4) * 2.2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(timeS * 6 + i);
    ctx.fillRect(-s / 2, -s / 2, s, s * 0.7);
    ctx.restore();
  }
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round((n >> 16) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
