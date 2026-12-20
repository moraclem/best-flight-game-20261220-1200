// Ops board: browse the generated sorties, see the aircraft and her damage,
// spend salvage on refits, then fly. The counted scale is printed honestly.
import { generateSortie, describeSortieCount, TOTAL_SORTIES } from "./generator.js";
import { REFITS } from "./save.js";
import { roundRect } from "./hud.js";

export function drawOpsBoard(ctx, game) {
  const { save, boardIndex, plane } = game;
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, "#16242f");
  bg.addColorStop(1, "#0c141c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#f4e3c2";
  ctx.font = "bold 44px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("Every Crate You Drop Makes Her Lighter", 44, 62);
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 27px Verdana";
  ctx.fillText(TOTAL_SORTIES.toLocaleString("en-US") + " SORTIES ON THE BOARD", 44, 102);
  ctx.fillStyle = "#a9c6da";
  ctx.font = "19px Verdana";
  ctx.fillText(describeSortieCount() + " — every one generated, seeded, flyable", 44, 130);
  drawSortieList(ctx, boardIndex);
  drawAircraftCard(ctx, game);
  drawRefitShelf(ctx, save);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 21px Verdana";
  ctx.fillText("↑↓ choose sortie · PgUp/PgDn jump 24 · Enter fly · 1-6 buy refit · H help", 44, 694);
  ctx.textAlign = "right";
  ctx.fillStyle = "#7ee08a";
  ctx.fillText("SALVAGE " + save.salvage + " · FLOWN " + save.flown, 1236, 694);
  ctx.textAlign = "left";
}
function drawSortieList(ctx, boardIndex) {
  ctx.fillStyle = "rgba(255,255,255,.05)";
  roundRect(ctx, 36, 150, 716, 500, 14); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.35)"; ctx.lineWidth = 2; ctx.stroke();
  for (let row = 0; row < 8; row++) {
    const sortie = generateSortie(boardIndex + row);
    const y = 166 + row * 60;
    if (row === 0) {
      ctx.fillStyle = "rgba(255,210,62,.16)";
      roundRect(ctx, 48, y - 6, 692, 56, 10); ctx.fill();
      ctx.strokeStyle = "#ffd23e"; ctx.stroke();
    }
    ctx.fillStyle = row === 0 ? "#ffd23e" : "#8fc3e4";
    ctx.font = "bold 19px Verdana";
    ctx.fillText(sortie.code, 64, y + 22);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 23px Verdana";
    ctx.fillText(sortie.mission.name + " — " + sortie.valley.name, 150, y + 22);
    ctx.fillStyle = "#a9c6da";
    ctx.font = "18px Verdana";
    ctx.fillText(sortie.frame.name + " · " + sortie.weather.name +
      " · payload " + sortie.mission.payloadKg + " kg · pay " + sortie.paySalvage, 150, y + 46);
  }
}
function drawAircraftCard(ctx, game) {
  const sortie = generateSortie(game.boardIndex);
  const frame = sortie.frame;
  ctx.fillStyle = "rgba(255,255,255,.05)";
  roundRect(ctx, 776, 150, 468, 268, 14); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.35)"; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px Verdana";
  ctx.fillText(frame.name + " — " + frame.blurb, 800, 192);
  ctx.fillStyle = "#a9c6da"; ctx.font = "19px Verdana";
  ctx.fillText("empty " + frame.emptyKg + " kg · payload " + sortie.mission.payloadKg +
    " kg · fuel " + sortie.fuelLitres + " L", 800, 222);
  ctx.fillText(sortie.mission.verb, 800, 250);
  drawDamageDiagram(ctx, 1010, 320, game.plane, frame);
}
function drawDamageDiagram(ctx, cx, cy, plane, frame) {
  const dmg = plane ? plane.damage : { leftWing: 0, rightWing: 0, tail: 0, engine: 0, gear: 0, prop: 0 };
  const part = (hurt) => hurt > 0.55 ? "#e4572e" : hurt > 0.2 ? "#ffb02e" : "#7ee08a";
  ctx.save();
  ctx.translate(cx, cy);
  // top-view planform, each part coloured by its damage
  ctx.fillStyle = part(dmg.leftWing);
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-168, 18); ctx.lineTo(-168, 38); ctx.lineTo(-8, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = part(dmg.rightWing);
  ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(168, 18); ctx.lineTo(168, 38); ctx.lineTo(8, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = frame.paint;
  ctx.beginPath(); ctx.ellipse(0, 6, 17, 74, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = part(dmg.tail);
  ctx.beginPath(); ctx.moveTo(-58, 66); ctx.lineTo(58, 66); ctx.lineTo(44, 84); ctx.lineTo(-44, 84); ctx.closePath(); ctx.fill();
  ctx.fillStyle = part(dmg.engine);
  ctx.beginPath(); ctx.arc(0, -62, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = part(dmg.prop); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-46, -76); ctx.lineTo(46, -76); ctx.stroke();
  ctx.fillStyle = part(dmg.gear);
  ctx.beginPath(); ctx.arc(-30, 26, 9, 0, Math.PI * 2); ctx.arc(30, 26, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#a9c6da"; ctx.font = "bold 16px Verdana"; ctx.textAlign = "center";
  ctx.fillText("DAMAGE: wings · tail · engine · gear · prop", cx, cy + 94);
  ctx.textAlign = "left";
}
function drawRefitShelf(ctx, save) {
  ctx.fillStyle = "rgba(255,255,255,.05)";
  roundRect(ctx, 776, 436, 468, 214, 14); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,.35)"; ctx.stroke();
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 23px Verdana";
  ctx.fillText("12 REFITS — spend salvage", 800, 472);
  ctx.font = "18px Verdana";
  REFITS.slice(0, 6).forEach((refit, i) => {
    const y = 502 + i * 24;
    ctx.fillStyle = save.owned[refit.id] ? "#7ee08a" : "#eaf4ff";
    ctx.fillText((i + 1) + ". " + refit.name + " — " + refit.note, 800, y);
    ctx.textAlign = "right";
    ctx.fillText(save.owned[refit.id] ? "FITTED" : refit.cost + "", 1220, y);
    ctx.textAlign = "left";
  });
}
export function drawHelpOverlay(ctx) {
  ctx.fillStyle = "rgba(6,12,18,.9)";
  roundRect(ctx, 240, 70, 800, 580, 18); ctx.fill();
  ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 36px Verdana"; ctx.textAlign = "left";
  ctx.fillText("HOW SHE FLIES", 300, 136);
  const lines = [
    "W / S or ↑ ↓ — pitch (S climbs, W dives)",
    "A / D or ← → — roll into the turn; hold mouse to steer",
    "Shift / Ctrl — throttle up / down",
    "Space — drop the crate: 420 kg gone, stall speed falls,",
    "          she climbs and rolls like a different aeroplane",
    "C — cockpit / chase      B — ops board      P — pause",
    "R — restart sortie       M — mute           H — this help",
    "",
    "Heavy, she stalls fast and climbs slow. Light, she floats.",
    "Thread rings, drop true, then land slow on the strip —",
    "a heavy landing bends gear; a fast one ends the story.",
  ];
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "23px Verdana";
  lines.forEach((line, i) => ctx.fillText(line, 300, 192 + i * 38));
}
export function drawPauseVeil(ctx) {
  ctx.fillStyle = "rgba(6,12,18,.62)";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 64px Verdana"; ctx.textAlign = "center";
  ctx.fillText("PAUSED", 640, 350);
  ctx.font = "24px Verdana";
  ctx.fillText("P to resume · B for the ops board", 640, 400);
  ctx.textAlign = "left";
}
