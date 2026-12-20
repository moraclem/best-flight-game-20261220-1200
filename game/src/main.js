// main.js — Gale Harbor boot, screens, cameras and the frame loop.
// Screens: ops board -> flying (chase or cockpit) -> debrief -> board again.

import { Projector, makeCamera, headingVector } from './renderer3d.js';
import { drawTerrain, drawRunway, drawProps, buildProps, drawRing, drawFire, drawRaft, terrainHeight } from './terrain.js';
import { drawAircraft, drawWake } from './aircraft.js';
import { drawSky, drawSunAndClouds, drawStormWall, drawRain, drawWhitecaps, frontForSortie, stormDepth, windAt, FRONTS } from './weather.js';
import { freshPlane, stepFlight, hullIntegrity } from './flight-model.js';
import { SORTIES, REFITS, makeSortieState, checkLeg, objectivePoint } from './missions.js';
import { drawHud } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { drawBoard, drawDebrief, boardClickTargets, GAME_TITLE } from './board.js';
import { PilotInput } from './input.js';
import { HarbourAudio } from './audio.js';
import { loadSeason, storeSeason, fitBonuses, awardFeat } from './save.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
document.getElementById('boot-note').remove();

const props = buildProps();
const input = new PilotInput(canvas);
const audio = new HarbourAudio();

const game = {
  screen: 'board',
  season: loadSeason(),
  selected: 0,
  plane: freshPlane(SORTIES[0].spawn),
  state: makeSortieState(SORTIES[0]),
  front: FRONTS[0],
  camera: 'chase',
  paused: false,
  time: 0,
  wind: { speed: 0, x: 0, z: 0, depth: 0, gust: 0 },
  objective: null,
  projector: null,
  titleLine: GAME_TITLE,
  debriefText: '',
  debriefLines: [],
  dropFx: null,
  crashTimer: 0,
  awarded: false,
  lastDamage: null,
  shotMode: null,
};

function startSortie(index) {
  const sortie = SORTIES[index];
  game.selected = index;
  game.state = makeSortieState(sortie);
  game.plane = freshPlane(sortie.spawn);
  if (sortie.fuelStart) game.plane.fuel = sortie.fuelStart;
  game.front = frontForSortie(index);
  game.titleLine = sortie.name.toUpperCase();
  game.screen = 'flying';
  game.paused = false;
  game.awarded = false;
  game.crashTimer = 0;
  game.dropFx = null;
  input.throttleTarget = sortie.spawn.throttle ?? 0.6;
  game.season.sortiesFlown += 1;
  storeSeason(game.season);
  audio.start();
}

