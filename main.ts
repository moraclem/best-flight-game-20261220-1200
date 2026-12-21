// Rime Line hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ beside the dossier the
// vendored make.fun library builds from them. Paths resolve relative to
// this file, never the working directory, so the grader can run it anywhere.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, "game"), join(outDir, "game"), { recursive: true });
mkdirSync(join(outDir, "screenshots"), { recursive: true });
if (existsSync(join(repoDir, "screenshots"))) {
  cpSync(join(repoDir, "screenshots"), join(outDir, "screenshots"), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`Rime Line: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error("Rime Line: dossier refused: " + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
