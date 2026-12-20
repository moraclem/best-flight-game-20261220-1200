// cockpit.js — the flying boat's instrument panel: six lit round gauges,
// a yoke that moves with the stick, and a windscreen frame with rain on it.

import { headingDegrees, knots, feet } from './flight-model.js';

function gaugeFace(ctx, cx, cy, radius, label) {
  const rim = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, radius * 0.2, cx, cy, radius);
  rim.addColorStop(0, '#4a4238');
  rim.addColorStop(0.82, '#2b2620');
  rim.addColorStop(1, '#171310');
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
  const face = ctx.createRadialGradient(cx, cy - radius * 0.25, radius * 0.1, cx, cy, radius * 0.88);
  face.addColorStop(0, '#2e3d42');
  face.addColorStop(1, '#141e22');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.87, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.87, 0, Math.PI * 2); ctx.stroke();
  // Label sits low on the dial, clear of the bottom tick numerals
  // (centred near 0.5r) — ALT FT and HEADING used to print over them.
  ctx.fillStyle = '#e8d9b0';
  ctx.font = `600 ${Math.max(9, radius * 0.16)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + radius * 0.72);
}

function ticks(ctx, cx, cy, radius, count, startAngle, sweep, labelEvery, labelFn) {
  ctx.strokeStyle = '#e8e2cc';
  ctx.fillStyle = '#e8e2cc';
  ctx.font = `600 ${Math.max(9, radius * 0.185)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= count; i++) {
    const a = startAngle + (i / count) * sweep;
    const major = i % labelEvery === 0;
    const r0 = radius * (major ? 0.66 : 0.74);
    ctx.lineWidth = major ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * radius * 0.82, cy + Math.sin(a) * radius * 0.82);
    ctx.stroke();
    if (major && labelFn) {
      ctx.fillText(labelFn(i), cx + Math.cos(a) * radius * 0.47, cy + Math.sin(a) * radius * 0.47);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function needle(ctx, cx, cy, radius, angle, colour = '#ffb02e') {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2.4, radius * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * radius * 0.18, cy - Math.sin(angle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * radius * 0.76, cy + Math.sin(angle) * radius * 0.76);
  ctx.stroke();
  ctx.fillStyle = '#d8cdb2';
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.09, 0, Math.PI * 2); ctx.fill();
}

const START = Math.PI * 0.75;       // seven-thirty position
const SWEEP = Math.PI * 1.5;        // 270 degrees of dial

