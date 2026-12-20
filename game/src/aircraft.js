// aircraft.js — the rescue flying boat, built from lofted hull sections and boxes.
// Model space: x right, y up, z forward, metres. Span about 17 m, hull about 13 m.

import { shade } from './renderer3d.js';

const LIVERY = {
  hull: '#f0e9d8',
  belly: '#2e6f7e',
  stripe: '#e8641c',
  wing: '#e8dfca',
  wingTip: '#e8641c',
  engine: '#33565f',
  glass: '#17303e',
  dark: '#26333a',
  float: '#e8641c',
};

function rotateLocal(p, yaw, pitch, roll) {
  // Roll about z (forward), pitch about x, then yaw about y — pilot's order.
  let [x, y, z] = p;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  [x, y] = [x * cr - y * sr, x * sr + y * cr];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  return [x, y, z];
}

export function aircraftPoint(plane, local) {
  const r = rotateLocal(local, plane.yaw, plane.pitch, plane.roll);
  return [plane.x + r[0], plane.y + r[1], plane.z + r[2]];
}

function face(proj, plane, locals, colour, alpha = 1) {
  proj.quad(locals.map((p) => aircraftPoint(plane, p)), colour, alpha);
}

function taperedBox(proj, plane, cx, cy, cz, sx, sy, sz, colour, opts = {}) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const taper = opts.taper ?? 1;         // front face scale
  const lift = opts.lift ?? 0;           // dihedral: outer end rises
  const side = Math.sign(cx) || 1;
  const corner = (lx, ly, lz) => {
    const t = lz > 0 ? taper : 1;
    return [cx + lx * t, cy + ly * t + (Math.abs(lx) / Math.max(hx, 0.01)) * lift * side * Math.sign(lx || side), cz + lz];
  };
  const faces = [
    { pts: [[-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]], f: 1.1 },
    { pts: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], f: 0.94 },
    { pts: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], f: 0.68 },
    { pts: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], f: 0.84 },
    { pts: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], f: 0.74 },
    { pts: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], f: 0.55 },
  ];
  for (const f of faces) {
    face(proj, plane, f.pts.map(([lx, ly, lz]) => corner(lx, ly, lz)), shade(colour, f.f));
  }
}

// Lofted boat hull: sections from tail (z=-6.4) to bow (z=+6.6).
function drawHull(proj, plane) {
  const sections = [
    { z: -6.4, w: 0.32, top: 1.55, bottom: 0.9 },
    { z: -4.6, w: 0.85, top: 1.5, bottom: 0.15 },
    { z: -2.2, w: 1.28, top: 1.45, bottom: -0.72 },
    { z: 0.4, w: 1.42, top: 1.42, bottom: -0.95 },
    { z: 2.6, w: 1.34, top: 1.4, bottom: -0.88 },
    { z: 4.6, w: 1.08, top: 1.34, bottom: -0.42 },
    { z: 6.0, w: 0.62, top: 1.18, bottom: 0.28 },
    { z: 6.7, w: 0.1, top: 0.95, bottom: 0.72 },
  ];
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    // Deck
    face(proj, plane, [[-a.w, a.top, a.z], [a.w, a.top, a.z], [b.w, b.top, b.z], [-b.w, b.top, b.z]],
      shade(LIVERY.hull, 1.08));
    // Sides, with the rescue stripe as its own band.
    for (const side of [-1, 1]) {
      const midA = a.bottom + (a.top - a.bottom) * 0.52;
      const midB = b.bottom + (b.top - b.bottom) * 0.52;
      face(proj, plane, [[side * a.w, midA, a.z], [side * b.w, midB, b.z], [side * b.w, b.top, b.z], [side * a.w, a.top, a.z]],
        shade(LIVERY.hull, side > 0 ? 0.88 : 0.76));
      face(proj, plane, [[side * a.w * 1.01, midA - 0.34, a.z], [side * b.w * 1.01, midB - 0.34, b.z],
        [side * b.w * 1.01, midB, b.z], [side * a.w * 1.01, midA, a.z]],
        shade(LIVERY.stripe, side > 0 ? 0.95 : 0.82));
      face(proj, plane, [[side * a.w, a.bottom, a.z], [side * b.w, b.bottom, b.z],
        [side * b.w * 1.01, midB - 0.34, b.z], [side * a.w * 1.01, midA - 0.34, a.z]],
        shade(LIVERY.belly, side > 0 ? 0.8 : 0.68));
    }
    // Planing bottom
    face(proj, plane, [[-a.w, a.bottom, a.z], [a.w, a.bottom, a.z], [b.w, b.bottom, b.z], [-b.w, b.bottom, b.z]],
      shade(LIVERY.belly, 0.6));
  }
  // Cockpit glazing: a wrapped band ahead of the wing.
  face(proj, plane, [[-0.95, 1.44, 3.1], [0.95, 1.44, 3.1], [0.8, 2.05, 4.15], [-0.8, 2.05, 4.15]], LIVERY.glass);
  face(proj, plane, [[-1.3, 1.42, 2.2], [-0.95, 1.44, 3.1], [-0.8, 2.05, 4.15], [-1.05, 2.02, 2.9]], shade(LIVERY.glass, 0.85));
  face(proj, plane, [[0.95, 1.44, 3.1], [1.3, 1.42, 2.2], [1.05, 2.02, 2.9], [0.8, 2.05, 4.15]], shade(LIVERY.glass, 1.12));
  // Cabin windows down each side.
  for (const side of [-1, 1]) {
    for (const wz of [1.4, 0.2, -1.0]) {
      face(proj, plane, [[side * 1.44, 0.72, wz - 0.34], [side * 1.44, 0.72, wz + 0.34],
        [side * 1.44, 1.18, wz + 0.34], [side * 1.44, 1.18, wz - 0.34]], shade(LIVERY.glass, side > 0 ? 1.05 : 0.9));
    }
  }
}

