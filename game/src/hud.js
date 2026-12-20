// Heads-up display: ALT / SPD / HDG readable across the room, the payload
// mass gauge that tells the game's story, and honest warnings.
import { stallSpeedKt, totalMassKg } from "./flight-model.js";
import { terrainHeightAt } from "./terrain.js";
import { currentObjective } from "./missions.js";

export function drawFlightHud(ctx, game) {
  const { plane, sortie, mission, timeSec } = game;
  const altFt = Math.round(plane.y * 3.28);
  const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
  // top instrument strip
  ctx.fillStyle = "rgba(8,18,28,.78)";
  roundRect(ctx, 18, 14, 1244, 104, 14); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.5)"; ctx.lineWidth = 2; ctx.stroke();
  drawBigReadout(ctx, 52, "ALT", altFt.toLocaleString("en-US"), "ft");
  drawBigReadout(ctx, 330, "SPD", String(Math.round(plane.speedKt)), "kt");
  drawBigReadout(ctx, 560, "HDG", String(hdg).padStart(3, "0") + "°", compassWord(hdg));
  drawPayloadGauge(ctx, game, 800);
  drawFuelThrottleBars(ctx, plane, 1064);
  // mission banner under the strip
  const objective = currentObjective(mission, plane);
  const dist = Math.round(Math.hypot(plane.x - objective.x, plane.z - objective.z));
  ctx.fillStyle = "rgba(8,18,28,.72)";
  roundRect(ctx, 18, 128, 700, 52, 10); ctx.fill();
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 25px Verdana"; ctx.textAlign = "left";
  ctx.fillText(sortie.mission.name.toUpperCase() + " · " + sortie.valley.name, 36, 152);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "20px Verdana";
  ctx.fillText(objective.label + "  —  " + dist.toLocaleString("en-US") + " m", 36, 174);
  drawObjectiveArrow(ctx, plane, objective);
  drawWarnings(ctx, game, timeSec);
  if (mission.banner && timeSec < mission.bannerUntil) drawCentreBanner(ctx, mission.banner);
  if (game.view !== "cockpit") drawMiniPanel(ctx, game);
}
function drawBigReadout(ctx, x, label, value, unit) {
  ctx.fillStyle = "#8fc3e4";
  ctx.font = "bold 19px Verdana"; ctx.textAlign = "left";
  ctx.fillText(label, x, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 52px Verdana";
  ctx.fillText(value, x, 94);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 20px Verdana";
  ctx.fillText(unit, x + w + 8, 94);
}
function drawPayloadGauge(ctx, game, x) {
  const { plane, sortie } = game;
  const stall = stallSpeedKt(sortie.frame, plane.payloadKg, plane.fuel * 0.72);
  ctx.fillStyle = "#8fc3e4";
  ctx.font = "bold 19px Verdana"; ctx.textAlign = "left";
  ctx.fillText("PAYLOAD", x, 44);
  ctx.fillStyle = plane.payloadKg > 0 ? "#ffb02e" : "#7ee08a";
  ctx.font = "bold 40px Verdana";
  ctx.fillText(plane.payloadKg + " kg", x, 86);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 17px Verdana";
  ctx.fillText("stall " + stall + " kt · all-up " + Math.round(totalMassKg(plane, sortie.frame)) + " kg", x, 108);
}
function drawFuelThrottleBars(ctx, plane, x) {
  ctx.font = "bold 17px Verdana"; ctx.textAlign = "left";
  ctx.fillStyle = "#8fc3e4"; ctx.fillText("FUEL", x, 40);
  ctx.fillStyle = "#22384c"; ctx.fillRect(x, 48, 168, 15);
  ctx.fillStyle = plane.fuel < 45 ? "#ff5d4d" : "#7ee08a";
  ctx.fillRect(x, 48, 168 * Math.min(1, plane.fuel / 280), 15);
  ctx.fillStyle = "#8fc3e4"; ctx.fillText("THROTTLE", x, 86);
  ctx.fillStyle = "#22384c"; ctx.fillRect(x, 94 - 6, 168, 13);
  ctx.fillStyle = "#ffd23e";
  ctx.fillRect(x, 88, 168 * plane.throttle, 13);
}
function drawObjectiveArrow(ctx, plane, objective) {
  const bearing = Math.atan2(objective.x - plane.x, objective.z - plane.z);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  ctx.save();
  ctx.translate(1196, 196);
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8,18,28,.72)"; ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.6)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.rotate(rel);
  ctx.beginPath();
  ctx.moveTo(0, -30); ctx.lineTo(13, 14); ctx.lineTo(0, 4); ctx.lineTo(-13, 14);
  ctx.closePath(); ctx.fillStyle = "#ffd23e"; ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#eaf4ff"; ctx.font = "bold 15px Verdana"; ctx.textAlign = "center";
  ctx.fillText("TARGET", 1196, 254);
}
function drawWarnings(ctx, game, timeSec) {
  const { plane, sortie } = game;
  const agl = plane.y - terrainHeightAt(plane.x, plane.z, sortie.valley);
  const warnings = [];
  if (plane.stall) warnings.push("STALL — nose down, add power");
  if (agl < 90 && plane.verticalSpeed < -6) warnings.push("TERRAIN — pull up");
  if (plane.fuel < 40 && plane.fuel > 0) warnings.push("LOW FUEL");
  if (plane.fuel <= 0) warnings.push("ENGINE STARVED — glide her");
  if (sortie.weather.gust >= 12) warnings.push(sortie.weather.name.toUpperCase());
  warnings.slice(0, 2).forEach((text, i) => {
    if (Math.floor(timeSec * 2.4) % 2 === 0 || i > 0) {
      ctx.fillStyle = "rgba(150,26,18,.88)";
      roundRect(ctx, 430, 262 + i * 46, 420, 40, 9); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 22px Verdana"; ctx.textAlign = "center";
      ctx.fillText(text, 640, 290 + i * 46);
    }
  });
}
export function drawCentreBanner(ctx, text) {
  ctx.fillStyle = "rgba(8,18,28,.85)";
  const w = Math.min(1120, Math.max(560, text.length * 21));
  roundRect(ctx, 640 - w / 2, 192, w, 56, 12); ctx.fill();
  ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 29px Verdana"; ctx.textAlign = "center";
  ctx.fillText(text, 640, 229);
}
function drawMiniPanel(ctx, game) {
  const { plane, sortie } = game;
  ctx.fillStyle = "rgba(16,24,32,.88)";
  roundRect(ctx, 18, 576, 330, 128, 14); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.45)"; ctx.lineWidth = 2; ctx.stroke();
  drawDial(ctx, 84, 640, 46, "ALT", (plane.y * 3.28 % 1000) / 1000);
  drawDial(ctx, 196, 640, 46, "SPD", plane.speedKt / 210);
  drawDial(ctx, 302, 640, 40, "FUEL", plane.fuel / 280);
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 16px Verdana"; ctx.textAlign = "center";
  ctx.fillText(sortie.frame.name + " · " + sortie.code, 183, 596);
}
export function drawDial(ctx, cx, cy, r, label, fraction) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#10161d"; ctx.fill();
  ctx.strokeStyle = "#c8d6e2"; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.strokeStyle = "#eaf4ff"; ctx.lineWidth = 2; ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 12), cy + Math.sin(needle) * (r - 12));
  ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#eaf4ff"; ctx.fill();
  ctx.fillStyle = "#8fc3e4";
  ctx.font = "bold 14px Verdana"; ctx.textAlign = "center";
  ctx.fillText(label, cx, cy + r - 8);
}
function compassWord(hdg) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(hdg / 45) % 8];
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
