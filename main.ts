// main.ts — hands the game in: copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the kit's buildDossier.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import {
  copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, chmodSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The grader bind-mounts the output directory: clear its CONTENTS, never the
// directory itself, or the mount point would vanish under the grader.
function clearOutputContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

// Copy a tree in sorted order so two runs produce byte-identical output.
function copyTreeSorted(sourceDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeSorted(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    } else {
      throw new Error(`refusing to copy non-regular file: ${from}`);
    }
  }
}

function main(): void {
  const gameSource = join(repoRoot, 'game');
  const shotsSource = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSource, 'index.html'))) {
    throw new Error('game/index.html is missing');
  }
  if (!existsSync(shotsSource) || !statSync(shotsSource).isDirectory()) {
    throw new Error('screenshots/ directory is missing');
  }

  const out = resolve(outputDir);
  clearOutputContents(out);
  copyTreeSorted(gameSource, join(out, 'game'));
  copyTreeSorted(shotsSource, join(out, 'screenshots'));

  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
  });
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  console.log(`wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${out}`);
}

main();
