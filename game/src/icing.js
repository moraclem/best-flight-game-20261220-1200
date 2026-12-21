// icing.js — the game's one physical consequence. Flying inside the cold cloud deck
// grows rime ice on the leading edges; ice raises the stall speed, adds drag and
// makes the controls heavy. Warm air below the freezing level, a sun-break column,
// or the de-ice boots (limited charges, cooldown, fuel cost) shed it again.

export function newIceState(boots) {
  return { pct: 0, bootsLeft: boots, bootCooldownS: 0, shedFlashS: 0, inDeck: false, melting: false };
}

// Outside air temperature at altitude for this sortie, degrees C.
export function outsideTempC(altFt, season, front) {
  const lapse = (altFt - season.freezeFt) / 1000 * 2.1;
  return -lapse + (front.tempC + 6) * 0.35;
}

export function insideIcingDeck(altFt, front) {
  return altFt >= front.baseFt && altFt <= front.topFt;
}

export function insideSunBreak(x, z, sunBreaks) {
  return sunBreaks.some((b) => Math.hypot(x - b.x, z - b.z) < b.r);
}

// Advance ice by dt seconds. Returns events the HUD/audio can announce.
export function stepIcing(ice, flight, sortie, dt) {
  const events = [];
  const temp = outsideTempC(flight.altFt, sortie.season, sortie.front);
  const inDeck = insideIcingDeck(flight.altFt, sortie.front) && temp < 0.5;
  const inSun = insideSunBreak(flight.x, flight.z, sortie.sunBreaks);
  ice.inDeck = inDeck;
  ice.melting = !inDeck && (temp > 1.5 || inSun);
  if (inDeck) {
    const before = ice.pct;
    // Accretion peaks mid-deck where supercooled water is densest and eases
    // toward the deck edges, so skimming the base is a real tactic.
    const depth = (flight.altFt - sortie.front.baseFt) / (sortie.front.topFt - sortie.front.baseFt);
    const density = 0.45 + Math.sin(Math.max(0, Math.min(1, depth)) * Math.PI) * 0.85;
    ice.pct = Math.min(100, ice.pct + sortie.front.rate * density * dt * (0.55 + flight.speedKt / 160));
    if (before < 40 && ice.pct >= 40) events.push("ice-warning");
    if (before < 75 && ice.pct >= 75) events.push("ice-critical");
  } else if (ice.melting) {
    ice.pct = Math.max(0, ice.pct - dt * (inSun ? 5.2 : 2.4));
  } else {
    ice.pct = Math.max(0, ice.pct - dt * 0.25); // sublimation in clear cold air
  }
  ice.bootCooldownS = Math.max(0, ice.bootCooldownS - dt);
  ice.shedFlashS = Math.max(0, ice.shedFlashS - dt);
  return events;
}

// Fire the pneumatic boots: crack off a slab of ice. Costs fuel and a charge.
export function fireDeiceBoots(ice, flight) {
  if (ice.bootsLeft <= 0) return "empty";
  if (ice.bootCooldownS > 0) return "cooldown";
  if (ice.pct < 4) return "clean";
  ice.bootsLeft -= 1;
  ice.bootCooldownS = 9;
  ice.shedFlashS = 0.9;
  ice.pct = Math.max(0, ice.pct - 34);
  flight.fuelGal = Math.max(0, flight.fuelGal - 1.6);
  return "shed";
}

// How ice changes the aeroplane: stall speed up, drag up, control authority down.
export function icePenalties(icePct) {
  const t = icePct / 100;
  return {
    stallAddKt: t * 34,
    dragFactor: 1 + t * 0.85,
    controlFactor: 1 - t * 0.55,
    weightKg: t * 210,
  };
}
