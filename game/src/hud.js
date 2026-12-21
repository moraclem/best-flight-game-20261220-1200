// hud.js — chase-view flight HUD (heading tape, altitude/speed tapes, the big
// ICE gauge with stall-margin bar), the mission board that shows the generator's
// verified sortie count, and the debrief card.

import { stallMarginKt, stallSpeedKt, headingLabel, wrapDeg, clamp } from "./flight-model.js";
import { outsideTempC } from "./icing.js";
import { ROUTES, FRONTS, AIRCRAFT, SEASONS, OBJECTIVES, countSorties, sortieFactors } from "./missions.js";
import { BINDINGS } from "./input.js";

const PANEL = "rgba(12,20,28,.78)";
const INK = "#e9f2f8", DIM = "#9fb6c6", AMBER = "#ffb02e", ICE_BLUE = "#8fd8ff", RED = "#ff5a4e", GREEN = "#37e08b";

export function drawHud(ctx, W, H, state, timeS) {
  const { flight, sortie, ice } = state;
  drawHeadingTape(ctx, W, flight);
  drawTape(ctx, 26, H * 0.3, "SPD", Math.round(flight.speedKt), "KT", 20, 10,
    stallSpeedKt(flight, sortie, ice.pct));
  drawTape(ctx, W - 118, H * 0.3, "ALT", Math.round(flight.altFt), "FT", 200, 100, null);
  drawIceGaugeHud(ctx, W, H, state, timeS);
  drawObjectiveCard(ctx, W, state);
  drawThrottleFuel(ctx, H, state);
  drawWarnings(ctx, W, H, state, timeS);
}

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = "rgba(159,182,198,.4)"; ctx.lineWidth = 1.4; ctx.stroke();
}

function drawHeadingTape(ctx, W, flight) {
  const w = 460, x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 46);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 38, 8); ctx.clip();
  ctx.font = "bold 17px system-ui, sans-serif"; ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const deg = wrapDeg(Math.round((flight.headingDeg + d) / 15) * 15);
    const px = W / 2 + (wrapDelta(deg, flight.headingDeg)) * 3.4;
    ctx.fillStyle = deg % 45 === 0 ? INK : DIM;
    ctx.fillText(deg % 45 === 0 ? headingLabel(deg) : String(deg).padStart(3, "0"), px, y + 30);
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y + 46); ctx.lineTo(W / 2 + 9, y + 46); ctx.lineTo(W / 2, y + 58);
  ctx.closePath(); ctx.fill();
  ctx.font = "bold 19px ui-monospace, monospace"; ctx.textAlign = "center";
  ctx.fillText(`${String(Math.round(flight.headingDeg)).padStart(3, "0")}°`, W / 2, y + 82);
}

function wrapDelta(a, b) { return ((a - b + 540) % 360) - 180; }

function drawTape(ctx, x, y, label, value, unit, step, minor, redLine) {
  const w = 92, h = 252;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip();
  ctx.font = "bold 14px ui-monospace, monospace"; ctx.textAlign = "center";
  const base = Math.round(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += minor) {
    const py = y + h / 2 - (v - value) / step * 34;
    if (py < y + 8 || py > y + h - 8) continue;
    const major = v % step === 0;
    ctx.fillStyle = redLine !== null && v < redLine ? RED : major ? INK : DIM;
    if (major) ctx.fillText(String(v), x + w / 2, py + 5);
    ctx.fillRect(x + w - (major ? 22 : 13), py - 1, major ? 18 : 9, 2);
  }
  if (redLine !== null) {
    const py = y + h / 2 - (redLine - value) / step * 34;
    ctx.fillStyle = RED; ctx.fillRect(x + 4, py - 2, w - 8, 4);
  }
  ctx.restore();
  ctx.fillStyle = "#0d141c";
  ctx.beginPath(); ctx.roundRect(x - 4, y + h / 2 - 19, w + 8, 38, 7); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffe9a8"; ctx.font = "bold 24px ui-monospace, monospace"; ctx.textAlign = "center";
  ctx.fillText(value.toLocaleString(), x + w / 2, y + h / 2 + 8);
  ctx.fillStyle = "rgba(12,20,28,.82)";
  ctx.beginPath(); ctx.roundRect(x + 8, y - 26, w - 16, 20, 6); ctx.fill();
  ctx.fillStyle = "#d7e3ec"; ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 12);
}

