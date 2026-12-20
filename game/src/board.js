// board.js — the harbour ops board: sortie list, refit bench, damage diagram.
// This is where the season's depth lives between flights, and where salvage is spent.

import { SORTIES, REFITS, FEATS, } from './missions.js';
import { FRONTS } from './weather.js';
import { DAMAGE_PARTS } from './flight-model.js';
import { roundRect } from './cockpit.js';

export const GAME_TITLE = 'GALE HARBOR';
export const GAME_SUBTITLE = '8 sorties · 3 storm fronts · 12 refits · 6-part damage · 14 feats';

function panel(ctx, x, y, w, h, fill = 'rgba(13,32,42,0.92)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.5)';
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

export function drawBoard(ctx, w, h, season, selected, time, lastDamage) {
  // Painted backdrop: dusk strait, wall of weather in the west.
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#22384a');
  grad.addColorStop(0.45, '#175263');
  grad.addColorStop(1, '#0d2c3a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(30,42,56,0.9)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(30 + Math.sin(i * 2.2 + time * 0.05) * 26, 70 + i * 82, 190, 74, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,220,230,0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const rx = 12 + ((i * 173) % 300);
    const ry = (i * 97 + time * 190) % h;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 12, ry + 30); ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb02e';
  ctx.font = '900 54px "Trebuchet MS", sans-serif';
  ctx.fillText(GAME_TITLE, 44, 72);
  ctx.fillStyle = '#f4eedd';
  ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillText(GAME_SUBTITLE, 46, 106);
  ctx.font = '600 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bcd4dc';
  ctx.fillText('Rescue flying boat holding the strait against the monsoon wall.', 46, 134);

  panel(ctx, w - 330, 34, 286, 104);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '800 19px "Trebuchet MS", sans-serif';
  ctx.fillText('SEASON LEDGER', w - 306, 66);
  ctx.fillStyle = '#f4eedd';
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.fillText(`Salvage  ${season.salvage}`, w - 306, 96);
  ctx.font = '600 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#bcd4dc';
  ctx.fillText(`Sorties flown ${season.sortiesFlown} · rescues ${season.rescues}`, w - 306, 122);

  drawSortieList(ctx, season, selected);
  drawRefitBench(ctx, w, season);
  drawDamageDiagram(ctx, w, h, lastDamage);
  drawFrontForecast(ctx, h, selected);

  ctx.fillStyle = '#f4eedd';
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('↑↓ sortie · ENTER fly · click refit to buy', w - 40, h - 35);
  ctx.textAlign = 'left';
}

function drawSortieList(ctx, season, selected) {
  panel(ctx, 40, 152, 560, 496);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillText('SORTIE BOARD — pick your weather', 62, 186);
  SORTIES.forEach((sortie, i) => {
    const y = 200 + i * 50;
    const done = season.completed.includes(i);
    if (i === selected) {
      ctx.fillStyle = 'rgba(255,176,46,0.2)';
      roundRect(ctx, 54, y - 4, 532, 48, 10);
      ctx.fill();
      ctx.strokeStyle = '#ffb02e';
      ctx.lineWidth = 2;
      roundRect(ctx, 54, y - 4, 532, 48, 10);
      ctx.stroke();
    }
    ctx.fillStyle = done ? '#57c48a' : '#f4eedd';
    ctx.font = '800 19px "Trebuchet MS", sans-serif';
    ctx.fillText(`${done ? '✓' : '›'} ${sortie.name}`, 66, y + 20);
    ctx.fillStyle = '#bcd4dc';
    ctx.font = '600 15px "Trebuchet MS", sans-serif';
    const frontName = FRONTS[sortie.front].name.split('—')[1].trim();
    ctx.fillText(`${frontName} · reward ${sortie.reward} salvage · par ${Math.floor(sortie.par / 60)}:${String(sortie.par % 60).padStart(2, '0')}`, 92, y + 40);
  });
  const sortie = SORTIES[selected];
  ctx.strokeStyle = 'rgba(255,196,110,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(62, 602); ctx.lineTo(578, 602); ctx.stroke();
  ctx.fillStyle = '#f4eedd';
  ctx.font = 'italic 600 15.5px "Trebuchet MS", sans-serif';
  wrapText(ctx, sortie.brief, 62, 621, 516, 19);
}

function drawRefitBench(ctx, w, season) {
  const x = 628, y = 152, width = w - x - 40;
  panel(ctx, x, y, width, 318);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillText('REFIT BENCH — 12 ways to stay alive', x + 22, y + 34);
  REFITS.forEach((refit, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = x + 16 + col * (width / 2);
    const cy = y + 50 + row * 44;
    const owned = season.refits[refit.key];
    const afford = season.salvage >= refit.cost;
    ctx.fillStyle = owned ? 'rgba(87,196,138,0.18)' : (afford ? 'rgba(244,238,221,0.07)' : 'rgba(244,238,221,0.03)');
    roundRect(ctx, cx, cy, width / 2 - 24, 40, 8);
    ctx.fill();
    ctx.fillStyle = owned ? '#57c48a' : (afford ? '#f4eedd' : '#7d929c');
    ctx.font = '700 15.5px "Trebuchet MS", sans-serif';
    ctx.fillText(`${owned ? '✓' : '·'} ${refit.name}`, cx + 10, cy + 18);
    ctx.fillStyle = '#9fb8c2';
    ctx.font = '600 12.5px "Trebuchet MS", sans-serif';
    ctx.fillText(owned ? refit.blurb : `${refit.cost} salvage — ${refit.blurb}`, cx + 10, cy + 34);
  });
}

function drawDamageDiagram(ctx, w, h, damage) {
  const x = 628, y = 486, width = w - x - 40;
  panel(ctx, x, y, width, 136);
  ctx.fillStyle = '#ffb02e';
  ctx.font = '800 19px "Trebuchet MS", sans-serif';
  ctx.fillText('AIRFRAME — six ways to break', x + 22, y + 32);
  // Little top-down flying boat.
  const cx = x + 92, cy = y + 84;
  ctx.strokeStyle = '#bcd4dc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 74, cy - 12); ctx.lineTo(cx + 74, cy - 12);
  ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy + 34);
  ctx.moveTo(cx - 26, cy + 30); ctx.lineTo(cx + 26, cy + 30);
  ctx.stroke();
  ctx.fillStyle = '#e8641c';
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, 9, 30, 0, 0, Math.PI * 2); ctx.fill();
  DAMAGE_PARTS.forEach((part, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = x + 190 + col * ((width - 210) / 3);
    const by = y + 56 + row * 42;
    const hurt = damage ? damage[part] || 0 : 0;
    ctx.fillStyle = '#f4eedd';
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(part, bx, by);
    ctx.fillStyle = 'rgba(244,238,221,0.16)';
    roundRect(ctx, bx, by + 7, (width - 240) / 3, 11, 5);
    ctx.fill();
    ctx.fillStyle = hurt > 0.5 ? '#ff5a3c' : hurt > 0.15 ? '#f5c33b' : '#57c48a';
    if (hurt < 0.99) {
      roundRect(ctx, bx + 1, by + 8, Math.max(8, ((width - 240) / 3 - 2) * (1 - hurt)), 9, 4);
      ctx.fill();
    }
  });
}

