// Heliograph: Deep Sector Survey — make.fun entry builder (Node 22 stdlib-only erasable TS).
// Copies static game/ files and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and emits the deterministic canonical dossier.json via vendored makefun-game.ts.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageDirectory(srcName: string, destRoot: string, required: boolean): void {
  const srcPath = join(ROOT_DIR, srcName);
  const destPath = join(destRoot, srcName);
  mkdirSync(destPath, { recursive: true });
  if (!existsSync(srcPath)) {
    if (required) {
      throw new Error(`Missing required entry directory: ${srcName}/`);
    }
    return;
  }
  cpSync(srcPath, destPath, { recursive: true });
}

function buildEntryPackage(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  stageDirectory('game', OUTPUT_DIR, true);
  stageDirectory('screenshots', OUTPUT_DIR, true);

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      const capTag = err.limit ? ` [cap: ${err.limit}]` : '';
      console.error(`Heliograph entry refused${capTag}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

buildEntryPackage();
