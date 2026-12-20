// save.js — season progress in localStorage: salvage, refits, sorties flown.
// Everything degrades to a fresh season when storage is unavailable.

const SAVE_KEY = 'gale-harbor-season-v1';

export function freshSeason() {
  return {
    salvage: 30,
    refits: {},
    completed: [],
    feats: [],
    bestTimes: {},
    sortiesFlown: 0,
    rescues: 0,
  };
}

export function loadSeason() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSeason();
    const parsed = JSON.parse(raw);
    return { ...freshSeason(), ...parsed };
  } catch {
    return freshSeason();
  }
}

export function storeSeason(season) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(season));
  } catch {
    // Private mode or a full store: the season simply will not persist.
  }
}

export function awardFeat(season, feat) {
  if (!season.feats.includes(feat)) {
    season.feats.push(feat);
    storeSeason(season);
    return true;
  }
  return false;
}

export function fitBonuses(season) {
  const fit = {};
  for (const [key, owned] of Object.entries(season.refits)) {
    if (owned) fit[key] = 1;
  }
  return fit;
}
