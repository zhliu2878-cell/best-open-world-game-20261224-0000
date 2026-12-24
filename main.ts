// Lantern Vale hand-in program.
//
// The grader runs this file twice in a sandbox with the repository read-only
// at MAKEFUN_BOT_DIR (or beside this file) and a writable output directory at
// MAKEFUN_OUTPUT_DIR (or /output). It copies game/ and screenshots/ across
// and writes dossier.json with the kit's buildDossier, byte for byte the same
// on both runs: sorted walks, no clocks, no randomness, no network.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR || here;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The dossier caps this bounty grades with (see RULES.txt, "The gate").
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  // Only the contents: the output directory itself may be a mount point.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir).sort()) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from).sort()) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) copyTree(src, dst);
    else cpSync(src, dst);
  }
}

function makeReadable(dir: string): void {
  // The grader collects outputs as another user: files 0644, directories 0755.
  // Never chmod the output root itself, only what sits inside it.
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      chmodSync(path, 0o755);
      makeReadable(path);
    } else {
      chmodSync(path, 0o644);
    }
  }
}

function main(): void {
  const gameFrom = join(botDir, 'game');
  const shotsFrom = join(botDir, 'screenshots');
  if (!existsSync(join(gameFrom, 'index.html'))) {
    throw new Error(`game/index.html not found under ${botDir}`);
  }
  if (!existsSync(shotsFrom)) {
    throw new Error(`screenshots/ not found under ${botDir}`);
  }
  clearContents(outDir);
  copyTree(gameFrom, join(outDir, 'game'));
  copyTree(shotsFrom, join(outDir, 'screenshots'));
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  makeReadable(outDir);
  const shots = readdirSync(shotsFrom).filter((n) => !n.startsWith('.')).sort();
  console.log(`Lantern Vale handed in: game/ + ${shots.length} screenshots, dossier ${dossier.length} bytes.`);
}

main();