function drawPropeller(proj, plane, ex, ey, ez, spin, throttle) {
  // Blurred disc plus three blades, so power reads even in a still frame.
  const disc = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    disc.push([ex + Math.cos(a) * 1.55, ey + Math.sin(a) * 1.55, ez]);
  }
  face(proj, plane, disc, 'rgba(30,38,44,0.34)', 0.34);
  for (let blade = 0; blade < 3; blade++) {
    const a = spin + blade * (Math.PI * 2 / 3);
    const tipX = ex + Math.cos(a) * 1.5, tipY = ey + Math.sin(a) * 1.5;
    const sideX = Math.cos(a + Math.PI / 2) * 0.13, sideY = Math.sin(a + Math.PI / 2) * 0.13;
    face(proj, plane, [[ex - sideX, ey - sideY, ez + 0.03], [ex + sideX, ey + sideY, ez + 0.03],
      [tipX + sideX * 0.5, tipY + sideY * 0.5, ez + 0.03], [tipX - sideX * 0.5, tipY - sideY * 0.5, ez + 0.03]],
      shade(LIVERY.dark, 0.9));
    face(proj, plane, [[ex + Math.cos(a) * 1.28 - sideX * 0.6, ey + Math.sin(a) * 1.28 - sideY * 0.6, ez + 0.05],
      [ex + Math.cos(a) * 1.28 + sideX * 0.6, ey + Math.sin(a) * 1.28 + sideY * 0.6, ez + 0.05],
      [tipX + sideX * 0.5, tipY + sideY * 0.5, ez + 0.05], [tipX - sideX * 0.5, tipY - sideY * 0.5, ez + 0.05]],
      '#f5c33b');
  }
  taperedBox(proj, plane, ex, ey, ez + 0.12, 0.34, 0.34, 0.5, LIVERY.stripe, { taper: 0.35 });
  if (throttle > 0.55) {
    // Exhaust shimmer streaks behind each nacelle at high power.
    proj.segment(aircraftPoint(plane, [ex, ey - 0.5, ez - 2.4]),
      aircraftPoint(plane, [ex, ey - 0.7, ez - 5.2]), 'rgba(210,220,224,0.5)', 3, 0.5);
  }
}

