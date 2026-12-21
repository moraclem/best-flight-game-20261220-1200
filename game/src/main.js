// main.js — Rime Line: state machine (mission board -> flying -> debrief),
// fixed-step simulation, scoring, and the ring/landing objective checks.
// The one mechanic: wing ice that eats your stall margin until you shed it.

import { buildSortie, ROUTES, FRONTS, AIRCRAFT, SEASONS, OBJECTIVES } from "./missions.js";
import { newFlight, stepFlight, stallMarginKt } from "./flight-model.js";
import { newIceState, stepIcing, fireDeiceBoots } from "./icing.js";
import { newInput } from "./input.js";
import { newAudio } from "./audio.js";
import { drawWorld } from "./renderer.js";
import { drawHud, drawMissionBoard, drawDebrief } from "./hud.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const input = newInput(canvas);
const audio = newAudio();

const state = {
  screen: "board",           // board | flying | paused | debrief
  sel: { route: 0, front: 8, aircraft: 0, season: 0, objective: 0 },
  sortie: null, flight: null, ice: null,
  cameraMode: "chase", nextRing: 0, score: 0, peakIce: 0,
  message: "", messageUntilS: 0, hornCooldownS: 0,
};

function launch(sel) {
  state.sortie = buildSortie(sel);
  state.flight = newFlight(state.sortie);
  state.ice = newIceState(state.sortie.plane.boots);
  state.nextRing = 0;
  state.score = 0;
  state.peakIce = 0;
  state.screen = "flying";
  say(`${state.sortie.goal.name}: ${state.sortie.goal.brief}`);
}

function say(text) {
  state.message = text;
  state.messageUntilS = performance.now() / 1000 + 4.5;
}

function handleBoardKeys() {
  const s = state.sel;
  if (input.takePressed("ArrowRight")) s.route = (s.route + 1) % ROUTES.length;
  if (input.takePressed("ArrowLeft")) s.route = (s.route + ROUTES.length - 1) % ROUTES.length;
  if (input.takePressed("ArrowDown")) s.front = (s.front + 1) % FRONTS.length;
  if (input.takePressed("ArrowUp")) s.front = (s.front + FRONTS.length - 1) % FRONTS.length;
  if (input.takePressed("KeyQ")) s.season = (s.season + SEASONS.length - 1) % SEASONS.length;
  if (input.takePressed("KeyE")) s.season = (s.season + 1) % SEASONS.length;
  if (input.takePressed("Tab")) s.objective = (s.objective + 1) % OBJECTIVES.length;
  for (let i = 0; i < AIRCRAFT.length; i++)
    if (input.takePressed(`Digit${i + 1}`)) s.aircraft = i;
  if (input.takePressed("Enter") || input.mouse.clicked) {
    audio.unlock();
    launch(s);
  }
}

function stepFlying(dt) {
  const { flight, sortie, ice } = state;
  if (input.takePressed("KeyC"))
    state.cameraMode = state.cameraMode === "chase" ? "cockpit" : "chase";
  if (input.takePressed("KeyP")) { state.screen = "paused"; return; }
  if (input.takePressed("KeyR")) { launch(state.sel); return; }
  if (input.takePressed("Space") || input.takePressed("KeyB")) {
    const result = fireDeiceBoots(ice, flight);
    if (result === "shed") { audio.bootsCrack(); state.score += 40; say("Boots fired — ice slab shed."); }
    else if (result === "empty") say("No boot charges left. Find warm air or a sun-break.");
    else if (result === "cooldown") say(`Boots recharging (${ice.bootCooldownS.toFixed(0)}s).`);
    else say("Wings are clean — save the boots.");
  }
  const controls = input.controls();
  const events = [
    ...stepFlight(flight, sortie, ice, controls, dt),
    ...stepIcing(ice, flight, sortie, dt),
  ];
  state.peakIce = Math.max(state.peakIce, ice.pct);
  for (const ev of events) {
    if (ev === "ice-warning") { audio.iceWarning(); say("ICE 40% — stall speed is climbing."); }
    if (ev === "ice-critical") { audio.iceWarning(); say("ICE CRITICAL — shed it now."); }
    if (ev === "fuel-empty") say("Fuel exhausted — glide her in.");
    if (ev === "landed") finishSortie(false);
    if (ev === "crashed") finishSortie(true);
  }
  checkGateRings();
  state.hornCooldownS -= dt;
  if (stallMarginKt(flight, sortie, ice.pct) < 6 && state.hornCooldownS <= 0) {
    audio.stallHorn();
    state.hornCooldownS = 0.9;
  }
  audio.setEngine(flight.throttle, flight.speedKt, state.screen === "flying");
}

function checkGateRings() {
  const { flight, sortie } = state;
  const ring = sortie.rings[state.nextRing];
  if (!ring) return;
  const d = Math.hypot(flight.x - ring.x, flight.z - ring.z);
  const altOk = Math.abs(flight.altFt - ring.altFt) < 420;
  if (d < ring.r && altOk) {
    ring.taken = true;
    state.nextRing += 1;
    const cleanBonus = Math.round((100 - state.ice.pct) * 1.2);
    state.score += 300 + cleanBonus;
    audio.ringChime();
    say(state.nextRing >= sortie.rings.length
      ? "All gates threaded — bring her home to the strip."
      : `Gate ${state.nextRing} threaded (+${300 + cleanBonus}). Next gate ahead.`);
  }
}

