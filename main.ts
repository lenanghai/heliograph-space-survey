// HELIOGRAPH: Deep Sector & Planetary Survey — make.fun entry packager (Node 22 stdlib TS).
// Copies static game/ and screenshots/ assets to MAKEFUN_OUTPUT_DIR (or /output)
// and builds canonical /output/dossier.json via vendored makefun-game.ts.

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

const ENTRY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyCleanTree(folderName: string, outDir: string): void {
  const fromDir = join(REPO_ROOT, folderName);
  const toDir = join(outDir, folderName);
  if (!existsSync(fromDir)) {
    throw new Error(`Required directory missing from repository: ${folderName}/`);
  }
  rmSync(toDir, { recursive: true, force: true });
  mkdirSync(toDir, { recursive: true });
  cpSync(fromDir, toDir, { recursive: true });
}

function packageHeliographEntry(): void {
  mkdirSync(TARGET_OUTPUT, { recursive: true });
  copyCleanTree('game', TARGET_OUTPUT);
  copyCleanTree('screenshots', TARGET_OUTPUT);

  try {
    const dossierPayload = buildDossier(TARGET_OUTPUT, ENTRY_CAPS);
    if (dossierPayload.byteLength > 1572864 || dossierPayload.byteLength > DOSSIER_MAX_BYTES) {
      throw new Error(`dossier.json exceeds 1.5 MiB gate cap (${dossierPayload.byteLength} bytes)`);
    }
    writeFileSync(join(TARGET_OUTPUT, 'dossier.json'), dossierPayload);
  } catch (err) {
    if (err instanceof DossierError) {
      const tag = err.limit ? ` (${err.limit})` : '';
      console.error(`HELIOGRAPH dossier check failed${tag}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

packageHeliographEntry();
