// flight-model.js — how the flying boat answers throttle, stick and weather.
// Arcade-honest: energy matters, the stall bites, water and runway landings differ,
// and every hard arrival is billed to one of six damageable parts.

import { groundAt, RUNWAY, MEDEVAC_STRIP } from './terrain.js';
import { windAt } from './weather.js';

export const DAMAGE_PARTS = ['hull', 'left wing', 'right wing', 'engines', 'tail', 'floats'];

export function freshPlane(spawn) {
  return {
    x: spawn.x, y: spawn.y, z: spawn.z,
    yaw: spawn.yaw, pitch: spawn.pitch || 0, roll: 0,
    speed: spawn.speed || 0, throttle: spawn.throttle ?? 0.55,
    vy: 0, onWater: false, onGround: false, scooping: false,
    fuel: 1, waterLoad: 0, stalled: false, crashed: false, crashReason: '',
    damage: { hull: 0, 'left wing': 0, 'right wing': 0, engines: 0, tail: 0, floats: 0 },
    gearDown: true, flaps: 0, spray: 0,
  };
}

export function hullIntegrity(plane) {
  const worst = Math.max(...DAMAGE_PARTS.map((part) => plane.damage[part]));
  const mean = DAMAGE_PARTS.reduce((sum, part) => sum + plane.damage[part], 0) / DAMAGE_PARTS.length;
  return Math.max(0, 1 - (worst * 0.65 + mean * 0.55));
}

function damage(plane, part, amount, events) {
  const before = plane.damage[part];
  plane.damage[part] = Math.min(1, before + amount);
  if (before < 0.55 && plane.damage[part] >= 0.55) {
    events.push({ kind: 'damage', text: `${part} badly hurt — she pulls and complains` });
  }
}

export function onStrip(plane, strip) {
  const dx = plane.x - strip.x, dz = plane.z - strip.z;
  const s = Math.sin(strip.heading), c = Math.cos(strip.heading);
  const along = dx * s + dz * c;
  const across = dx * c - dz * s;
  return Math.abs(along) < strip.length / 2 && Math.abs(across) < strip.width / 2 + 6;
}

// One physics step. `controls` carries pilot intent; `fit` carries refit bonuses.
export function stepFlight(plane, controls, front, fit, dt, time) {
  const events = [];
  if (plane.crashed) return events;
  const wind = windAt(front, plane.x, plane.z, time);

  // Throttle lever with a little spool lag so power is planned, not tapped.
  const throttleRate = 0.55 * dt;
  plane.throttle += Math.max(-throttleRate, Math.min(throttleRate, controls.throttleTarget - plane.throttle));
  plane.throttle = Math.max(0, Math.min(1, plane.throttle));

  const engineHealth = 1 - plane.damage.engines * 0.55;
  const maxSpeed = (62 + (fit.engines || 0) * 4) * engineHealth;
  const flapDrag = plane.flaps * 0.16;
  const scoopDrag = plane.scooping ? 0.3 : 0;
  const loadDrag = plane.waterLoad * 0.14;
  const propBite = fit.props && plane.speed < 30 ? 1.22 : 1; // three-blade props pull hardest off the step
  const thrust = plane.throttle * 15.5 * (fit.engines ? 1.12 : 1) * propBite * engineHealth;
  const drag = (plane.speed * plane.speed) / (maxSpeed * 3.4) * (1 + flapDrag + scoopDrag + loadDrag);
  const gravityAlongPath = -Math.sin(plane.pitch) * 9.4;
  if (!plane.onWater && !plane.onGround) {
    plane.speed += (thrust - drag + gravityAlongPath) * dt;
  } else {
    const surfaceDrag = plane.onWater ? 0.16 + (plane.speed > 26 ? -0.05 : 0.1) : 0.22;
    plane.speed += (thrust * 0.92 - drag - plane.speed * surfaceDrag) * dt;
  }
  plane.speed = Math.max(0, Math.min(96, plane.speed));

  // Fuel: full throttle drinks, the tank refit stretches a sortie.
  const burn = (0.0016 + plane.throttle * plane.throttle * 0.0052) / (fit.tank ? 1.45 : 1);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0 && plane.throttle > 0) {
    plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
    if (!plane.fuelWarned) { events.push({ kind: 'warn', text: 'Tanks dry — glide her home or put her on the water' }); plane.fuelWarned = true; }
  }

  // Stick authority grows with airspeed; at walking pace she wallows.
  const authority = Math.min(1, 0.25 + plane.speed / 34);
  const tailHealth = 1 - plane.damage.tail * 0.5;
  plane.roll += ((controls.roll * 0.92) - plane.roll) * Math.min(1, dt * 3.4 * authority);
  const pitchTarget = controls.pitch * 0.46 * tailHealth;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.6 * authority);
  const turnRate = Math.sin(plane.roll) * 0.62 * authority * (30 / Math.max(18, plane.speed)) * 1.55;
  plane.yaw += turnRate * dt + controls.yaw * 0.24 * dt * authority;

  // Stall: slow and nose-high, the wing lets go and the nose drops.
  const stallSpeed = 21 - plane.flaps * 4.5 - (fit.wing ? 2.5 : 0);
  const wasStalled = plane.stalled;
  plane.stalled = !plane.onWater && !plane.onGround && plane.speed < stallSpeed && plane.pitch > 0.1;
  if (plane.stalled) {
    plane.pitch -= dt * 0.85;
    plane.roll += Math.sin(time * 6.3) * dt * 0.35;
    if (!wasStalled) events.push({ kind: 'warn', text: 'STALL — nose down, throttle up' });
  }

  // Gusts shove the airframe near the wall; a damaged wing pulls steadily.
  if (!plane.onWater && !plane.onGround) {
    plane.roll += wind.gust * dt * 0.055 * (fit.wing ? 0.65 : 1);
    plane.yaw += wind.gust * dt * 0.012;
    plane.roll += (plane.damage['left wing'] - plane.damage['right wing']) * dt * 0.05;
  }

  const fwdX = Math.sin(plane.yaw) * Math.cos(plane.pitch);
  const fwdZ = Math.cos(plane.yaw) * Math.cos(plane.pitch);
  const flapLift = plane.flaps * (fit.flaps ? 1.9 : 1.1);
  const liftSink = plane.stalled ? -9.5 : Math.sin(plane.pitch) * plane.speed * 0.92
    - Math.max(0, stallSpeed + 6 - plane.speed) * 0.32 + flapLift;
  if (controls.brake && (plane.onWater || plane.onGround)) {
    plane.speed = Math.max(0, plane.speed - dt * (plane.onWater ? 7 : 11));
  }
  plane.vy += (liftSink - plane.vy) * Math.min(1, dt * 2.2);
  if (plane.onWater || plane.onGround) plane.vy = Math.max(0, plane.vy);

  plane.x += (fwdX * plane.speed + wind.x * (plane.onWater || plane.onGround ? 0.08 : 0.55)) * dt;
  plane.z += (fwdZ * plane.speed + wind.z * (plane.onWater || plane.onGround ? 0.08 : 0.55)) * dt;
  plane.y += plane.vy * dt;

  // Scooping: on the step, doors open, tank fills and drag bites.
  plane.scooping = Boolean(controls.scoop && plane.onWater && plane.speed > 17 && plane.speed < 46);
  if (plane.scooping) {
    plane.waterLoad = Math.min(1, plane.waterLoad + dt * (fit.scoop ? 0.34 : 0.2));
    plane.spray = 1;
  } else {
    plane.spray = Math.max(0, plane.spray - dt * 2);
  }

  settleOnSurface(plane, fit, dt, events);
  return events;
}

