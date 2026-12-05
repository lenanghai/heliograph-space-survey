// HELIOGRAPH: Deep Sector & Planetary Survey — make.fun entry packager (Node 22 stdlib TS).
// Copies static game/ and screenshots/ assets to MAKEFUN_OUTPUT_DIR (or /output)
// and emits canonical /output/dossier.json via vendored makefun-game.ts.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const TARGET_OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_DOSSIER_CAP_BYTES = 1572864;

const ENTRY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryDirectory(dirName: string, destRoot: string): void {
  const srcDir = join(REPO_ROOT, dirName);
  const dstDir = join(destRoot, dirName);
  if (!existsSync(srcDir)) {
    throw new Error(`Required directory missing from repository: ${dirName}/`);
  }
  rmSync(dstDir, { recursive: true, force: true });
  mkdirSync(dstDir, { recursive: true });
  cpSync(srcDir, dstDir, { recursive: true });
}

function buildHeliographSubmission(): void {
  mkdirSync(TARGET_OUTPUT, { recursive: true });
  copyEntryDirectory('game', TARGET_OUTPUT);
  copyEntryDirectory('screenshots', TARGET_OUTPUT);

  try {
    const dossierBytes = buildDossier(TARGET_OUTPUT, ENTRY_CAPS);
    if (dossierBytes.byteLength > SCORER_DOSSIER_CAP_BYTES || dossierBytes.byteLength > DOSSIER_MAX_BYTES) {
      throw new Error(`dossier.json exceeds 1.5 MiB gate cap (${dossierBytes.byteLength} bytes)`);
    }
    writeFileSync(join(TARGET_OUTPUT, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      const capLabel = err.limit ? ` (${err.limit})` : '';
      console.error(`HELIOGRAPH dossier gate failed${capLabel}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

buildHeliographSubmission();
