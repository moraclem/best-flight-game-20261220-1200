// Between-sortie refits bought with salvage, kept in localStorage.
export const REFITS = [
  { id: "big-prop", name: "Coarse-pitch prop", cost: 140, note: "+climb when heavy" },
  { id: "long-wing", name: "Longer wing tips", cost: 180, note: "stalls slower" },
  { id: "light-crates", name: "Balsa crate frames", cost: 90, note: "payload -60 kg" },
  { id: "tough-gear", name: "Bush gear legs", cost: 120, note: "rough fields forgive" },
  { id: "extra-tank", name: "Belly fuel tank", cost: 150, note: "+60 litres" },
  { id: "trim-servo", name: "Trim servo", cost: 110, note: "cancels wing pull" },
  { id: "glass-canopy", name: "Bubble canopy", cost: 80, note: "see the drop zone" },
  { id: "cargo-rail", name: "Cargo rail + chute", cost: 130, note: "crates fall true" },
  { id: "spray-bar", name: "Water spray bar", cost: 100, note: "wider douse" },
  { id: "night-lamps", name: "Dusk lamp kit", cost: 85, note: "lit rings glow" },
  { id: "patch-kit", name: "Patch kit locker", cost: 95, note: "damage halved" },
  { id: "salvage-winch", name: "Salvage winch", cost: 160, note: "+pay every sortie" },
];
const SAVE_KEY = "crate-lighter-save-v2";
export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) { /* fresh hangar */ }
  return { salvage: 260, owned: {}, flown: 0, bestScore: 0, nextSortie: 1073 };
}
export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (err) { /* private mode */ }
}
export function buyRefit(save, refit) {
  if (save.owned[refit.id] || save.salvage < refit.cost) return false;
  save.salvage -= refit.cost;
  save.owned[refit.id] = true;
  storeSave(save);
  return true;
}