function finishSortie() {
  const { state, plane, season } = game;
  if (!game.awarded) {
    game.awarded = true;
    game.lastDamage = { ...plane.damage };
    if (state.done && !plane.crashed) {
      const underPar = state.elapsed < state.sortie.par;
      const bonus = underPar ? 25 : 0;
      const cleanBonus = hullIntegrity(plane) > 0.92 ? 20 : 0;
      season.salvage += state.sortie.reward + bonus + cleanBonus;
      if (!season.completed.includes(game.selected)) season.completed.push(game.selected);
      if (state.sortie.raft) season.rescues += 1;
      game.debriefText = state.sortie.debrief;
      game.debriefLines = [
        `Time ${formatTime(state.elapsed)} (par ${formatTime(state.sortie.par)})`,
        `Salvage +${state.sortie.reward}${bonus ? ` +${bonus} under par` : ''}${cleanBonus ? ` +${cleanBonus} clean airframe` : ''}`,
        `Hull ${Math.round(hullIntegrity(plane) * 100)}% · fuel left ${Math.round(plane.fuel * 100)}%`,
      ];
      audio.chime('done');
    } else {
      game.debriefText = plane.crashReason || 'The sortie ends early. The boat will be patched; the strait waits.';
      game.debriefLines = [
        `Legs finished ${state.legIndex} of ${state.sortie.legs.length}`,
        `Hull ${Math.round(hullIntegrity(plane) * 100)}% · salvage unchanged at ${season.salvage}`,
        'Refits on the board make the next attempt kinder.',
      ];
    }
    storeSeason(season);
  }
  game.screen = 'debrief';
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function showMessage(text, seconds = 4.5) {
  game.state.message = text;
  game.state.messageTimer = seconds;
}

function updateFlying(dt) {
  const { plane, state } = game;
  if (input.takePressed('c')) game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
  if (input.takePressed('p')) game.paused = !game.paused;
  if (input.takePressed('m')) showMessage(audio.toggleMute() ? 'Sound off' : 'Sound on', 2);
  if (input.takePressed('v')) {
    input.mouseSteer = !input.mouseSteer;
    showMessage(input.mouseSteer ? 'Mouse steering on — move to bank and climb' : 'Mouse steering off', 2.5);
  }
  if (input.takePressed('h')) game.showHelp = !game.showHelp;
  if (input.takePressed('r')) { startSortie(game.selected); return; }
  if (input.takePressed('escape')) { game.screen = 'board'; return; }
  if (game.paused) return;

  const controls = input.readControls(plane, dt);
  game.controls = controls;
  if (input.takePressed('f')) {
    plane.flaps = plane.flaps >= 1 ? 0 : plane.flaps + 0.5;
    showMessage(`Flaps ${plane.flaps === 0 ? 'up' : plane.flaps === 0.5 ? 'half' : 'full'}`, 2);
  }
  let dropped = false;
  if (input.takePressed('x') && plane.waterLoad > 0.15) {
    dropped = true;
    game.dropFx = { x: plane.x, y: plane.y - 2, z: plane.z, vy: 0, life: 1.6, load: plane.waterLoad };
    plane.waterLoad = 0;
    audio.splash();
  }

  const fit = fitBonuses(game.season);
  if (fit.flaps && plane.flaps > 0) plane.flaps = Math.min(1, plane.flaps + 0.001);
  const events = stepFlight(plane, controls, game.front, fit, dt, game.time);
  for (const event of events) {
    showMessage(event.text, event.kind === 'crash' ? 7 : 4.5);
    if (event.kind === 'warn') audio.chime('warn');
    if (event.text.startsWith('STALL')) audio.stallHorn();
    if (event.text.includes('Greased')) awardFeat(game.season, 'Crosswind greaser');
  }
  if (fit.pump && plane.damage.hull > 0) {
    plane.damage.hull = Math.max(0, plane.damage.hull - dt * 0.004);
  }

  state.elapsed += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  const legEvent = checkLeg(state, plane, { dropped });
  if (legEvent) {
    showMessage(legEvent.text, 5.5);
    audio.chime(legEvent.kind === 'gate' ? 'gate' : 'leg');
    if (legEvent.kind === 'sortie-done') {
      finishSortie();
      return;
    }
  }
  if (plane.crashed) {
    game.crashTimer += dt;
    if (game.crashTimer > 1.8) finishSortie();
  }
  if (game.dropFx) {
    game.dropFx.vy -= 22 * dt;
    game.dropFx.y += game.dropFx.vy * dt;
    game.dropFx.life -= dt;
    if (game.dropFx.y < terrainHeight(game.dropFx.x, game.dropFx.z) + 4) game.dropFx.life = 0;
    if (game.dropFx.life <= 0) game.dropFx = null;
  }
  game.wind = windAt(game.front, plane.x, plane.z, game.time);
  game.objective = objectivePoint(state, plane);
  audio.update(plane, stormDepth(game.front, plane.x), true);
}

function updateBoard() {
  if (input.takePressed('arrowdown')) game.selected = Math.min(SORTIES.length - 1, game.selected + 1);
  if (input.takePressed('arrowup')) game.selected = Math.max(0, game.selected - 1);
  if (input.takePressed('enter')) { startSortie(game.selected); return; }
  if (input.takePressed('m')) audio.toggleMute();
  const click = input.takeClick();
  if (click) {
    audio.start();
    for (const target of boardClickTargets(W)) {
      if (click.x < target.x || click.x > target.x + target.w || click.y < target.y || click.y > target.y + target.h) continue;
      if (target.kind === 'sortie') {
        if (game.selected === target.index) startSortie(target.index);
        else game.selected = target.index;
      } else if (target.kind === 'refit') {
        const refit = target.refit;
        if (!game.season.refits[refit.key] && game.season.salvage >= refit.cost) {
          game.season.salvage -= refit.cost;
          game.season.refits[refit.key] = true;
          storeSeason(game.season);
          audio.chime('gate');
        }
      }
      break;
    }
  }
}

function chaseCamera(plane) {
  // Low, close and offset to starboard: a three-quarter rear view that shows
  // the hull, stripe and bow, with the world opening ahead of her.
  const back = 24;
  const fwd = headingVector(plane.yaw, plane.pitch);
  const rightX = Math.cos(plane.yaw), rightZ = -Math.sin(plane.yaw);
  const camX = plane.x - fwd[0] * back + rightX * 6.5;
  const camY = plane.y - fwd[1] * back + 3.4;
  const camZ = plane.z - fwd[2] * back + rightZ * 6.5;
  const aimX = plane.x + fwd[0] * 80 - rightX * 3;
  const aimY = plane.y + fwd[1] * 80 - 2;
  const aimZ = plane.z + fwd[2] * 80 - rightZ * 3;
  const dx = aimX - camX, dy = aimY - camY, dz = aimZ - camZ;
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  return makeCamera(camX, Math.max(camY, 4), camZ, yaw, pitch, plane.roll * 0.55);
}

function cockpitCamera(plane) {
  const fwd = headingVector(plane.yaw, plane.pitch);
  return makeCamera(
    plane.x + fwd[0] * 3.4,
    plane.y + 2.35,
    plane.z + fwd[2] * 3.4,
    plane.yaw,
    plane.pitch - 0.045,
    plane.roll * 0.92,
  );
}

function renderFlight() {
  const { plane, state, front } = game;
  const dusk = state.sortie.dusk ? 1 : 0;
  drawSky(ctx, W, H, front, plane, dusk);
  const camera = game.camera === 'cockpit' ? cockpitCamera(plane) : chaseCamera(plane);
  const proj = new Projector(W, H, camera);
  game.projector = proj;
  drawSunAndClouds(proj, ctx, W, H, front, plane, game.time, dusk);
  drawStormWall(proj, front, plane, game.time);
  drawTerrain(proj, camera, game.time, stormDepth(front, plane.x));
  drawRunway(proj, game.time);
  drawProps(proj, camera, props, game.time);
  drawWhitecaps(proj, front, plane, game.time);
  if (state.sortie.rings) {
    state.sortie.rings.forEach((ring, i) => {
      drawRing(proj, ring, game.time, i === state.ringIndex && state.sortie.legs[state.legIndex]?.kind === 'rings');
    });
  }
  if (state.sortie.fire) drawFire(proj, state.sortie.fire, game.time, state.fireStrength);
  if (state.sortie.raft) drawRaft(proj, state.sortie.raft, game.time);
  if (game.dropFx) drawDropSheet(proj);
  drawWake(proj, plane, game.time);
  if (game.camera === 'chase') drawAircraft(proj, plane, game.time);
  drawRain(proj, front, plane, game.time);
  proj.flush(ctx);

  if (game.camera === 'cockpit') {
    drawCockpit(ctx, W, H, plane, game.controls || { roll: 0, pitch: 0 },
      front.rain * stormDepth(front, plane.x), game.time);
    drawHud(ctx, W, H, game, true);
  } else {
    drawHud(ctx, W, H, game);
  }
  if (game.showHelp) drawHelpOverlay();
  if (game.paused) {
    ctx.fillStyle = 'rgba(8,20,28,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f4eedd';
    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.font = '600 20px "Trebuchet MS", sans-serif';
    ctx.fillText('P resume · R restart sortie · ESC ops board', W / 2, H / 2 + 34);
    ctx.textAlign = 'left';
  }
}

function drawHelpOverlay() {
  ctx.fillStyle = 'rgba(8,20,28,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '900 36px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLYING THE BOAT', W / 2, 150);
  ctx.fillStyle = '#f4eedd';
  ctx.font = '600 21px "Trebuchet MS", sans-serif';
  const lines = [
    'W / S — throttle up and down (wheel works too, 9 full, 0 idle)',
    '← → or A D — roll · ↑ pull to climb · ↓ push to descend · Q E rudder',
    'V — mouse steering · C — chase / cockpit camera',
    'B — hold on the water at speed to scoop · X — drop the tank',
    'F — flaps · SPACE — brake on water or strip',
    'P — pause · M — mute · R — restart sortie · ESC — ops board',
    '',
    'Slow and nose-high she stalls. Full throttle drinks the tank.',
    'Land on water or the strip, gently, wings level — the hull keeps score.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 205 + i * 36));
  ctx.textAlign = 'left';
}

function drawDropSheet(proj) {
  const fx = game.dropFx;
  for (let i = 0; i < 16; i++) {
    const ox = (i % 4 - 1.5) * 7;
    const oz = (Math.floor(i / 4) - 1.5) * 7;
    proj.segment([fx.x + ox, fx.y, fx.z + oz], [fx.x + ox * 1.7, fx.y - 26 - fx.load * 22, fx.z + oz * 1.7],
      'rgba(190,232,240,0.8)', 4, 0.8);
  }
}

// Deterministic poses for screenshots: real game state, frozen mid-action.
function applyShotPose(name) {
  game.shotMode = name;
  if (name === 'board') {
    game.screen = 'board';
    game.selected = 4;
    game.season = {
      salvage: 145, sortiesFlown: 9, rescues: 2,
      completed: [0, 1, 2], feats: ['First ring clean', 'Scoop at full step', 'Raft crew dry'],
      refits: { tank: true, scoop: true, wing: true }, bestTimes: {},
    };
    game.lastDamage = { hull: 0.28, 'left wing': 0.12, 'right wing': 0.05, engines: 0.1, tail: 0, floats: 0.34 };
    game.time = 12;
    return;
  }
  const poses = {
    cover: {
      // Low down the harbour island's east coast, southbound for the second
      // crosswind gate: island, town shore and the lit strip fill the lower
      // frame, water opens to the left, and the monsoon wall stands off on
      // the right-hand edge instead of swallowing the whole background.
      sortie: 3, camera: 'chase', time: 21.4, ringIndex: 1,
      plane: { x: 1045, y: 208, z: 985, yaw: 3.42, pitch: -0.02, roll: -0.14, speed: 48, throttle: 0.68, fuel: 0.66, waterLoad: 0 },
      message: 'Gate, then the strip — hold her against the west wind',
    },
    cockpit: {
      // Offset east of the gate line so the ring sits in the right pane,
      // clear of the centre windscreen pillar, with the strip ahead-left.
      sortie: 3, camera: 'cockpit', time: 8.2, ringIndex: 1,
      plane: { x: 918, y: 232, z: 1055, yaw: 3.1, pitch: -0.05, roll: 0.1, speed: 38, throttle: 0.44, fuel: 0.58, waterLoad: 0 },
      message: 'Crosswind from the west — crab her in',
    },
    scoop: {
      sortie: 1, camera: 'chase', time: 15.7,
      plane: { x: -1420, y: 1.05, z: -420, yaw: 0.1, pitch: 0.03, roll: 0.02, speed: 31, throttle: 0.88, fuel: 0.83, waterLoad: 0.57 },
      message: 'On the step — tank filling, drag biting',
      scooping: true,
    },
  };
  const pose = poses[name] || poses.cover;
  const sortie = SORTIES[pose.sortie];
  game.selected = pose.sortie;
  game.state = makeSortieState(sortie);
  game.state.ringIndex = pose.ringIndex || 0;
  game.state.elapsed = 96;
  game.state.message = pose.message;
  game.state.messageTimer = 9;
  game.plane = { ...freshPlane(sortie.spawn), ...pose.plane };
  game.plane.onWater = Boolean(pose.scooping);
  game.plane.scooping = Boolean(pose.scooping);
  game.plane.vy = pose.plane.pitch * pose.plane.speed;
  game.front = frontForSortie(pose.sortie);
  game.titleLine = sortie.name.toUpperCase();
  game.camera = pose.camera;
  game.screen = 'flying';
  game.time = pose.time;
  game.controls = { roll: pose.plane.roll, pitch: pose.plane.pitch * 2 };
  game.wind = windAt(game.front, game.plane.x, game.plane.z, game.time);
  game.objective = objectivePoint(game.state, game.plane);
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) applyShotPose(shotParam);

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!game.shotMode) {
    game.time += dt;
    if (game.screen === 'board') updateBoard();
    else if (game.screen === 'flying') updateFlying(dt);
    else if (game.screen === 'debrief') {
      if (input.takePressed('enter') || input.takeClick()) game.screen = 'board';
    }
  }
  if (game.screen === 'board') {
    drawBoard(ctx, W, H, game.season, game.selected, game.time, game.lastDamage);
  } else {
    renderFlight();
    if (game.screen === 'debrief') drawDebrief(ctx, W, H, game);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