// The signature instrument: ICE % as a fat vertical bar, stall margin under it.
function drawIceGaugeHud(ctx, W, H, state, timeS) {
  const { flight, sortie, ice } = state;
  const x = W - 252, y = H * 0.3, w = 108, h = 252;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = "rgba(12,20,28,.82)";
  ctx.beginPath(); ctx.roundRect(x + 2, y - 28, w - 4, 22, 6); ctx.fill();
  ctx.fillStyle = ICE_BLUE; ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("WING ICE", x + w / 2, y - 12);
  const barX = x + 32, barY = y + 42, barW = 40, barH = 126;
  ctx.fillStyle = "#0d141c";
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 7); ctx.fill();
  const fillH = barH * ice.pct / 100;
  const grad = ctx.createLinearGradient(0, barY + barH, 0, barY);
  grad.addColorStop(0, "#3d8fc4"); grad.addColorStop(0.6, "#9fd8f4"); grad.addColorStop(1, "#ffffff");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(barX + 3, barY + barH - fillH + 3, barW - 6, Math.max(0, fillH - 6), 5); ctx.fill();
  ctx.strokeStyle = "rgba(159,182,198,.6)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 7); ctx.stroke();
  for (const pct of [25, 50, 75]) {
    const py = barY + barH - barH * pct / 100;
    ctx.fillStyle = DIM; ctx.font = "11px ui-monospace, monospace"; ctx.textAlign = "left";
    ctx.fillText(String(pct), barX + barW + 5, py + 4);
    ctx.fillRect(barX - 6, py, 6, 1.6);
  }
  const danger = ice.pct > 55 && Math.floor(timeS * 2.4) % 2 === 0;
  ctx.fillStyle = danger ? RED : "#ffffff";
  ctx.font = "bold 27px ui-monospace, monospace"; ctx.textAlign = "center";
  ctx.fillText(`${Math.round(ice.pct)}%`, x + w / 2, y + 34);
  ctx.font = "bold 12.5px system-ui, sans-serif";
  ctx.fillStyle = ice.inDeck ? AMBER : ice.melting ? GREEN : DIM;
  ctx.fillText(ice.inDeck ? "▲ ACCRETING" : ice.melting ? "▼ MELTING" : "CLEAR AIR", x + w / 2, barY + barH + 20);
  // Stall margin: the number ice is eating.
  const margin = stallMarginKt(flight, sortie, ice.pct);
  ctx.fillStyle = margin < 8 ? RED : margin < 18 ? AMBER : GREEN;
  ctx.font = "bold 13.5px ui-monospace, monospace";
  ctx.fillText(`MARGIN ${margin >= 0 ? "+" : ""}${Math.round(margin)}KT`, x + w / 2, barY + barH + 42);
  ctx.fillStyle = DIM; ctx.font = "12.5px system-ui, sans-serif";
  ctx.fillText(`boots ×${ice.bootsLeft}${ice.bootCooldownS > 0 ? ` (${ice.bootCooldownS.toFixed(0)}s)` : " SPACE"}`, x + w / 2, barY + barH + 62);
}

