// The aircraft herself, drawn big in chase view: built wings, tail, canopy,
// prop blur, markings, gear, and the crate slung under her belly whose
// weight the whole game is about.
export function drawChaseAircraft(ctx, plane, frame, timeSec) {
  const cx = 640 - plane.roll * 46;
  const cy = 512 + Math.sin(timeSec * 2.2) * 3 - plane.pitch * 60;
  const bank = plane.roll * 0.85;
  const squash = 1 - Math.abs(plane.pitch) * 0.35;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(1.04, squash * 0.84); // foreshorten: chase view, not a plan view
  drawWing(ctx, -1, frame, plane);
  drawWing(ctx, 1, frame, plane);
  drawTailplane(ctx, frame);
  drawFuselage(ctx, frame, plane);
  drawCanopyAndProp(ctx, frame, plane, timeSec);
  drawSlungCrate(ctx, plane);
  ctx.restore();
  if (plane.damage.engine > 0.25) drawSmokeTrail(ctx, cx, cy - 60, timeSec);
}
function drawWing(ctx, side, frame, plane) {
  const hurt = side < 0 ? plane.damage.leftWing : plane.damage.rightWing;
  const droop = hurt * 26;
  ctx.beginPath();
  ctx.moveTo(side * 34, -6);
  ctx.lineTo(side * 292, -52 + droop);
  ctx.lineTo(side * 306, -30 + droop);
  ctx.lineTo(side * 120, 26);
  ctx.lineTo(side * 36, 30);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -60, 0, 34);
  grad.addColorStop(0, frame.paint);
  grad.addColorStop(1, shade(frame.paint, -38));
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.55)"; ctx.lineWidth = 2; ctx.stroke();
  // aileron hinge line and trim stripe
  ctx.beginPath();
  ctx.moveTo(side * 150, 8); ctx.lineTo(side * 298, -34 + droop);
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(side * 238, -40 + droop); ctx.lineTo(side * 292, -50 + droop);
  ctx.lineTo(side * 300, -30 + droop); ctx.lineTo(side * 248, -16 + droop);
  ctx.closePath(); ctx.fillStyle = frame.trim; ctx.fill();
  // roundel
  ctx.beginPath(); ctx.arc(side * 196, -14 + droop * 0.6, 17, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f1e6"; ctx.fill();
  ctx.beginPath(); ctx.arc(side * 196, -14 + droop * 0.6, 10, 0, Math.PI * 2);
  ctx.fillStyle = frame.paint; ctx.fill();
  if (hurt > 0.3) {
    ctx.fillStyle = "rgba(30,30,30,.5)";
    ctx.beginPath(); ctx.ellipse(side * 250, -30 + droop, 34, 10, side * 0.2, 0, Math.PI * 2); ctx.fill();
  }
}
function drawTailplane(ctx, frame) {
  ctx.beginPath();
  ctx.moveTo(-118, 92); ctx.lineTo(-30, 66); ctx.lineTo(30, 66); ctx.lineTo(118, 92);
  ctx.lineTo(104, 108); ctx.lineTo(-104, 108); ctx.closePath();
  ctx.fillStyle = shade(frame.paint, -18); ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.5)"; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 104); ctx.lineTo(0, 34); ctx.lineTo(16, 66); ctx.lineTo(10, 104); ctx.closePath();
  ctx.fillStyle = frame.trim; ctx.fill(); ctx.stroke();
}
function drawFuselage(ctx, frame, plane) {
  const grad = ctx.createLinearGradient(-44, 0, 44, 0);
  grad.addColorStop(0, shade(frame.paint, -46));
  grad.addColorStop(0.42, frame.paint);
  grad.addColorStop(0.58, shade(frame.paint, 34));
  grad.addColorStop(1, shade(frame.paint, -52));
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(38, -104, 46, -40, 40, 34);
  ctx.bezierCurveTo(36, 82, 20, 112, 0, 116);
  ctx.bezierCurveTo(-20, 112, -36, 82, -40, 34);
  ctx.bezierCurveTo(-46, -40, -38, -104, 0, -118);
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = "rgba(16,22,28,.6)"; ctx.lineWidth = 2; ctx.stroke();
  // spine stripe and registration
  ctx.fillStyle = frame.trim;
  ctx.fillRect(-7, -104, 14, 196);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#18222c";
  ctx.font = "bold 17px Verdana"; ctx.textAlign = "center";
  ctx.fillText(frame.id.toUpperCase() + "-7", 6, 6);
  ctx.restore();
  // exhaust stubs and gear legs with wheels
  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(-52, -66, 16, 8); ctx.fillRect(36, -66, 16, 8);
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#26313c"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 30, 30); ctx.lineTo(side * 62, 78); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(side * 66, 88, 13, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#151a1f"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 66, 88, 6, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#9fb2c0"; ctx.fill();
  }
  if (plane.damage.gear > 0.4) {
    ctx.strokeStyle = "#111"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-62, 78); ctx.lineTo(-88, 96); ctx.stroke();
  }
}
function drawCanopyAndProp(ctx, frame, plane, timeSec) {
  // prop blur disc at the nose, ahead of the canopy
  ctx.save();
  ctx.translate(0, -122);
  ctx.scale(1, 0.32);
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(220,232,240,.20)"; ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,.5)"; ctx.lineWidth = 5; ctx.stroke();
  const a = timeSec * (6 + plane.throttle * 26);
  ctx.strokeStyle = "rgba(40,36,30,.55)"; ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * -108, Math.sin(a) * -108);
  ctx.lineTo(Math.cos(a) * 108, Math.sin(a) * 108);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -120, 13, 0, Math.PI * 2);
  ctx.fillStyle = frame.trim; ctx.fill();
  ctx.strokeStyle = "rgba(20,26,32,.6)"; ctx.stroke();
  // glass canopy with a sky reflection and the pilot's helmet
  const glass = ctx.createLinearGradient(-26, -96, 26, -34);
  glass.addColorStop(0, "#bfe6f7"); glass.addColorStop(0.5, "#4d84a8"); glass.addColorStop(1, "#274b66");
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.bezierCurveTo(27, -92, 30, -52, 22, -30);
  ctx.lineTo(-22, -30);
  ctx.bezierCurveTo(-30, -52, -27, -92, 0, -98);
  ctx.closePath(); ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = "#1c2833"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -58, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#e8b98a"; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -63, 12, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#8a3324"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-16, -88); ctx.lineTo(-6, -44); ctx.stroke();
}
function drawSlungCrate(ctx, plane) {
  if (plane.payloadKg <= 0) return;
  ctx.strokeStyle = "#3a2c1c"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-24, 44); ctx.lineTo(-30, 76);
  ctx.moveTo(24, 44); ctx.lineTo(30, 76); ctx.stroke();
  const grad = ctx.createLinearGradient(0, 74, 0, 122);
  grad.addColorStop(0, "#b98a4e"); grad.addColorStop(1, "#7d5a30");
  ctx.fillStyle = grad;
  ctx.fillRect(-38, 74, 76, 48);
  ctx.strokeStyle = "#4c3517"; ctx.lineWidth = 3; ctx.strokeRect(-38, 74, 76, 48);
  ctx.beginPath();
  ctx.moveTo(-38, 74); ctx.lineTo(38, 122); ctx.moveTo(38, 74); ctx.lineTo(-38, 122);
  ctx.strokeStyle = "rgba(76,53,23,.7)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 19px Verdana"; ctx.textAlign = "center";
  ctx.fillText(plane.payloadKg + " kg", 0, 104);
}
function drawSmokeTrail(ctx, x, y, timeSec) {
  for (let i = 0; i < 7; i++) {
    const t = (timeSec * 0.7 + i / 7) % 1;
    ctx.beginPath();
    ctx.arc(x + Math.sin(i * 4 + timeSec) * 14 * t, y + t * 130, 8 + t * 30, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(40,40,44," + (0.34 * (1 - t)) + ")";
    ctx.fill();
  }
}
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp255((n >> 16) + amount), g = clamp255(((n >> 8) & 255) + amount), b = clamp255((n & 255) + amount);
  return "rgb(" + r + "," + g + "," + b + ")";
}
function clamp255(v) { return Math.max(0, Math.min(255, v)); }
export function drawAircraftShadow(ctx, screenX, screenY, size, alpha) {
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(1, 0.3);
  ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(10,24,16," + alpha + ")";
  ctx.fill();
  ctx.restore();
}
