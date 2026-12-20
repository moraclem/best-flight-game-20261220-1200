// Mission logic: rings in order, drops judged by where the crate lands,
// and every goal ends with bringing her home light or explaining why not.
import { terrainHeightAt, isOverWater } from "./terrain.js";

export function createMissionState(sortie) {
  return {
    sortie, ringIndex: 0, ringsDone: 0, crate: null, crateLanded: null,
    scooped: false, photos: 0, banner: "", bannerUntil: 0, finished: false,
    startedAt: performance.now() / 1000,
  };
}
export function currentObjective(state, plane) {
  const s = state.sortie;
  if (state.finished) return { label: "Sortie complete", x: 0, z: 0, y: 60 };
  if (s.mission.goal === "rings" && state.ringIndex < s.rings.length) {
    const r = s.rings[state.ringIndex];
    return { label: "Ring " + (state.ringIndex + 1) + " of " + s.rings.length, x: r.x, y: r.y, z: r.z };
  }
  if (s.mission.goal === "drop" && !plane.dropped)
    return { label: "Drop zone — Space releases " + plane.payloadKg + " kg", x: s.dropZone.x, y: 40, z: s.dropZone.z };
  if (s.mission.goal === "fire" && !plane.dropped)
    return { label: "Fire line — Space drops the water", x: s.fireSpot.x, y: 40, z: s.fireSpot.z };
  if (s.mission.goal === "photo" && state.photos < 3)
    return { label: "Photo mark " + (state.photos + 1) + " — low pass", x: s.rings[state.photos].x, y: 150, z: s.rings[state.photos].z };
  return { label: "Bring her home — land on the strip", x: 0, y: 40, z: 0 };
}
export function stepMission(state, plane, nowSec) {
  const s = state.sortie;
  if (s.mission.goal === "rings" && state.ringIndex < s.rings.length) {
    const r = s.rings[state.ringIndex];
    const d = Math.hypot(plane.x - r.x, plane.y - r.y, plane.z - r.z);
    if (d < r.r + 26) {
      state.ringIndex++; state.ringsDone++;
      setBanner(state, "RING " + state.ringsDone + " THREADED — " +
        (state.ringIndex >= s.rings.length ? "now land her" : "next ring ahead"), nowSec);
    }
  }
  if (s.mission.goal === "photo" && state.photos < 3) {
    const r = s.rings[state.photos];
    if (Math.hypot(plane.x - r.x, plane.z - r.z) < 260 && plane.y - terrainHeightAt(plane.x, plane.z, s.valley) < 210) {
      state.photos++;
      setBanner(state, "PHOTO " + state.photos + " OF 3 IN THE CAN", nowSec);
    }
  }
  if (state.crate && !state.crateLanded) {
    const c = state.crate;
    c.vy -= 9.8 * 0.016 * 6;
    c.x += c.vx * 0.016; c.z += c.vz * 0.016; c.y += c.vy * 0.016;
    const ground = terrainHeightAt(c.x, c.z, s.valley);
    if (c.y <= ground + 3) {
      const target = s.mission.goal === "fire" ? s.fireSpot : s.dropZone;
      const off = Math.round(Math.hypot(c.x - target.x, c.z - target.z));
      state.crateLanded = { x: c.x, z: c.z, offMetres: off, good: off < 340 };
      setBanner(state, off < 340 ? "CRATE DOWN " + off + " m FROM THE MARK — GOOD DROP"
        : "CRATE DOWN " + off + " m LONG — the walkers will fetch it", nowSec);
    }
  }
  if (isOverWater(plane.x, s.valley) && plane.y < 70 && s.mission.goal === "fire" && !state.scooped) {
    state.scooped = true;
    setBanner(state, "SCOOPED — 380 kg of lake aboard, she feels it", nowSec);
  }
  if (plane.outcome && !state.finished) {
    state.finished = true;
    setBanner(state, plane.outcome, nowSec, 9);
  }
}
export function setBanner(state, text, nowSec, seconds) {
  state.banner = text;
  state.bannerUntil = nowSec + (seconds || 4);
}
export function scoreSortie(state, plane) {
  let score = state.ringsDone * 120 + state.photos * 150;
  if (state.crateLanded) score += state.crateLanded.good ? 420 : 140;
  if (plane.outcomeKind === "landed") score += 500;
  if (plane.dropped && plane.outcomeKind === "landed") score += 160; // came home light
  if (plane.outcomeKind === "rough") score += 180;
  if (plane.outcomeKind === "crash") score -= 260;
  score += Math.round(plane.fuel * 0.8);
  return Math.max(0, score);
}
