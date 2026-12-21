// flight-model.js — a small honest aeroplane: throttle against drag (ice drag
// included), pitch trades speed for climb, bank turns, stall drops the nose with
// buffet. Fixed-step friendly: main.js feeds it 1/120 s slices.

import { icePenalties } from "./icing.js";
import { groundFt } from "./terrain.js";

const KT_TO_MS = 0.514444;
const FT_PER_M = 3.28084;

export function newFlight(sortie) {
  return {
    x: 0, z: -600, altFt: 2400, headingDeg: 0, pitchDeg: 2, bankDeg: 0,
    speedKt: sortie.plane.cruiseKt * 0.82, throttle: 0.68,
    fuelGal: sortie.plane.fuelGal, damagePct: 0,
    stalled: false, buffet: 0, vsiFpm: 0, onGround: false, crashed: false,
    landed: false, landingGrade: "", elapsedS: 0,
  };
}

export function stallSpeedKt(flight, sortie, icePct) {
  const load = 1 / Math.max(0.45, Math.cos(flight.bankDeg * Math.PI / 180));
  return (sortie.plane.stallKt + icePenalties(icePct).stallAddKt) * Math.sqrt(load);
}

export function stallMarginKt(flight, sortie, icePct) {
  return flight.speedKt - stallSpeedKt(flight, sortie, icePct);
}

// controls: {throttleDelta, pitch, roll, yaw} each -1..1 (throttleDelta per second)
export function stepFlight(f, sortie, ice, controls, dt) {
  if (f.crashed || f.landed) return [];
  const events = [];
  const pen = icePenalties(ice.pct);
  f.elapsedS += dt;
  f.throttle = clamp(f.throttle + controls.throttleDelta * dt * 0.55, 0, 1);

  // Controls answer at every speed, but ice makes them heavy and slow air is vague.
  const authority = pen.controlFactor * clamp(f.speedKt / 90, 0.35, 1.15);
  f.bankDeg = clamp(f.bankDeg + controls.roll * 62 * authority * dt, -68, 68);
  if (Math.abs(controls.roll) < 0.05) f.bankDeg *= Math.pow(0.35, dt); // wings level themselves
  f.pitchDeg = clamp(f.pitchDeg + controls.pitch * 26 * authority * dt, -24, 26);
  f.headingDeg = wrapDeg(f.headingDeg + Math.tan(f.bankDeg * Math.PI / 180) * 22 * dt
    + controls.yaw * 9 * authority * dt);

  const margin = stallMarginKt(f, sortie, ice.pct);
  const wasStalled = f.stalled;
  f.stalled = margin < 0 && !f.onGround;
  f.buffet = f.stalled ? 1 : clamp(1 - margin / 14, 0, 0.8);
  if (f.stalled && !wasStalled) events.push("stall");
  if (f.stalled) f.pitchDeg = Math.max(-26, f.pitchDeg - 30 * dt); // nose drops

  // Energy: engine pushes, drag (x ice, plus stall-buffet drag) and climbing
  // pull speed back; ground effect cushions the last metres before touchdown.
  const thrust = f.throttle * 46;
  const aglFt = f.altFt - groundFt(f.x, f.z, sortie.route.seed);
  const groundEffect = aglFt < 90 ? 0.82 : 1;
  const drag = (f.speedKt * f.speedKt) / 620 * pen.dragFactor * groundEffect
    + f.buffet * 6.5;
  const gravityTrade = Math.sin(f.pitchDeg * Math.PI / 180) * 30;
  f.speedKt = clamp(f.speedKt + (thrust - drag - gravityTrade) * dt, 24, 210);

  const climbFpm = Math.sin(f.pitchDeg * Math.PI / 180) * f.speedKt * 101
    * (f.stalled ? 0.25 : 1) - (f.stalled ? 1450 : 0);
  f.vsiFpm = climbFpm;
  f.altFt += climbFpm / 60 * dt;

  const rad = f.headingDeg * Math.PI / 180;
  const groundMs = f.speedKt * KT_TO_MS * Math.cos(f.pitchDeg * Math.PI / 180);
  f.x += Math.sin(rad) * groundMs * dt;
  f.z += Math.cos(rad) * groundMs * dt;
  f.x = clamp(f.x, -5200, 5200);

  f.fuelGal = Math.max(0, f.fuelGal - dt * (0.012 + f.throttle * 0.05));
  if (f.fuelGal <= 0 && f.throttle > 0) { f.throttle = 0; events.push("fuel-empty"); }

  // Ground contact: the strip forgives, the hillside does not.
  const gFt = groundFt(f.x, f.z, sortie.route.seed);
  const rw = sortie.runway;
  const onStrip = Math.abs(f.x - rw.x) < 46 && Math.abs(f.z - rw.z) < rw.lengthM / 2;
  const floorFt = onStrip ? Math.max(gFt, 430) : gFt;
  if (f.altFt <= floorFt + 6) {
    f.altFt = floorFt + 6;
    const sink = -f.vsiFpm;
    if (onStrip && sink < 620 && Math.abs(f.bankDeg) < 14 && f.speedKt < 96) {
      f.landed = true; f.onGround = true;
      f.landingGrade = sink < 240 ? "greased it on" : sink < 430 ? "firm arrival" : "heavy arrival";
      events.push("landed");
    } else if (sink < 380 && Math.abs(f.bankDeg) < 10 && f.speedKt < 78) {
      f.landed = true; f.onGround = true;
      f.landingGrade = "rough-field landing"; f.damagePct += 18;
      events.push("landed");
    } else {
      f.crashed = true; f.damagePct = 100;
      events.push("crashed");
    }
  }
  return events;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function wrapDeg(d) { return ((d % 360) + 360) % 360; }
export function headingLabel(deg) {
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return pts[Math.round(wrapDeg(deg) / 45) % 8];
}
export { FT_PER_M };