export function drawAircraft(proj, plane, time) {
  const spin = time * (14 + plane.throttle * 46);
  drawHull(proj, plane);
  // Parasol wing in two halves with dihedral, orange tips. Broad chord
  // and a span the hull can carry, so she reads as a sturdy boat, not a
  // glider plank.
  taperedBox(proj, plane, -3.5, 2.62, 1.05, 7.0, 0.5, 3.0, LIVERY.wing, { taper: 0.8, lift: 0.5 });
  taperedBox(proj, plane, 3.5, 2.62, 1.05, 7.0, 0.5, 3.0, LIVERY.wing, { taper: 0.8, lift: 0.5 });
  taperedBox(proj, plane, -6.65, 3.02, 1.0, 1.35, 0.52, 2.55, LIVERY.wingTip, { taper: 0.78 });
  taperedBox(proj, plane, 6.65, 3.02, 1.0, 1.35, 0.52, 2.55, LIVERY.wingTip, { taper: 0.78 });
  // Centre-section pylon and cabane struts.
  taperedBox(proj, plane, 0, 2.0, 1.15, 1.5, 1.1, 2.0, LIVERY.hull, { taper: 0.85 });
  for (const side of [-1, 1]) {
    proj.segment(aircraftPoint(plane, [side * 1.2, 1.3, 1.9]), aircraftPoint(plane, [side * 2.6, 2.55, 1.7]), LIVERY.dark, 2.4);
    proj.segment(aircraftPoint(plane, [side * 1.2, 1.3, 0.4]), aircraftPoint(plane, [side * 2.6, 2.55, 0.6]), LIVERY.dark, 2.4);
  }
  // Twin nacelles with radial cowlings.
  for (const side of [-1, 1]) {
    const ex = side * 3.1;
    taperedBox(proj, plane, ex, 2.62, 1.7, 1.15, 1.15, 3.1, LIVERY.engine, { taper: 0.88 });
    taperedBox(proj, plane, ex, 2.62, 3.32, 1.24, 1.24, 0.34, LIVERY.dark, { taper: 0.92 });
    drawPropeller(proj, plane, ex, 2.62, 3.62, spin + (side > 0 ? 0.7 : 0), plane.throttle);
  }
  // Tail: fin with rescue cross band, stabiliser, rudder hinge line.
  face(proj, plane, [[0, 1.5, -6.5], [0, 4.35, -6.15], [0, 4.5, -4.9], [0, 1.6, -4.35]], shade(LIVERY.stripe, 0.92));
  face(proj, plane, [[0.06, 3.1, -6.28], [0.06, 3.85, -6.18], [0.06, 3.95, -5.35], [0.06, 3.2, -5.3]], '#f4eedd');
  taperedBox(proj, plane, -2.5, 1.95, -5.75, 5.0, 0.24, 1.35, LIVERY.wing, { taper: 0.8, lift: 0.22 });
  taperedBox(proj, plane, 2.5, 1.95, -5.75, 5.0, 0.24, 1.35, LIVERY.wing, { taper: 0.8, lift: 0.22 });
  // Wing floats on struts — she lands on the sea, not beside it.
  for (const side of [-1, 1]) {
    const fx = side * 5.6;
    taperedBox(proj, plane, fx, 0.15, 1.25, 0.62, 0.62, 3.4, LIVERY.float, { taper: 0.45 });
    proj.segment(aircraftPoint(plane, [fx, 0.45, 2.2]), aircraftPoint(plane, [side * 4.6, 2.45, 1.8]), LIVERY.dark, 2.2);
    proj.segment(aircraftPoint(plane, [fx, 0.45, 0.3]), aircraftPoint(plane, [side * 4.6, 2.45, 0.7]), LIVERY.dark, 2.2);
  }
  // Retractable beaching gear hint + water rudder.
  taperedBox(proj, plane, 0, -1.15, 2.2, 0.5, 0.55, 0.9, LIVERY.dark, {});
  // Navigation lights: port red, starboard green, tail white, beacon strobe.
  const blink = Math.sin(time * 5.2) > 0.55;
  face(proj, plane, [[-7.35, 2.95, 1.0], [-7.35, 3.3, 1.0], [-7.35, 3.3, 1.4], [-7.35, 2.95, 1.4]], '#ff3b30');
  face(proj, plane, [[7.35, 2.95, 1.0], [7.35, 3.3, 1.0], [7.35, 3.3, 1.4], [7.35, 2.95, 1.4]], '#2ee66b');
  if (blink) {
    face(proj, plane, [[-0.22, 4.55, -5.6], [0.22, 4.55, -5.6], [0.22, 4.85, -5.6], [-0.22, 4.85, -5.6]], '#ffffff');
  }
  // Scoop doors open while filling the tank on the step.
  if (plane.scooping) {
    face(proj, plane, [[-0.7, -1.0, 0.6], [0.7, -1.0, 0.6], [0.7, -1.55, -0.5], [-0.7, -1.55, -0.5]], '#8a4a1e');
  }
}

// Spray and wake while she is on the water at speed.
export function drawWake(proj, plane, time) {
  if (!plane.onWater || plane.speed < 9) return;
  const strength = Math.min(1, plane.speed / 34);
  for (let i = 0; i < 15; i++) {
    const back = 5 + i * 2.1;
    const spread = 1.6 + i * 0.42;
    const wobble = Math.sin(time * 7 + i * 1.7) * 0.5;
    for (const side of [-1, 1]) {
      const a = aircraftPoint(plane, [side * 1.2, -0.9, -back + 4]);
      const b = aircraftPoint(plane, [side * spread, -0.95, -back]);
      a[1] = 0.5 + wobble * 0.3; b[1] = 0.4;
      proj.segment(a, b, 'rgba(225,244,244,0.6)', 2.6 * strength, 0.55 * strength);
    }
  }
  if (plane.scooping) {
    for (let i = 0; i < 9; i++) {
      const a = aircraftPoint(plane, [(i % 2 ? 1 : -1) * 0.8, -0.9, -1 - i * 0.6]);
      const b = aircraftPoint(plane, [(i % 2 ? 1 : -1) * (2.0 + i * 0.24), 1.1 + i * 0.16, -3.4 - i * 0.85]);
      proj.segment(a, b, 'rgba(235,250,250,0.75)', 2.8, 0.7);
    }
  }
}
