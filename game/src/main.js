// Main loop and screens: ops board, flight (chase or cockpit), help, pause.
// Shot modes (?shot=cover|cockpit|board|drop) freeze a composed scene so
// screenshots are real renders of exactly this code.
import { generateSortie, TOTAL_SORTIES } from "./generator.js";
import { createPlane, stepFlight, dropPayload } from "./flight-model.js";
import { createMissionState, stepMission, setBanner, scoreSortie } from "./missions.js";
import { drawWorld } from "./renderer.js";
import { drawChaseAircraft } from "./aircraft.js";
import { drawFlightHud } from "./hud.js";
import { drawCockpit } from "./cockpit.js";
import { drawOpsBoard, drawHelpOverlay, drawPauseVeil } from "./board.js";
import { createInput } from "./input.js";
import { createAudioRig } from "./audio.js";
import { loadSave, storeSave, buyRefit, REFITS } from "./save.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudioRig();
const save = loadSave();
const game = {
  screen: "board", view: "chase", paused: false, help: false,
  boardIndex: Math.min(save.nextSortie || 192, TOTAL_SORTIES - 1),
  sortie: null, plane: null, mission: null, save,
  timeSec: 0, awarded: false, shot: null,
};
function startSortie(index) {
  const sortie = generateSortie(index);
  if (save.owned["long-wing"]) sortie.frame = { ...sortie.frame, wing: sortie.frame.wing * 1.12 };
  if (save.owned["big-prop"]) sortie.frame = { ...sortie.frame, power: sortie.frame.power * 1.1 };
  game.sortie = sortie;
  game.plane = createPlane(sortie, save.owned);
  if (save.owned["light-crates"] && game.plane.payloadKg > 60) game.plane.payloadKg -= 60;
  if (save.owned["extra-tank"]) game.plane.fuel += 60;
  game.mission = createMissionState(sortie);
  game.screen = "flight";
  game.view = "chase";
  game.awarded = false;
  input.setThrottle(game.plane.throttle);
  setBanner(game.mission,
    sortie.mission.name.toUpperCase() + " — " + sortie.mission.verb, game.timeSec, 5);
  audio.unlock();
}
function releasePayload() {
  const result = dropPayload(game.plane, game.sortie.frame);
  if (!result) return;
  const p = game.plane;
  game.mission.crate = {
    x: p.x, y: p.y - 8, z: p.z,
    vx: Math.sin(p.heading) * p.speedKt * 0.42,
    vz: Math.cos(p.heading) * p.speedKt * 0.42, vy: -2,
  };
  setBanner(game.mission,
    "CRATE AWAY −" + result.kg + " kg · STALL " + result.stallBefore + "→" +
    result.stallAfter + " kt · SHE CLIMBS", game.timeSec, 5);
  audio.playSting("drop");
}
function awardFinishedSortie() {
  if (game.awarded || !game.plane.outcome) return;
  game.awarded = true;
  const score = scoreSortie(game.mission, game.plane);
  const pay = Math.round(game.sortie.paySalvage * (score > 500 ? 1 : score > 200 ? 0.55 : 0.2)) +
    (save.owned["salvage-winch"] ? 40 : 0);
  save.salvage += pay;
  save.flown += 1;
  save.bestScore = Math.max(save.bestScore, score);
  save.nextSortie = (game.sortie.index + 1) % TOTAL_SORTIES;
  storeSave(save);
  setBanner(game.mission, game.plane.outcome + " · +" + pay + " salvage · Enter: board", game.timeSec, 12);
  audio.playSting(game.plane.outcomeKind === "crash" ? "bad" : "good");
}
function handleKeys(dt) {
  if (input.wasPressed("h")) game.help = !game.help;
  if (input.wasPressed("m")) audio.toggleMute();
  if (game.screen === "board") {
    if (input.wasPressed("arrowdown") || input.wasPressed("s"))
      game.boardIndex = (game.boardIndex + 1) % TOTAL_SORTIES;
    if (input.wasPressed("arrowup") || input.wasPressed("w"))
      game.boardIndex = (game.boardIndex + TOTAL_SORTIES - 1) % TOTAL_SORTIES;
    if (input.wasPressed("pagedown")) game.boardIndex = (game.boardIndex + 24) % TOTAL_SORTIES;
    if (input.wasPressed("pageup")) game.boardIndex = (game.boardIndex + TOTAL_SORTIES - 24) % TOTAL_SORTIES;
    for (let i = 0; i < 6; i++) {
      if (input.wasPressed(String(i + 1))) buyRefit(save, REFITS[i]);
    }
    if (input.wasPressed("enter") || input.wasPressed(" ")) startSortie(game.boardIndex);
    return;
  }
  if (input.wasPressed("p")) game.paused = !game.paused;
  if (input.wasPressed("c")) game.view = game.view === "chase" ? "cockpit" : "chase";
  if (input.wasPressed("b")) { game.screen = "board"; game.paused = false; }
  if (input.wasPressed("r")) startSortie(game.sortie.index);
  if (input.wasPressed("enter") && game.plane.outcome) game.screen = "board";
  if (!game.paused && input.wasPressed(" ")) releasePayload();
}
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - (frame.last || nowMs)) / 1000));
  frame.last = nowMs;
  if (!game.shot) game.timeSec += dt;
  handleKeys(dt);
  if (game.screen === "flight" && !game.paused && !game.shot && !game.plane.outcome) {
    const actions = input.readFlightActions(dt);
    stepFlight(game.plane, game.sortie, actions, dt);
    stepMission(game.mission, game.plane, game.timeSec);
    awardFinishedSortie();
  }
  if (game.screen === "board") {
    if (!game.plane) { game.sortie = generateSortie(game.boardIndex); game.plane = createPlane(game.sortie, save.owned); }
    drawOpsBoard(ctx, game);
  } else {
    drawWorld(ctx, game);
    if (game.view === "cockpit") drawCockpit(ctx, game);
    else drawChaseAircraft(ctx, game.plane, game.sortie.frame, game.timeSec);
    drawFlightHud(ctx, game);
  }
  if (game.help) drawHelpOverlay(ctx);
  if (game.paused) drawPauseVeil(ctx);
  audio.updateEngine(game.plane ? game.plane.throttle : 0,
    game.plane ? game.plane.speedKt : 0, game.screen === "flight");
  input.endFrame();
  requestAnimationFrame(frame);
}
function composeShotScene(name) {
  game.shot = name;
  game.timeSec = 12.5;
  game.boardIndex = 1073;
  startSortie(1073);
  const p = game.plane;
  game.sortie.rings[0] = { x: 30, y: 330, z: -420, r: 132 };
  game.sortie.dropZone = { x: 460, z: 1150 };
  Object.assign(p, {
    x: -150, y: 315, z: -1680, heading: 0.05, pitch: 0.05, roll: 0.36,
    speedKt: 112, throttle: 0.78, fuel: 196, payloadKg: 420,
  });
  if (name === "board") {
    game.screen = "board";
    p.damage = { leftWing: 0.35, rightWing: 0, tail: 0.1, engine: 0, gear: 0.6, prop: 0 };
    save.salvage = 640; save.flown = 17;
  }
  if (name === "cockpit") {
    game.view = "cockpit";
    Object.assign(p, { x: -60, y: 330, z: -1500, roll: -0.14, pitch: 0.02, speedKt: 104 });
  }
  if (name === "drop") {
    Object.assign(p, { x: -120, y: 372, z: -1080, roll: -0.22, pitch: 0.17, speedKt: 98, payloadKg: 0, dropped: true });
    game.sortie.dropZone = { x: 120, z: 500 };
    game.mission.crate = { x: -30, y: 282, z: -760, vx: 0, vz: 0, vy: -6 };
    setBanner(game.mission, "CRATE AWAY −420 kg · STALL 61→53 kt · SHE CLIMBS", game.timeSec, 99);
  }
  if (name === "cover") {
    setBanner(game.mission, "420 kg ABOARD — DROP IT, CLIMB OUT LIGHT", game.timeSec, 99);
  }
}
const shotName = new URLSearchParams(location.search).get("shot");
if (shotName) composeShotScene(shotName);
requestAnimationFrame(frame);