export function drawCockpit(ctx, w, h, plane, controls, rainAmount, time) {
  // Windscreen frame: pillars and a coaming, terrain visible above the panel.
  const panelTop = h * 0.58;
  ctx.fillStyle = '#1d2a30';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, panelTop + 46);
  ctx.quadraticCurveTo(w * 0.5, panelTop - 58, w, panelTop + 46);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, panelTop + 46);
  ctx.quadraticCurveTo(w * 0.5, panelTop - 58, w, panelTop + 46);
  ctx.stroke();
  // Pillars — the centre post is slim, so a gate on the nose is not
  // swallowed whole by the windscreen frame.
  ctx.fillStyle = '#16222a';
  for (const [px, lean, half] of [[w * 0.045, -26, 17], [w * 0.955, 26, 17], [w * 0.5, 0, 8]]) {
    ctx.beginPath();
    ctx.moveTo(px - half, panelTop + 30);
    ctx.lineTo(px + lean - half * 0.65, -10);
    ctx.lineTo(px + lean + half * 0.65, -10);
    ctx.lineTo(px + half, panelTop + 30);
    ctx.closePath();
    ctx.fill();
  }
  // Rain beads crawling up the glass in the slipstream.
  if (rainAmount > 0.05) {
    ctx.strokeStyle = 'rgba(220,238,244,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 70 * rainAmount; i++) {
      const seedX = ((i * 197.3) % 1) * w;
      const seedY = ((i * 311.7 + time * 130) % (panelTop + 60));
      ctx.beginPath();
      ctx.moveTo(seedX, panelTop - seedY);
      ctx.lineTo(seedX + 7, panelTop - seedY - 17);
      ctx.stroke();
    }
  }
  // Compass card on the coaming, centre top.
  drawCompassCard(ctx, w / 2, panelTop - 6, plane);

  const cy = h * 0.8;
  const r = h * 0.105;
  const centres = [0.16, 0.315, 0.47, 0.625, 0.78].map((f) => f * w);

  // Airspeed
  gaugeFace(ctx, centres[0], cy, r, 'KNOTS');
  ticks(ctx, centres[0], cy, r, 16, START, SWEEP, 2, (i) => String(i * 10));
  needle(ctx, centres[0], cy, r, START + Math.min(1, knots(plane.speed) / 160) * SWEEP);

  // Artificial horizon
  gaugeFace(ctx, centres[1], cy, r, 'HORIZON');
  ctx.save();
  ctx.beginPath(); ctx.arc(centres[1], cy, r * 0.85, 0, Math.PI * 2); ctx.clip();
  ctx.translate(centres[1], cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3f7ea6';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r);
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.strokeStyle = '#f2e8ce';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const off of [-0.36, 0.36]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, pitchPx + off * r);
    ctx.lineTo(r * 0.32, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ffb02e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(centres[1] - r * 0.55, cy);
  ctx.lineTo(centres[1] - r * 0.14, cy);
  ctx.lineTo(centres[1], cy + r * 0.13);
  ctx.lineTo(centres[1] + r * 0.14, cy);
  ctx.lineTo(centres[1] + r * 0.55, cy);
  ctx.stroke();

  // Altimeter, two needles
  gaugeFace(ctx, centres[2], cy, r, 'ALT FT');
  ticks(ctx, centres[2], cy, r, 10, -Math.PI / 2, Math.PI * 2, 1, (i) => String(i));
  const altFt = Math.max(0, feet(plane.y));
  needle(ctx, centres[2], cy, r, -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2, '#f2e8ce');
  needle(ctx, centres[2], cy, r * 0.62, -Math.PI / 2 + ((altFt % 10000) / 10000) * Math.PI * 2, '#ffb02e');

  // Heading gyro
  gaugeFace(ctx, centres[3], cy, r, 'HEADING');
  const hdg = headingDegrees(plane.yaw);
  ticks(ctx, centres[3], cy, r, 12, -Math.PI / 2 - (hdg * Math.PI / 180), Math.PI * 2, 3,
    (i) => ['N', 'E', 'S', 'W'][i / 3] || '');
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(centres[3], cy - r * 0.92);
  ctx.lineTo(centres[3] - 7, cy - r * 0.72);
  ctx.lineTo(centres[3] + 7, cy - r * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e8ce';
  ctx.font = `700 ${r * 0.34}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(hdg).padStart(3, '0') + '°', centres[3], cy + r * 0.14);

  // Vertical speed
  gaugeFace(ctx, centres[4], cy, r, 'CLIMB');
  ticks(ctx, centres[4], cy, r, 8, START, SWEEP, 2, (i) => String((i - 4) * 5));
  const climb = Math.max(-1, Math.min(1, plane.vy / 11));
  needle(ctx, centres[4], cy, r, Math.PI + climb * (SWEEP / 2), '#8fd6a0');

  drawThrottleQuadrant(ctx, w * 0.905, cy, r, plane);
  drawFuelAndWater(ctx, w * 0.075, cy, r, plane);
  // Brass maker's placard riveted to the panel.
  ctx.fillStyle = '#8a6f3c';
  roundRect(ctx, w / 2 - 106, panelTop + 36, 212, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#241c10';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GALE HARBOR · BOAT No. 3', w / 2, panelTop + 56);
  drawYoke(ctx, w / 2, h * 1.02, controls, plane);
}

function drawCompassCard(ctx, cx, cy, plane) {
  ctx.fillStyle = '#10181d';
  roundRect(ctx, cx - 86, cy - 30, 172, 40, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, cx - 86, cy - 30, 172, 40, 9);
  ctx.stroke();
  const hdg = headingDegrees(plane.yaw);
  ctx.fillStyle = '#f2e8ce';
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let off = -2; off <= 2; off++) {
    const deg = ((hdg + off * 45) % 360 + 360) % 360;
    ctx.globalAlpha = off === 0 ? 1 : 0.45;
    ctx.fillText(points[Math.round(deg / 45) % 8], cx + off * 42, cy - 3);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 8); ctx.lineTo(cx - 6, cy - 2); ctx.lineTo(cx + 6, cy - 2);
  ctx.closePath(); ctx.fill();
}

function drawThrottleQuadrant(ctx, cx, cy, r, plane) {
  ctx.fillStyle = '#141e22';
  roundRect(ctx, cx - r * 0.62, cy - r * 1.05, r * 1.24, r * 2.1, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.4)';
  ctx.stroke();
  ctx.fillStyle = '#e8d9b0';
  ctx.font = `600 ${r * 0.2}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', cx, cy - r * 0.82);
  for (const side of [-1, 1]) {
    const lx = cx + side * r * 0.28;
    ctx.strokeStyle = '#5a6a70';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx, cy + r * 0.72);
    ctx.lineTo(lx, cy - r * 0.55);
    ctx.stroke();
    const ly = cy + r * 0.72 - plane.throttle * r * 1.27;
    ctx.fillStyle = side < 0 ? '#e8641c' : '#f5c33b';
    ctx.beginPath(); ctx.arc(lx, ly, r * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2620';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#f2e8ce';
  ctx.font = `700 ${r * 0.3}px "Trebuchet MS", sans-serif`;
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, cx, cy + r * 0.98);
}

function drawFuelAndWater(ctx, cx, cy, r, plane) {
  gaugeFace(ctx, cx, cy - r * 0.52, r * 0.62, 'FUEL');
  ticks(ctx, cx, cy - r * 0.52, r * 0.62, 4, START, SWEEP, 4, (i) => ['E', '', '', '', 'F'][i]);
  needle(ctx, cx, cy - r * 0.52, r * 0.62, START + plane.fuel * SWEEP, plane.fuel < 0.18 ? '#ff5a3c' : '#ffb02e');
  gaugeFace(ctx, cx, cy + r * 0.78, r * 0.62, 'WATER');
  ticks(ctx, cx, cy + r * 0.78, r * 0.62, 4, START, SWEEP, 4, (i) => ['0', '', '', '', 'FULL'][i]);
  needle(ctx, cx, cy + r * 0.78, r * 0.62, START + plane.waterLoad * SWEEP, '#57c4d6');
}

function drawYoke(ctx, cx, cy, controls, plane) {
  const tilt = controls.roll * 0.5 + plane.roll * 0.35;
  const push = controls.pitch * 16;
  ctx.save();
  ctx.translate(cx, cy - 66 + push);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#10181d';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-128, -38);
  ctx.quadraticCurveTo(-128, 16, -52, 22);
  ctx.lineTo(52, 22);
  ctx.quadraticCurveTo(128, 16, 128, -38);
  ctx.stroke();
  ctx.strokeStyle = '#33454e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-128, -40);
  ctx.quadraticCurveTo(-128, 12, -52, 18);
  ctx.lineTo(52, 18);
  ctx.quadraticCurveTo(128, 12, 128, -40);
  ctx.stroke();
  ctx.fillStyle = '#e8641c';
  ctx.beginPath(); ctx.arc(0, 20, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4eedd';
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GH', 0, 25);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