function drawObjectiveCard(ctx, W, state) {
  const { sortie, flight } = state;
  panel(ctx, 26, 16, 348, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9a8"; ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText(sortie.route.name, 42, 44);
  ctx.fillStyle = DIM; ctx.font = "13.5px system-ui, sans-serif";
  ctx.fillText(`${sortie.goal.name} · ${sortie.front.name}`, 42, 66);
  ctx.fillText(`icing deck ${sortie.front.baseFt.toLocaleString()}–${sortie.front.topFt.toLocaleString()} ft · OAT ${outsideTempC(flight.altFt, sortie.season, sortie.front).toFixed(0)}°C`, 42, 86);
  ctx.fillStyle = INK; ctx.font = "bold 15px system-ui, sans-serif";
  const gates = sortie.rings.filter((r) => r.taken).length;
  ctx.fillText(`gates ${gates}/${sortie.rings.length}   score ${state.score.toLocaleString()}`, 42, 110);
  void W;
}

function drawThrottleFuel(ctx, H, state) {
  const { flight, sortie } = state;
  const x = 26, y = H - 118;
  panel(ctx, x, y, 238, 92);
  ctx.textAlign = "left"; ctx.font = "bold 13px system-ui, sans-serif"; ctx.fillStyle = DIM;
  ctx.fillText("THROTTLE", x + 14, y + 24);
  ctx.fillText("FUEL", x + 14, y + 52);
  ctx.fillText("DAMAGE", x + 14, y + 80);
  bar(ctx, x + 92, y + 13, 128, 12, flight.throttle, AMBER);
  bar(ctx, x + 92, y + 41, 128, 12, flight.fuelGal / sortie.plane.fuelGal,
    flight.fuelGal < 8 ? RED : GREEN);
  bar(ctx, x + 92, y + 69, 128, 12, flight.damagePct / 100, RED);
}

function bar(ctx, x, y, w, h, frac, colour) {
  ctx.fillStyle = "#0d141c";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4); ctx.fill();
}

function drawWarnings(ctx, W, H, state, timeS) {
  const { flight, sortie, ice } = state;
  const margin = stallMarginKt(flight, sortie, ice.pct);
  let text = "", colour = AMBER;
  if (flight.stalled) { text = "STALL — NOSE DOWN, ADD POWER"; colour = RED; }
  else if (margin < 8) { text = "STALL MARGIN GONE — SHED ICE OR DESCEND"; colour = RED; }
  else if (ice.pct > 62) { text = "ICE CRITICAL — BOOTS, SUN-BREAK, OR WARM AIR"; colour = RED; }
  else if (ice.inDeck && ice.pct > 34) { text = "ICING — LEAVE THE DECK OR FIRE BOOTS (SPACE)"; }
  else if (flight.fuelGal < 6) { text = "FUEL LOW — LAND SOON"; }
  if (!text) return;
  if (Math.floor(timeS * 2.6) % 2 === 1 && colour === RED) return;
  ctx.font = "bold 21px system-ui, sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 44;
  panel(ctx, W / 2 - w / 2, H * 0.155, w, 40);
  ctx.fillStyle = colour;
  ctx.fillText(text, W / 2, H * 0.155 + 27);
}

// ---- Mission board -------------------------------------------------------

