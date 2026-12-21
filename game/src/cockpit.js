// cockpit.js — the inside view: lit steam gauges (altimeter, airspeed, compass,
// the big ICE gauge, stall-margin and fuel), annunciator lamps, yoke, glareshield,
// and frost creeping in from the windshield corners as the ice builds.

import { stallMarginKt, headingLabel } from "./flight-model.js";
import { outsideTempC } from "./icing.js";

export function drawCockpit(ctx, W, H, flight, sortie, ice, timeS) {
  drawNoseAndProp(ctx, W, H, flight, sortie, timeS);
  drawWindshieldFrame(ctx, W, H, ice);
  const panelY = H * 0.58;
  ctx.fillStyle = "#141a21";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, panelY + 40);
  ctx.quadraticCurveTo(W / 2, panelY - 46, W, panelY + 40);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#1e262f";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, panelY + 58);
  ctx.quadraticCurveTo(W / 2, panelY - 24, W, panelY + 58);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // Panel screws + placard.
  ctx.fillStyle = "#11161c";
  for (const x of [26, W - 26]) for (const y of [panelY + 70, H - 26]) {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#c8b98a";
  ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`${sortie.plane.name.toUpperCase()} · RL-9`, W / 2, panelY + 34);

  const gy = panelY + 150, r = 52;
  gauge(ctx, W * 0.16, gy, r, "AIRSPEED", "KT", flight.speedKt, 0, 200, [0, 50, 100, 150, 200]);
  gauge(ctx, W * 0.315, gy, r, "ALTITUDE", "FT", flight.altFt % 10000, 0, 10000, [0, 2500, 5000, 7500, 10000],
    `${Math.round(flight.altFt).toLocaleString()} FT`);
  drawCompass(ctx, W * 0.47, gy, r, flight.headingDeg);
  drawIceGauge(ctx, W * 0.625, gy, r + 8, ice, flight, sortie);
  const margin = stallMarginKt(flight, sortie, ice.pct);
  gauge(ctx, W * 0.78, gy, r, "STALL MARGIN", "KT", margin + 20, 0, 80, [-20, 0, 20, 40, 60],
    `${margin >= 0 ? "+" : ""}${Math.round(margin)} KT`, margin < 8 ? "#ff5a4e" : "#7ee2a8");
  gauge(ctx, W * 0.915, gy, r - 8, "FUEL", "GAL", flight.fuelGal, 0, sortie.plane.fuelGal,
    [0, Math.round(sortie.plane.fuelGal / 2), sortie.plane.fuelGal],
    `${flight.fuelGal.toFixed(0)} GAL`);

  drawAnnunciators(ctx, W, panelY, flight, ice, margin, timeS);
  drawYoke(ctx, W, H, flight);
  const oat = outsideTempC(flight.altFt, sortie.season, sortie.front);
  ctx.fillStyle = oat < 0 ? "#9fd4f2" : "#ffd98a";
  ctx.font = "bold 16px ui-monospace, monospace"; ctx.textAlign = "left";
  ctx.fillText(`OAT ${oat.toFixed(1)}°C`, 30, panelY + 40);
  ctx.textAlign = "right";
  ctx.fillStyle = "#d7e3ec";
  ctx.fillText(`THR ${Math.round(flight.throttle * 100)}%`, W - 30, panelY + 40);
}