function settleOnSurface(plane, fit, dt, events) {
  const ground = groundAt(plane.x, plane.z);
  const strip = onStrip(plane, RUNWAY) ? RUNWAY : (onStrip(plane, MEDEVAC_STRIP) ? MEDEVAC_STRIP : null);
  const surfaceY = strip ? strip.elevation : ground.height;
  const hullClearance = 1.05;
  const wasAirborne = !plane.onWater && !plane.onGround;

  if (plane.y <= surfaceY + hullClearance) {
    const sink = -plane.vy;
    const bank = Math.abs(plane.roll);
    if (wasAirborne && plane.speed > 4) {
      judgeArrival(plane, fit, sink, bank, ground.water && !strip, events);
      if (plane.crashed) return;
    }
    plane.y = surfaceY + hullClearance;
    plane.vy = 0;
    plane.pitch += (0.02 - plane.pitch) * Math.min(1, dt * 5);
    plane.roll += (0 - plane.roll) * Math.min(1, dt * 4);
    plane.onWater = ground.water && !strip;
    plane.onGround = !plane.onWater;
    if (plane.onWater && plane.speed > 30 && plane.pitch < -0.06) {
      damage(plane, 'hull', dt * 0.05, events); // porpoising digs the bow in
    }
  } else {
    plane.onWater = false;
    plane.onGround = false;
  }
  if (plane.y < hullClearance && ground.water) plane.y = hullClearance;
}

function judgeArrival(plane, fit, sink, bank, onWater, events) {
  const tough = fit.hull ? 0.55 : 1;
  if (sink > 11 || bank > 0.85 || plane.pitch < -0.42) {
    plane.crashed = true;
    plane.crashReason = sink > 11
      ? 'She hit like a dropped piano — hull stove in.'
      : 'A wingtip dug in and cartwheeled her.';
    events.push({ kind: 'crash', text: plane.crashReason });
    return;
  }
  if (!onWater && sink > 5.5) {
    damage(plane, 'floats', 0.24 * tough, events);
    damage(plane, 'hull', 0.14 * tough, events);
    events.push({ kind: 'warn', text: 'Hard arrival — floats and hull took it' });
  } else if (onWater && sink > 6.5) {
    damage(plane, 'hull', 0.18 * tough, events);
    events.push({ kind: 'warn', text: 'Slammed the step — check the hull' });
  } else if (sink > 2.2) {
    events.push({ kind: 'note', text: onWater ? 'On the step, spray flying — lovely' : 'Touchdown, rolling out' });
  } else {
    events.push({ kind: 'note', text: onWater ? 'Greased her onto the harbour' : 'A gentle touchdown' });
  }
  if (bank > 0.45) {
    damage(plane, plane.roll > 0 ? 'right wing' : 'left wing', 0.2 * tough, events);
  }
}

export function headingDegrees(yaw) {
  const deg = Math.round(((yaw * 180 / Math.PI) % 360 + 360) % 360);
  return deg === 0 ? 360 : deg;
}

export function knots(speed) { return Math.round(speed * 1.944); }
export function feet(metres) { return Math.round(metres * 3.281); }