function finishSortie(crashed) {
  const { flight, sortie, ice } = state;
  if (crashed) {
    audio.crash();
    state.score = Math.max(0, state.score - 250);
  } else {
    audio.touchdown();
    const gates = sortie.rings.filter((r) => r.taken).length;
    state.score += 500 + gates * 60 + ice.bootsLeft * 35
      + Math.round(flight.fuelGal * 4) - Math.round(flight.damagePct * 3);
    if (sortie.goal.id === "escape" && state.peakIce < 60) state.score += 400;
  }
  audio.setEngine(0, 0, false);
  state.screen = "debrief";
}

function draw(timeS) {
  if (state.screen === "board") {
    drawMissionBoard(ctx, W, H, state.sel, timeS);
    return;
  }
  drawWorld(ctx, W, H, state, timeS);
  if (state.cameraMode === "chase" || state.screen === "debrief") drawHud(ctx, W, H, state, timeS);
  if (state.message && performance.now() / 1000 < state.messageUntilS) {
    ctx.font = "bold 18px system-ui, sans-serif"; ctx.textAlign = "center";
    const w = ctx.measureText(state.message).width + 40;
    const my = state.cameraMode === "cockpit" ? 26 : H - 64;
    ctx.fillStyle = "rgba(12,20,28,.8)";
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, my, w, 38, 9); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(state.message, W / 2, my + 25);
  }
  if (state.screen === "paused") {
    ctx.fillStyle = "rgba(8,14,20,.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 44px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("PAUSED", W / 2, H / 2 - 8);
    ctx.font = "18px system-ui, sans-serif"; ctx.fillStyle = "#cfe0ec";
    ctx.fillText("P resume · R restart · C camera", W / 2, H / 2 + 30);
  }
  if (state.screen === "debrief") drawDebrief(ctx, W, H, state);
}

let lastMs = performance.now();
let accumulator = 0;
function frame(nowMs) {
  const timeS = state.frozenShot ? 2.4 : nowMs / 1000;
  const dt = state.frozenShot ? 0 : Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (state.screen === "board") handleBoardKeys();
  else if (state.screen === "paused") {
    if (input.takePressed("KeyP")) state.screen = "flying";
    if (input.takePressed("KeyR")) launch(state.sel);
  } else if (state.screen === "debrief") {
    if (input.takePressed("KeyR")) launch(state.sel);
    if (input.takePressed("Enter")) state.screen = "board";
  } else {
    accumulator += dt;
    const step = 1 / 120;
    let guard = 0;
    while (accumulator >= step && guard++ < 40) {
      stepFlying(step);
      accumulator -= step;
      if (state.screen !== "flying") { accumulator = 0; break; }
    }
  }
  draw(timeS);
  input.clearFrame();
  requestAnimationFrame(frame);
}

// Screenshot presets: ?shot=cover|cockpit|board|stall poses a real sortie so the
// maker can photograph the game; normal play never passes the parameter.
function applyShotPreset() {
  const shot = new URLSearchParams(location.search).get("shot");
  if (!shot) return;
  state.frozenShot = true;
  if (shot === "board") return;
  launch(state.sel);
  const f = state.flight, s = state.sortie;
  if (shot === "cover") {
    const ring = s.rings[1];
    f.x = ring.x - 270; f.z = ring.z - 760; f.altFt = ring.altFt + 60;
    f.headingDeg = 13; f.speedKt = 112; f.throttle = 0.78; f.bankDeg = -11; f.pitchDeg = 3;
    state.ice.pct = 46; state.ice.inDeck = true;
    state.nextRing = 1; s.rings[0].taken = true; state.score = 1240;
    say("Gate 1 threaded. Ice 46% — deck 2,800–5,200 ft.");
  } else if (shot === "cockpit") {
    const ring = s.rings[1];
    f.x = ring.x - 70; f.z = ring.z - 780; f.altFt = ring.altFt + 40;
    f.headingDeg = 3; f.speedKt = 104; f.throttle = 0.72; f.bankDeg = 5; f.pitchDeg = 2;
    state.ice.pct = 58; state.ice.inDeck = true; state.cameraMode = "cockpit";
    state.nextRing = 1; s.rings[0].taken = true; state.score = 980;
    say("Ice 58% — boots ready, warm air below 3,100 ft.");
  } else if (shot === "stall") {
    const ring = s.rings[2];
    f.x = ring.x - 320; f.z = ring.z - 1150; f.altFt = 4620; f.headingDeg = 14;
    f.speedKt = 76; f.throttle = 0.92; f.bankDeg = 19; f.pitchDeg = 9;
    state.ice.pct = 81; state.ice.inDeck = true; state.peakIce = 81;
    state.nextRing = 2; s.rings[0].taken = s.rings[1].taken = true; state.score = 1610;
    say("Stall margin nearly gone — boots or descend, now.");
  }
}
applyShotPreset();
requestAnimationFrame(frame);