export function drawMissionBoard(ctx, W, H, sel, timeS) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#12222f"); grad.addColorStop(1, "#0a141f");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Frosted top edge.
  ctx.fillStyle = "rgba(220,240,252,.9)";
  for (let x = 0; x < W; x += 14) {
    const len = 8 + Math.abs(Math.sin(x * 12.9898)) * 26;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 7, len);
    ctx.closePath(); ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff"; ctx.font = "900 64px system-ui, sans-serif";
  ctx.fillText("RIME LINE", W / 2, 104);
  ctx.fillStyle = ICE_BLUE; ctx.font = "bold 21px system-ui, sans-serif";
  ctx.fillText("wing-icing flight — the deck is eating your stall margin", W / 2, 138);
  ctx.fillStyle = "#ffe9a8"; ctx.font = "bold 19px ui-monospace, monospace";
  ctx.fillText(`${countSorties().toLocaleString()} verified sorties = ${sortieFactors()}`, W / 2, 170);

  const rows = [
    ["ROUTE", ROUTES[sel.route].name, "←/→"],
    ["COLD FRONT", `${FRONTS[sel.front].name} · deck ${FRONTS[sel.front].baseFt}–${FRONTS[sel.front].topFt} ft`, "↑/↓"],
    ["AIRCRAFT", `${AIRCRAFT[sel.aircraft].name} · stall ${AIRCRAFT[sel.aircraft].stallKt} kt · boots ×${AIRCRAFT[sel.aircraft].boots}`, "1–4"],
    ["SEASON", `${SEASONS[sel.season].name} · freezing level ${SEASONS[sel.season].freezeFt} ft`, "Q/E"],
    ["OBJECTIVE", `${OBJECTIVES[sel.objective].name} — ${OBJECTIVES[sel.objective].brief}`, "TAB"],
  ];
  rows.forEach(([label, value, key], i) => {
    const y = 206 + i * 56;
    panel(ctx, W / 2 - 470, y, 940, 46);
    ctx.textAlign = "left"; ctx.fillStyle = DIM; ctx.font = "bold 14px system-ui, sans-serif";
    ctx.fillText(label, W / 2 - 446, y + 29);
    ctx.fillStyle = INK; ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(value, W / 2 - 300, y + 30);
    ctx.textAlign = "right"; ctx.fillStyle = AMBER; ctx.font = "bold 15px ui-monospace, monospace";
    ctx.fillText(key, W / 2 + 446, y + 29);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#cfe0ec"; ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Ice grows inside the cold deck: stall speed rises, drag rises, controls go heavy.", W / 2, 512);
  ctx.fillText("Descend to warm air, cross a golden sun-break, or crack the de-ice boots — then land the strip.", W / 2, 538);
  const pulse = 0.72 + Math.sin(timeS * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = AMBER; ctx.font = "900 27px system-ui, sans-serif";
  ctx.fillText("ENTER — LAUNCH SORTIE", W / 2, 592);
  ctx.globalAlpha = 1;
  ctx.fillStyle = DIM; ctx.font = "13.5px ui-monospace, monospace";
  ctx.fillText(BINDINGS.slice(0, 5).map(([k, v]) => `${k} ${v}`).join("   ·   "), W / 2, 636);
  ctx.fillText(BINDINGS.slice(5).map(([k, v]) => `${k} ${v}`).join("   ·   "), W / 2, 660);
}

// ---- Debrief -------------------------------------------------------------

export function drawDebrief(ctx, W, H, state) {
  const { flight, sortie, ice } = state;
  ctx.fillStyle = "rgba(8,14,20,.55)"; ctx.fillRect(0, 0, W, H);
  const w = 560, h = 380, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 16);
  ctx.textAlign = "center";
  ctx.fillStyle = flight.crashed ? RED : GREEN;
  ctx.font = "900 42px system-ui, sans-serif";
  ctx.fillText(flight.crashed ? "AIRFRAME LOST" : "SORTIE COMPLETE", W / 2, y + 66);
  ctx.fillStyle = INK; ctx.font = "18px system-ui, sans-serif";
  ctx.fillText(flight.crashed
    ? `The ice won this one over ${sortie.route.name}.`
    : `${flight.landingGrade} at the strip — ${sortie.route.name}.`, W / 2, y + 102);
  const gates = sortie.rings.filter((r) => r.taken).length;
  const lines = [
    ["gates threaded", `${gates} / ${sortie.rings.length}`],
    ["peak wing ice", `${Math.round(state.peakIce)}%`],
    ["boots remaining", `${ice.bootsLeft}`],
    ["fuel remaining", `${flight.fuelGal.toFixed(1)} gal`],
    ["damage", `${Math.round(flight.damagePct)}%`],
    ["flight time", `${Math.floor(flight.elapsedS / 60)}:${String(Math.floor(flight.elapsedS % 60)).padStart(2, "0")}`],
    ["SCORE", state.score.toLocaleString()],
  ];
  lines.forEach(([k, v], i) => {
    const ly = y + 146 + i * 30;
    ctx.textAlign = "left"; ctx.fillStyle = DIM; ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(k, x + 90, ly);
    ctx.textAlign = "right"; ctx.fillStyle = i === lines.length - 1 ? "#ffe9a8" : INK;
    ctx.font = "bold 17px ui-monospace, monospace";
    ctx.fillText(v, x + w - 90, ly);
  });
  ctx.textAlign = "center"; ctx.fillStyle = AMBER; ctx.font = "bold 19px system-ui, sans-serif";
  ctx.fillText("R — fly it again      ENTER — mission board", W / 2, y + h - 26);
}