function drawFrontForecast(ctx, h, selected) {
  const front = FRONTS[SORTIES[selected].front];
  panel(ctx, 40, h - 62, 700, 42, 'rgba(40,30,20,0.88)');
  ctx.fillStyle = '#ffb02e';
  ctx.font = '800 16.5px "Trebuchet MS", sans-serif';
  ctx.fillText(`FORECAST: ${front.name}`, 58, h - 35);
  ctx.fillStyle = '#f4eedd';
  ctx.font = '600 15px "Trebuchet MS", sans-serif';
  ctx.fillText(`· W ${Math.round(front.wind * 1.944)} kt gust +${Math.round(front.gust * 1.944)} · rain ${Math.round(front.rain * 100)}%`, 452, h - 35);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

// Click targets on the board, in canvas coordinates.
export function boardClickTargets(w) {
  const targets = [];
  SORTIES.forEach((sortie, i) => {
    targets.push({ kind: 'sortie', index: i, x: 54, y: 196 + i * 50, w: 532, h: 47 });
  });
  const x = 628, width = w - x - 40;
  REFITS.forEach((refit, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    targets.push({
      kind: 'refit', refit,
      x: x + 16 + col * (width / 2), y: 202 + row * 44, w: width / 2 - 24, h: 40,
    });
  });
  return targets;
}

export function drawDebrief(ctx, w, h, game) {
  ctx.fillStyle = 'rgba(8,20,28,0.72)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h / 2 - 190, 660, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = '900 40px "Trebuchet MS", sans-serif';
  ctx.fillText(game.plane.crashed ? 'SHE IS DOWN' : 'SORTIE COMPLETE', w / 2, h / 2 - 118);
  ctx.fillStyle = '#f4eedd';
  ctx.font = 'italic 600 20px "Trebuchet MS", sans-serif';
  wrapTextCentred(ctx, game.debriefText, w / 2, h / 2 - 72, 560, 27);
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  const lines = game.debriefLines || [];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + 6 + i * 32));
  ctx.fillStyle = '#bcd4dc';
  ctx.font = '700 18px "Trebuchet MS", sans-serif';
  ctx.fillText('ENTER — back to the ops board', w / 2, h / 2 + 148);
  ctx.textAlign = 'left';
}

function wrapTextCentred(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, cy);
}

export function featsLine(season) {
  return `Feats ${season.feats.length}/${FEATS.length}`;
}
