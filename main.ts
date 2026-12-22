// Hand-in program for BotArena, a replayable sealed-bid duel arena built
// for the make.fun bounty
// u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.
// The app is plain static files under game/ (ES modules, no library, no
// network). This program copies game/ and screenshots/ beside itself into
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with the kit's vendored buildDossier, unchanged.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: dossier text budget, at most four
// screenshots of 256 KiB, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`BotArena hand-in ready: dossier.json in ${outputDir} (${dossier.length} bytes)`);
