// hud.js — chase-view instruments: ALT / SPD / HDG big enough to read at a glance,
// mission banner, fuel and hull bars, objective marker, compass strip, minimap.

import { headingDegrees, knots, feet, hullIntegrity } from './flight-model.js';
import { roundRect } from './cockpit.js';
import { RUNWAY, HARBOUR, LIGHTHOUSE } from './terrain.js';

const INK = '#f4eedd';
const AMBER = '#ffb02e';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,24,32,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.45)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, warn) {
  panel(ctx, x, y, 158, 86);
  ctx.fillStyle = warn ? '#ff7a5c' : AMBER;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y + 27);
  ctx.fillStyle = INK;
  ctx.font = '800 42px "Trebuchet MS", sans-serif';
  ctx.fillText(value, x + 13, y + 70);
  const width = ctx.measureText(value).width;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bcd4dc';
  ctx.fillText(unit, x + 20 + width, y + 70);
}

function bar(ctx, x, y, w, label, fraction, colour, warnAt) {
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(10,24,32,0.7)';
  roundRect(ctx, x, y, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = fraction < warnAt ? '#ff5a3c' : colour;
  if (fraction > 0.01) {
    roundRect(ctx, x + 2, y + 2, Math.max(12, (w - 4) * fraction), 13, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(244,238,221,0.5)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, 17, 8);
  ctx.stroke();
}

export function drawHud(ctx, w, h, game, cockpitMode = false) {
  const { plane, state, front } = game;
  // Mission banner across the top.
  panel(ctx, w / 2 - 355, 16, 710, 74, 0.68);
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = '800 23px "Trebuchet MS", sans-serif';
  ctx.fillText(game.titleLine, w / 2, 47);
  ctx.fillStyle = INK;
  ctx.font = '600 19px "Trebuchet MS", sans-serif';
  const leg = state.sortie.legs[state.legIndex];
  ctx.fillText(state.done ? 'Sortie complete — back to the board' : (leg ? leg.label : ''), w / 2, 76);

  if (!cockpitMode) {
    // The three numbers a pilot actually flies by, bottom left and right.
    // In the cockpit the gauges carry these, so the HUD stays out of their way.
    bigReadout(ctx, 18, h - 108, 'ALTITUDE', String(Math.max(0, feet(plane.y))), 'FT', plane.y < 45 && plane.speed > 20);
    bigReadout(ctx, 190, h - 108, 'AIRSPEED', String(knots(plane.speed)), 'KT', plane.stalled);
    bigReadout(ctx, w - 176, h - 108, 'HEADING', String(headingDegrees(plane.yaw)).padStart(3, '0') + '°', '', false);
    bar(ctx, 18, h - 196, 330, `FUEL ${Math.round(plane.fuel * 100)}%`, plane.fuel, '#f5c33b', 0.18);
    bar(ctx, 18, h - 156, 330, `HULL ${Math.round(hullIntegrity(plane) * 100)}%`, hullIntegrity(plane), '#57c48a', 0.35);
    if (plane.waterLoad > 0.01 || state.sortie.fire) {
      bar(ctx, w - 348, h - 156, 330, `WATER TANK ${Math.round(plane.waterLoad * 100)}%`, plane.waterLoad, '#57c4d6', 0);
    }
    bar(ctx, w - 348, h - 196, 330, `THROTTLE ${Math.round(plane.throttle * 100)}%`, plane.throttle, '#e8641c', 0);
  }

  drawCompassStrip(ctx, w, plane);
  drawMinimap(ctx, w, game);
  drawObjectiveMarker(ctx, w, h, game);
  drawSortieProgress(ctx, w, game);

  // Wind and front readout, top left.
  panel(ctx, 18, 16, 252, 74, 0.6);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 16px "Trebuchet MS", sans-serif';
  ctx.fillText(front.name.split('—')[0].trim().toUpperCase(), 32, 42);
  ctx.fillStyle = INK;
  ctx.font = '600 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`Wind W ${Math.round(game.wind.speed * 1.944)} kt gusting`, 32, 68);

  if (state.messageTimer > 0 && state.message) {
    ctx.font = '700 23px "Trebuchet MS", sans-serif';
    const width = ctx.measureText(state.message).width + 44;
    const messageY = cockpitMode ? h * 0.395 : h - 292;
    panel(ctx, w / 2 - width / 2, messageY, width, 46, 0.72);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, w / 2, messageY + 31);
  }
  if (plane.stalled) {
    ctx.fillStyle = 'rgba(190,40,20,0.85)';
    roundRect(ctx, w / 2 - 150, 108, 300, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 27px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL', w / 2, 141);
  }
}

function drawCompassStrip(ctx, w, plane) {
  const cx = w / 2, y = 104, half = 210;
  panel(ctx, cx - half, y - 16, half * 2, 34, 0.5);
  const hdg = headingDegrees(plane.yaw);
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const points = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  const firstTick = Math.floor((hdg - 60) / 15) * 15;
  for (let tick = firstTick; tick <= hdg + 60; tick += 15) {
    const deg = ((tick % 360) + 360) % 360;
    const x = cx + (tick - hdg) * 3.4;
    ctx.fillStyle = points[deg] ? AMBER : 'rgba(244,238,221,0.65)';
    ctx.fillText(points[deg] || String(Math.round(deg / 10)).padStart(2, '0'), x, y + 6);
  }
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(cx, y + 16); ctx.lineTo(cx - 7, y + 26); ctx.lineTo(cx + 7, y + 26);
  ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, w, game) {
  const size = 168;
  const x = w - size - 18, y = 16;
  panel(ctx, x, y, size, size, 0.66);
  const scale = size / 7600;
  const px = (wx) => x + size / 2 + (wx - game.plane.x) * scale;
  const pz = (wz) => y + size / 2 - (wz - game.plane.z) * scale;
  ctx.save();
  roundRect(ctx, x + 3, y + 3, size - 6, size - 6, 10);
  ctx.clip();
  ctx.fillStyle = '#14424f';
  ctx.fillRect(x, y, size, size);
  // Storm wall shading on the west edge.
  const wallPx = px(game.front.wallX);
  ctx.fillStyle = 'rgba(40,52,66,0.85)';
  ctx.fillRect(x, y, Math.max(0, wallPx - x), size);
  ctx.fillStyle = '#3e7d40';
  for (const [ix, iz, ir] of [[0, 0, 1250], [-320, 2700, 1050], [2700, 1500, 1150],
    [-1750, -1950, 760], [1900, -2300, 820], [3500, -650, 700], [-2400, 300, 620], [900, 3400, 900]]) {
    ctx.beginPath();
    ctx.arc(px(ix), pz(iz), ir * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#e8e2cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(RUNWAY.x), pz(RUNWAY.z - RUNWAY.length / 2));
  ctx.lineTo(px(RUNWAY.x), pz(RUNWAY.z + RUNWAY.length / 2));
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(px(HARBOUR.x), pz(HARBOUR.z), 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(px(LIGHTHOUSE.x), pz(LIGHTHOUSE.z), 3.4, 0, Math.PI * 2); ctx.fill();
  if (game.objective) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2.4;
    const ox = Math.max(x + 8, Math.min(x + size - 8, px(game.objective.x)));
    const oz = Math.max(y + 8, Math.min(y + size - 8, pz(game.objective.z)));
    ctx.beginPath();
    ctx.moveTo(ox, oz - 8); ctx.lineTo(ox + 8, oz); ctx.lineTo(ox, oz + 8); ctx.lineTo(ox - 8, oz);
    ctx.closePath(); ctx.stroke();
  }
  // Own ship, rotated to heading.
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(game.plane.yaw);
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 9); ctx.lineTo(0, 4); ctx.lineTo(-7, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STRAIT CHART', x + 10, y + size - 9);
}

function drawObjectiveMarker(ctx, w, h, game) {
  if (!game.objective || !game.projector) return;
  const target = game.objective;
  const screen = game.projector.project(target.x, target.y, target.z);
  const dist = Math.hypot(game.plane.x - target.x, game.plane.z - target.z);
  let mx, my, onScreen = false;
  if (screen && screen[0] > 40 && screen[0] < w - 40 && screen[1] > 130 && screen[1] < h - 130) {
    mx = screen[0]; my = screen[1]; onScreen = true;
  } else {
    const bearing = Math.atan2(target.x - game.plane.x, target.z - game.plane.z);
    let rel = bearing - game.plane.yaw;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    mx = w / 2 + Math.max(-1, Math.min(1, rel / 1.1)) * (w / 2 - 90);
    my = 168;
  }
  const pulse = 1 + Math.sin(game.time * 4.5) * 0.12;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  const s = 15 * pulse;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText(`${target.label} ${(dist / 1000).toFixed(1)} km`, mx, my - 24);
  ctx.shadowBlur = 0;
  if (!onScreen) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 20px "Trebuchet MS", sans-serif';
    ctx.fillText('▲', mx, my + 34);
  }
}

function drawSortieProgress(ctx, w, game) {
  const { state } = game;
  const legs = state.sortie.legs.length;
  const x = w - 348, y = 196;
  panel(ctx, x, y, 330, 44, 0.55);
  ctx.fillStyle = INK;
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LEG ${Math.min(state.legIndex + 1, legs)}/${legs}`, x + 14, y + 28);
  for (let i = 0; i < legs; i++) {
    ctx.fillStyle = i < state.legIndex ? '#57c48a' : (i === state.legIndex ? AMBER : 'rgba(244,238,221,0.3)');
    ctx.beginPath();
    ctx.arc(x + 110 + i * 34, y + 22, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, x + 314, y + 28);
}
