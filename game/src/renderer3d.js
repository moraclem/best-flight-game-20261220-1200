// renderer3d.js — a small software 3D pipeline on a 2D canvas.
// World axes: x east, y up, z north. Heading 0 faces north, clockwise seen from above.
// Everything drawn in the world becomes a flat-shaded polygon in one painter-sorted list,
// so terrain, water, props, rings and the aircraft occlude each other correctly.

export function makeCamera(x, y, z, yaw, pitch, roll) {
  return { x, y, z, yaw, pitch, roll };
}

export function headingVector(yaw, pitch) {
  const cp = Math.cos(pitch);
  return [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
}

export function rightVector(yaw, pitch, roll) {
  // Camera right after yaw, then pitch about the right axis, then roll about forward.
  const f = headingVector(yaw, pitch);
  let r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = cross(r, f);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return [
    r[0] * cr + u[0] * sr,
    r[1] * cr + u[1] * sr,
    r[2] * cr + u[2] * sr,
  ];
}

export function upVector(yaw, pitch, roll) {
  const f = headingVector(yaw, pitch);
  const r = rightVector(yaw, pitch, roll);
  return cross(f, r);
}

export function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

export class Projector {
  constructor(width, height, camera) {
    this.w = width;
    this.h = height;
    this.cam = camera;
    this.focal = height * 0.92;
    this.fwd = headingVector(camera.yaw, camera.pitch);
    this.right = rightVector(camera.yaw, camera.pitch, camera.roll);
    this.up = upVector(camera.yaw, camera.pitch, camera.roll);
    this.polys = [];
    this.lines = [];
    this.sprites = [];
  }

  // Soft round sprite (cloud, smoke, storm puff) with a radial falloff.
  // squash < 1 flattens the puff vertically, so storm layers read as
  // strata rather than a cluster of bubbles.
  sprite(x, y, z, radius, colour, alpha, squash = 0.74) {
    const depth = this.depthOf(x, y, z);
    if (depth < 4 || depth > 12000) return;
    this.sprites.push({ x, y, z, radius, colour, alpha, depth, squash });
  }

  // World point -> [screenX, screenY, depth] or null when behind the near plane.
  project(x, y, z) {
    const dx = x - this.cam.x, dy = y - this.cam.y, dz = z - this.cam.z;
    const depth = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2];
    if (depth < 2.2) return null;
    const side = dx * this.right[0] + dy * this.right[1] + dz * this.right[2];
    const lift = dx * this.up[0] + dy * this.up[1] + dz * this.up[2];
    return [
      this.w / 2 + (side / depth) * this.focal,
      this.h / 2 - (lift / depth) * this.focal,
      depth,
    ];
  }

  depthOf(x, y, z) {
    return (x - this.cam.x) * this.fwd[0] + (y - this.cam.y) * this.fwd[1] + (z - this.cam.z) * this.fwd[2];
  }

  // Queue a world polygon. Points are [x,y,z] arrays; colour is a CSS string.
  // depthBias pulls a ground marking toward the camera in painter order,
  // so layered ground paint (apron < asphalt < markings) stacks correctly
  // even where section centres would sort the wrong way.
  quad(points, colour, alpha = 1, depthBias = 0) {
    let depth = 0;
    for (const p of points) depth += this.depthOf(p[0], p[1], p[2]);
    depth = depth / points.length - depthBias;
    if (depth < 2.2 || depth > 14000) return;
    this.polys.push({ points, colour, alpha, depth });
  }

  // Queue a thick world-space segment (struts, masts, rain, lightning).
  segment(a, b, colour, widthPx, alpha = 1) {
    const depth = (this.depthOf(a[0], a[1], a[2]) + this.depthOf(b[0], b[1], b[2])) / 2;
    if (depth < 2.2 || depth > 14000) return;
    this.lines.push({ a, b, colour, widthPx, alpha, depth });
  }

  flush(ctx) {
    const items = [];
    for (const p of this.polys) items.push({ kind: 'poly', depth: p.depth, p });
    for (const l of this.lines) items.push({ kind: 'line', depth: l.depth, l });
    for (const s of this.sprites) items.push({ kind: 'sprite', depth: s.depth, s });
    items.sort((a, b) => b.depth - a.depth);
    for (const item of items) {
      if (item.kind === 'poly') this.drawPoly(ctx, item.p);
      else if (item.kind === 'line') this.drawSegment(ctx, item.l);
      else this.drawSprite(ctx, item.s);
    }
    this.polys.length = 0;
    this.lines.length = 0;
    this.sprites.length = 0;
  }

  drawSprite(ctx, sprite) {
    const centre = this.project(sprite.x, sprite.y, sprite.z);
    if (!centre) return;
    const screenRadius = (sprite.radius / sprite.depth) * this.focal;
    if (screenRadius < 2) return;
    if (centre[0] < -screenRadius || centre[0] > this.w + screenRadius
      || centre[1] < -screenRadius || centre[1] > this.h + screenRadius) return;
    const grad = ctx.createRadialGradient(centre[0], centre[1], screenRadius * 0.05,
      centre[0], centre[1], screenRadius);
    grad.addColorStop(0, sprite.colour);
    grad.addColorStop(0.42, sprite.colour);
    grad.addColorStop(0.78, sprite.colour.replace(/[\d.]+\)$/, '0.38)'));
    grad.addColorStop(1, sprite.colour.replace(/[\d.]+\)$/, '0)'));
    ctx.globalAlpha = sprite.alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(centre[0], centre[1], screenRadius, screenRadius * (sprite.squash ?? 0.74), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Clip a world polygon against the near plane in camera space, so terrain
  // and water fill the frame right up to the camera instead of holing out.
  clipNear(points) {
    const camPts = points.map((p) => {
      const dx = p[0] - this.cam.x, dy = p[1] - this.cam.y, dz = p[2] - this.cam.z;
      return [
        dx * this.right[0] + dy * this.right[1] + dz * this.right[2],
        dx * this.up[0] + dy * this.up[1] + dz * this.up[2],
        dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2],
      ];
    });
    const near = 2.4;
    const clipped = [];
    for (let i = 0; i < camPts.length; i++) {
      const cur = camPts[i];
      const prev = camPts[(i + camPts.length - 1) % camPts.length];
      const curIn = cur[2] >= near;
      const prevIn = prev[2] >= near;
      if (curIn !== prevIn) {
        const t = (near - prev[2]) / (cur[2] - prev[2]);
        clipped.push([
          prev[0] + (cur[0] - prev[0]) * t,
          prev[1] + (cur[1] - prev[1]) * t,
          near,
        ]);
      }
      if (curIn) clipped.push(cur);
    }
    return clipped.map(([side, lift, depth]) => [
      this.w / 2 + (side / depth) * this.focal,
      this.h / 2 - (lift / depth) * this.focal,
      depth,
    ]);
  }

  drawPoly(ctx, poly) {
    const pts = this.clipNear(poly.points);
    if (pts.length < 3) return;
    // Cheap frustum cull: skip faces wholly off one side of the screen.
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const s of pts) {
      if (s[0] < minX) minX = s[0];
      if (s[0] > maxX) maxX = s[0];
      if (s[1] < minY) minY = s[1];
      if (s[1] > maxY) maxY = s[1];
    }
    if (maxX < -80 || minX > this.w + 80 || maxY < -80 || minY > this.h + 80) return;
    ctx.globalAlpha = poly.alpha;
    ctx.fillStyle = poly.colour;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    // Stroke in the fill colour to seal antialias seams between adjacent
    // mesh cells — unsealed, the sky shows through as graph-paper grid
    // lines across the sea and the hillsides.
    ctx.strokeStyle = poly.colour;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawSegment(ctx, seg) {
    if (seg.depth < 9) return; // a streak through the camera smears the frame
    const a = this.project(seg.a[0], seg.a[1], seg.a[2]);
    const b = this.project(seg.b[0], seg.b[1], seg.b[2]);
    if (!a || !b) return;
    ctx.globalAlpha = seg.alpha;
    ctx.strokeStyle = seg.colour;
    ctx.lineWidth = Math.min(9, Math.max(1, seg.widthPx * (90 / Math.max(45, seg.depth))));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// --- colour helpers -------------------------------------------------------
export function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function mixColour(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

// Deterministic value noise so every machine builds the same strait.
export function hashNoise(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashNoise(ix, iz), b = hashNoise(ix + 1, iz);
  const c = hashNoise(ix, iz + 1), d = hashNoise(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