function gauge(ctx, x, y, r, label, unit, value, lo, hi, ticks, readout = null, needleColour = "#f4f7fa") {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, 7);
  ctx.fillStyle = "#0d1116"; ctx.fill();
  ctx.strokeStyle = "#46525e"; ctx.lineWidth = 3; ctx.stroke();
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.2, x, y, r);
  face.addColorStop(0, "#2c3641"); face.addColorStop(1, "#161d24");
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = face; ctx.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.font = `bold ${Math.max(10, r * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const t of ticks) {
    const a = a0 + (t - lo) / (hi - lo) * (a1 - a0);
    const tx = x + Math.cos(a) * r * 0.76, ty = y + Math.sin(a) * r * 0.76;
    ctx.fillStyle = "#cfe0ec";
    ctx.fillText(String(t >= 1000 ? t / 1000 + "k" : t), tx, ty);
    ctx.strokeStyle = "#8fa9bc"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88);
    ctx.lineTo(x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97);
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const na = a0 + frac * (a1 - a0);
  ctx.strokeStyle = needleColour; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * r * 0.82, y + Math.sin(na) * r * 0.82); ctx.stroke();
  ctx.fillStyle = "#e8eef2"; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = "#9fb6c6"; ctx.font = `bold ${Math.max(9, r * 0.18)}px system-ui, sans-serif`;
  ctx.fillText(label, x, y + r * 0.34);
  if (readout) {
    ctx.fillStyle = "#ffe9a8"; ctx.font = `bold ${Math.max(11, r * 0.24)}px ui-monospace, monospace`;
    ctx.fillText(readout, x, y + r * 0.6);
  } else {
    ctx.fillStyle = "#7d95a8"; ctx.font = `${Math.max(10, r * 0.2)}px system-ui, sans-serif`;
    ctx.fillText(unit, x, y + r * 0.66);
  }
  ctx.restore();
}

function drawCompass(ctx, x, y, r, headingDeg) {
  gauge(ctx, x, y, r, "HEADING", "", headingDeg, 0, 360, [0, 90, 180, 270],
    `${String(Math.round(headingDeg)).padStart(3, "0")}° ${headingLabel(headingDeg)}`);
}

function drawIceGauge(ctx, x, y, r, ice, flight, sortie) {
  const danger = ice.pct > 55;
  gauge(ctx, x, y, r, "WING ICE", "%", ice.pct, 0, 100, [0, 25, 50, 75, 100],
    `${Math.round(ice.pct)}% ICE`, danger ? "#ff5a4e" : "#8fd8ff");
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = ice.inDeck ? "#ffcf6e" : ice.melting ? "#7ee2a8" : "#9fb6c6";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText(ice.inDeck ? "▲ ACCRETING IN DECK" : ice.melting ? "▼ MELTING" : "— CLEAR AIR", x, y + r + 24);
  ctx.fillStyle = "#cfe0ec"; ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(`boots × ${ice.bootsLeft}${ice.bootCooldownS > 0 ? ` · ${ice.bootCooldownS.toFixed(0)}s` : " · SPACE"}`, x, y + r + 43);
  ctx.restore();
}

function drawAnnunciators(ctx, W, panelY, flight, ice, margin, timeS) {
  const lamps = [
    ["ICE", ice.pct > 40, "#ffb02e"],
    ["STALL", margin < 8, "#ff5a4e"],
    ["BOOTS RDY", ice.bootsLeft > 0 && ice.bootCooldownS <= 0, "#37e08b"],
    ["FUEL LOW", flight.fuelGal < 8, "#ffb02e"],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const x = W / 2 - 252 + i * 132, y = panelY + 44;
    const blink = on && label === "STALL" && Math.floor(timeS * 3) % 2 === 0;
    ctx.fillStyle = on && !blink ? colour : "#232c35";
    ctx.beginPath(); ctx.roundRect(x, y, 118, 26, 5); ctx.fill();
    ctx.fillStyle = on && !blink ? "#141a20" : "#5d7182";
    ctx.font = "bold 14px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(label, x + 59, y + 18);
  });
}

function drawYoke(ctx, W, H, flight) {
  ctx.save();
  ctx.translate(W / 2, H - 58);
  ctx.rotate(flight.bankDeg * Math.PI / 180 * 0.55);
  ctx.strokeStyle = "#0d1116"; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-92, -16); ctx.quadraticCurveTo(0, 26, 92, -16); ctx.stroke();
  ctx.strokeStyle = "#39434e"; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-92, -16); ctx.quadraticCurveTo(0, 26, 92, -16); ctx.stroke();
  ctx.fillStyle = "#232c35";
  ctx.beginPath(); ctx.roundRect(-34, -8, 68, 30, 8); ctx.fill();
  ctx.fillStyle = "#c8b98a"; ctx.font = "bold 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("RIME", 0, 12);
  ctx.restore();
}

function drawNoseAndProp(ctx, W, H, flight, sortie, timeS) {
  const cx = W / 2, noseY = H * 0.585;
  const grad = ctx.createLinearGradient(cx - 120, 0, cx + 120, 0);
  grad.addColorStop(0, "rgba(0,0,0,.35)");
  grad.addColorStop(0.5, sortie.plane.paint);
  grad.addColorStop(1, "rgba(0,0,0,.4)");
  ctx.fillStyle = sortie.plane.paint;
  ctx.beginPath();
  ctx.moveTo(cx - 118, noseY + 26);
  ctx.quadraticCurveTo(cx - 46, noseY - 52, cx, noseY - 56);
  ctx.quadraticCurveTo(cx + 46, noseY - 52, cx + 118, noseY + 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 118, noseY + 26);
  ctx.quadraticCurveTo(cx - 46, noseY - 52, cx, noseY - 56);
  ctx.quadraticCurveTo(cx + 46, noseY - 52, cx + 118, noseY + 26);
  ctx.closePath(); ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255,255,255,.25)";
  ctx.beginPath(); ctx.ellipse(cx - 26, noseY - 32, 40, 10, -0.18, 0, 7); ctx.fill();
  // Wing roots sweeping out of the bottom corners.
  ctx.fillStyle = sortie.plane.paint;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 90, noseY + 44);
    ctx.lineTo(side < 0 ? 0 : W, noseY + 6);
    ctx.lineTo(side < 0 ? 0 : W, noseY + 52);
    ctx.lineTo(cx + side * 130, noseY + 66);
    ctx.closePath(); ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
  }
  const spin = timeS * (16 + flight.throttle * 50);
  ctx.fillStyle = "rgba(28,34,40,.13)";
  ctx.beginPath(); ctx.ellipse(cx, noseY - 54, 232, 27, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(28,34,40,.3)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, noseY - 54, 232, 27, 0, 0, 7); ctx.stroke();
  for (const a of [spin, spin + Math.PI]) {
    ctx.strokeStyle = "rgba(28,34,40,.7)"; ctx.lineWidth = 11; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx, noseY - 54);
    ctx.lineTo(cx + Math.cos(a) * 226, noseY - 54 + Math.sin(a) * 24); ctx.stroke();
  }
  ctx.fillStyle = "#39424c";
  ctx.beginPath(); ctx.arc(cx, noseY - 54, 10, 0, 7); ctx.fill();
}

function drawWindshieldFrame(ctx, W, H, ice) {
  ctx.strokeStyle = "#141a20"; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(6, H * 0.62); ctx.lineTo(120, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 6, H * 0.62); ctx.lineTo(W - 120, 0); ctx.stroke();
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H * 0.1); ctx.stroke();
  // Frost creeping from the corners, thicker with ice.
  const t = ice.pct / 100;
  if (t < 0.05) return;
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H * 0.6, 1, -1], [W, H * 0.6, -1, -1]]) {
    const grad = ctx.createRadialGradient(x, y, 8, x, y, 150 + t * 330);
    grad.addColorStop(0, `rgba(240,250,255,${0.35 + t * 0.5})`);
    grad.addColorStop(1, "rgba(240,250,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(Math.min(x, x + sx * (170 + t * 350)), Math.min(y, y + sy * (150 + t * 300)),
      170 + t * 350, 150 + t * 300);
  }
}
