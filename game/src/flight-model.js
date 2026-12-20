// Flight model built around one physical fact: mass changes how she flies.
// Payload raises the stall speed, dulls roll, and eats climb; dropping it
// lightens the wing in the same second, and the nose answers at once.
import { terrainHeightAt, isOnRunway } from "./terrain.js";

export function stallSpeedKt(frame, payloadKg, fuelKg) {
  const mass = frame.emptyKg + payloadKg + fuelKg;
  return Math.round(52 * Math.sqrt(mass / 1250) / Math.sqrt(frame.wing));
}
export function climbRateAt(frame, payloadKg, fuelKg, throttle, speedKt) {
  const mass = frame.emptyKg + payloadKg + fuelKg;
  const thrust = throttle * frame.power * 2600;
  const drag = 0.028 * speedKt * speedKt + 620;
  return (thrust - drag) * 3.1 / mass;
}
export function createPlane(sortie, refits) {
  return {
    x: 0, y: 320, z: -900, heading: 0, pitch: 0.02, roll: 0,
    speedKt: 96, throttle: 0.72, fuel: sortie.fuelLitres,
    payloadKg: sortie.mission.payloadKg, dropped: false,
    damage: { leftWing: 0, rightWing: 0, tail: 0, engine: 0, gear: 0, prop: 0 },
    airborne: true, outcome: "", outcomeKind: "", stall: false,
    verticalSpeed: 0, gustPhase: Math.random() * 9, refits: refits || {},
  };
}
export function totalMassKg(plane, frame) {
  return frame.emptyKg + plane.payloadKg + plane.fuel * 0.72;
}
export function stepFlight(plane, sortie, input, dt) {
  const frame = sortie.frame;
  const weather = sortie.weather;
  plane.gustPhase += dt * (0.7 + weather.gust * 0.05);
  const gust = Math.sin(plane.gustPhase * 2.1) * weather.gust * 0.012;
  const mass = totalMassKg(plane, frame);
  const inertia = mass / 1250;
  const rollAuthority = 1.55 / inertia * (1 - plane.damage.leftWing * 0.25 - plane.damage.rightWing * 0.25);
  const servoFitted = plane.refits && plane.refits["trim-servo"];
  const trimPull = servoFitted ? 0 :
    (plane.damage.rightWing - plane.damage.leftWing) * 0.14 +
    (weather.fault === "sticky trim tab" ? 0.05 : 0);
  plane.roll += ((input.roll * 0.92 + trimPull + gust) - plane.roll) * Math.min(1, dt * rollAuthority * 2.2);
  const stallKt = stallSpeedKt(frame, plane.payloadKg, plane.fuel * 0.72);
  plane.stall = plane.speedKt < stallKt && plane.airborne;
  const pitchTarget = input.pitch * 0.34 - (plane.stall ? 0.22 : 0);
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * (2.4 / inertia));
  plane.heading += Math.sin(plane.roll) * dt * (plane.speedKt / 95) * 0.62 / inertia;
  const engineOut = sortie.mission.id === "engine-out-glide" || plane.fuel <= 0 || plane.damage.engine >= 1;
  const wantThrottle = engineOut ? 0 : input.throttle;
  plane.throttle += (wantThrottle - plane.throttle) * Math.min(1, dt * 2.6);
  const climb = climbRateAt(frame, plane.payloadKg, plane.fuel * 0.72, plane.throttle, plane.speedKt);
  const targetSpeed = 44 + plane.throttle * 118 * frame.power - plane.pitch * 130 - (mass - 1250) * 0.012;
  plane.speedKt += (targetSpeed - plane.speedKt) * Math.min(1, dt * (0.55 / inertia));
  plane.speedKt = Math.max(28, Math.min(210, plane.speedKt));
  if (!engineOut && plane.fuel > 0) {
    const burn = dt * (0.55 + plane.throttle * 2.1) * (weather.fault === "weak fuel pump" ? 1.25 : 1);
    plane.fuel = Math.max(0, plane.fuel - burn);
  }
  const speedMs = plane.speedKt * 0.514;
  const windDrift = weather.wind * 0.514;
  plane.x += (Math.sin(plane.heading) * speedMs + windDrift * 0.55) * dt;
  plane.z += Math.cos(plane.heading) * speedMs * dt;
  plane.verticalSpeed = Math.sin(plane.pitch) * speedMs + climb * 0.55 - (plane.stall ? 9 : 0);
  plane.y += plane.verticalSpeed * dt;
  const ground = terrainHeightAt(plane.x, plane.z, sortie.valley);
  if (plane.y <= ground + 4) {
    plane.y = ground + 4;
    judgeTouchdown(plane, sortie, ground);
  }
  return plane;
}
export function judgeTouchdown(plane, sortie, ground) {
  const sink = -plane.verticalSpeed;
  const onStrip = isOnRunway(plane.x, plane.z);
  const bank = Math.abs(plane.roll);
  if (plane.outcome) return;
  if (sink > 13 || bank > 0.85 || plane.speedKt > 150) {
    plane.outcome = "CRASHED — " + (sink > 13 ? "she fell out of the sky" :
      bank > 0.85 ? "a wingtip dug in" : "far too fast at the fence");
    plane.outcomeKind = "crash";
    plane.damage.leftWing = Math.min(1, plane.damage.leftWing + 0.6);
    plane.damage.gear = 1; plane.damage.prop = 0.8;
  } else if (onStrip && plane.speedKt < 92) {
    plane.outcome = plane.payloadKg > 0 ? "LANDED HEAVY — crate still aboard" : "LANDED — light, slow, and grinning";
    plane.outcomeKind = "landed";
  } else if (plane.speedKt < 78 && sink < 7) {
    plane.outcome = "ROUGH FIELD LANDING — gear bent, crew walking";
    plane.outcomeKind = "rough";
    plane.damage.gear = Math.min(1, plane.damage.gear + 0.55);
  } else {
    plane.outcome = "CRASHED — the field was not a runway";
    plane.outcomeKind = "crash";
    plane.damage.tail = Math.min(1, plane.damage.tail + 0.5);
  }
  plane.airborne = false;
}
export function dropPayload(plane, frame) {
  if (plane.payloadKg <= 0 || plane.dropped) return null;
  const before = stallSpeedKt(frame, plane.payloadKg, plane.fuel * 0.72);
  const kg = plane.payloadKg;
  plane.payloadKg = 0;
  plane.dropped = true;
  const after = stallSpeedKt(frame, 0, plane.fuel * 0.72);
  plane.pitch += 0.07;
  plane.verticalSpeed += 3.2;
  return { kg, stallBefore: before, stallAfter: after };
}
