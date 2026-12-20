// Cockpit view: a lit panel of flown-looking gauges under a windscreen,
// nose and prop ahead, terrain and the ring still in frame above the dash.
import { drawDial, roundRect } from "./hud.js";
import { stallSpeedKt } from "./flight-model.js";

export function drawCockpit(ctx, game) {
  const { plane, sortie, timeSec } = game;
  drawWindscreenFrame(ctx, plane);
  drawNoseAndPropBlur(ctx, plane, sortie, timeSec);
  drawCompassTape(ctx, plane);
  drawInstrumentPanel(ctx, game);
}
function drawWindscreenFrame(ctx, plane) {
  ctx.fillStyle = "#1a242e";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(300, 430); ctx.lineTo(0, 500);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 0); ctx.lineTo(1130, 0); ctx.lineTo(980, 430); ctx.lineTo(1280, 500);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, 1280, 26);
  ctx.fillStyle = "rgba(255,255,255,.10)";
  ctx.beginPath();
  ctx.moveTo(240, 30); ctx.lineTo(430, 30); ctx.lineTo(300, 420); ctx.lineTo(190, 420);
  ctx.closePath(); ctx.fill();
  // slip ball: the little ball that tells the truth about the turn
  ctx.fillStyle = "rgba(8,18,28,.8)";
  roundRect(ctx, 880, 138, 150, 32, 16); ctx.fill();
  ctx.beginPath();
  ctx.arc(955 + Math.sin(plane.roll) * 48, 154, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd23e"; ctx.fill();
  ctx.strokeStyle = "#eaf4ff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(944, 140); ctx.lineTo(944, 168);
  ctx.moveTo(966, 140); ctx.lineTo(966, 168); ctx.stroke();
}
function drawNoseAndPropBlur(ctx, plane, sortie, timeSec) {
  ctx.save();
  ctx.translate(640, 452);
  ctx.scale(1, 0.30);
  ctx.beginPath(); ctx.arc(0, 0, 300, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(225,238,246,.16)"; ctx.fill();
  ctx.strokeStyle = "rgba(245,250,255,.45)"; ctx.lineWidth = 8; ctx.stroke();
  const a = timeSec * (6 + plane.throttle * 30);
  ctx.strokeStyle = "rgba(38,34,28,.5)"; ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * -286, Math.sin(a) * -286);
  ctx.lineTo(Math.cos(a) * 286, Math.sin(a) * 286);
  ctx.stroke();
  ctx.restore();
  const grad = ctx.createLinearGradient(520, 430, 760, 430);
  grad.addColorStop(0, "#5d3a28");
  grad.addColorStop(0.5, sortie.frame.paint);
  grad.addColorStop(1, "#40281a");
  ctx.beginPath();
  ctx.moveTo(512, 520); ctx.quadraticCurveTo(640, 408, 768, 520);
  ctx.lineTo(768, 560); ctx.lineTo(512, 560); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.fillStyle = sortie.frame.trim;
  ctx.fillRect(628, 438, 24, 110);
}
function drawCompassTape(ctx, plane) {
  const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = "rgba(8,18,28,.82)";
  roundRect(ctx, 470, 424, 340, 42, 10); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.5)"; ctx.stroke();
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 22px Verdana"; ctx.textAlign = "center";
  for (let off = -45; off <= 45; off += 15) {
    const deg = Math.round(((hdg + off) % 360 + 360) % 360);
    const label = deg % 90 === 0 ? ["N", "E", "S", "W"][deg / 90] : String(Math.round(deg / 10));
    ctx.fillText(label, 640 + off * 3.4, 453);
  }
  ctx.fillStyle = "#ffd23e";
  ctx.beginPath();
  ctx.moveTo(640, 424); ctx.lineTo(629, 440); ctx.lineTo(651, 440);
  ctx.closePath(); ctx.fill();
}
function drawInstrumentPanel(ctx, game) {
  const { plane, sortie } = game;
  const panel = ctx.createLinearGradient(0, 500, 0, 720);
  panel.addColorStop(0, "#2b3742");
  panel.addColorStop(1, "#131c24");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(60, 720); ctx.lineTo(120, 516);
  ctx.quadraticCurveTo(640, 462, 1160, 516);
  ctx.lineTo(1220, 720); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#0a0f14"; ctx.lineWidth = 4; ctx.stroke();
  // rivets along the coaming
  ctx.fillStyle = "#93a7b8";
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.arc(170 + i * 63, 528 - Math.sin(i / 15 * Math.PI) * 26, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawDial(ctx, 250, 616, 72, "SPD kt", plane.speedKt / 210);
  drawDial(ctx, 430, 616, 72, "ALT ft", (plane.y * 3.28 % 1000) / 1000);
  drawArtificialHorizon(ctx, 640, 606, 82, plane);
  drawDial(ctx, 850, 616, 72, "FUEL", plane.fuel / 280);
  drawDial(ctx, 1030, 616, 72, "RPM", plane.throttle);
  // payload placard: the number that changes how she flies
  const stall = stallSpeedKt(sortie.frame, plane.payloadKg, plane.fuel * 0.72);
  ctx.fillStyle = "#0d141c";
  roundRect(ctx, 516, 676, 248, 38, 8); ctx.fill();
  ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = plane.payloadKg > 0 ? "#ffb02e" : "#7ee08a";
  ctx.font = "bold 21px Verdana"; ctx.textAlign = "center";
  ctx.fillText("PAYLOAD " + plane.payloadKg + " kg · STALL " + stall + " kt", 640, 702);
  // throttle quadrant
  ctx.fillStyle = "#0d141c";
  roundRect(ctx, 1120, 560, 54, 140, 10); ctx.fill();
  ctx.strokeStyle = "#93a7b8"; ctx.stroke();
  const knobY = 686 - plane.throttle * 112;
  ctx.fillStyle = "#c8432b";
  roundRect(ctx, 1112, knobY - 13, 70, 26, 12); ctx.fill();
  ctx.fillStyle = "#eaf4ff"; ctx.font = "bold 14px Verdana";
  ctx.fillText("THR", 1147, 548);
}
function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 130;
  ctx.fillStyle = "#4d84a8";
  ctx.fillRect(-r - 20, -r - 40 + pitchPx, (r + 20) * 2, r + 40);
  ctx.fillStyle = "#7a5a34";
  ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 40);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-r, pitchPx - 2, r * 2, 4);
  for (const step of [-40, -20, 20, 40]) {
    ctx.fillRect(-26, pitchPx + step, 52, 3);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#c8d6e2"; ctx.lineWidth = 4; ctx.stroke();
  // fixed aircraft symbol
  ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy); ctx.lineTo(cx - 18, cy); ctx.lineTo(cx - 18, cy + 12);
  ctx.moveTo(cx + 58, cy); ctx.lineTo(cx + 18, cy); ctx.lineTo(cx + 18, cy + 12);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd23e"; ctx.fill();
  ctx.fillStyle = "#8fc3e4"; ctx.font = "bold 14px Verdana"; ctx.textAlign = "center";
  ctx.fillText("HORIZON", cx, cy + r - 10);
}
