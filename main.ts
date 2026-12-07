// Derby Kampung — Street Soccer: the hand-in program (Node 22, standard
// library only). It copies game/ and screenshots/ from beside this file to
// /output (or $MAKEFUN_OUTPUT_DIR) and writes /output/dossier.json with the
// vendored make.fun library, exactly as the kit's starter main.ts does.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps, as the kit's starter main.ts states them: only
// text_max_bytes shapes the dossier bytes; the rest refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every refusal we can see
  // so a local run shows the whole problem before submitting.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting (my own checks, same caps as above) ----

function listTree(dir: string, rel: string, files: { path: string; bytes: number }[]): number {
  let entries = 0;
  let items;
  try {
    items = readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const item of items) {
    entries += 1;
    const path = rel === '' ? item.name : `${rel}/${item.name}`;
    const full = join(dir, item.name);
    if (item.isDirectory()) {
      entries += listTree(full, path, files);
    } else if (item.isFile()) {
      files.push({ path, bytes: lstatSync(full).size });
    } else {
      files.push({ path, bytes: -1 }); // symlink or special file: not allowed
    }
  }
  return entries;
}

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): number => v;

  // game/ tree.
  const gameDir = join(dir, 'game');
  const files: { path: string; bytes: number }[] = [];
  let gameEntries = 0;
  try {
    gameEntries = listTree(gameDir, '', files);
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  const badLink = files.find((f) => f.bytes < 0);
  if (badLink) found.push(`dossier: game/${badLink.path} is a symbolic link or special file`);
  const realFiles = files.filter((f) => f.bytes >= 0);
  const longPath = realFiles.find((f) => Buffer.byteLength(f.path) > GAME_PATH_MAX_BYTES);
  if (longPath) found.push(`dossier cap: game/${longPath.path} is over ${n(GAME_PATH_MAX_BYTES)} bytes as a path`);
  if (gameEntries > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${n(gameEntries)} files and directories (max ${n(caps.game_max_files)})`);
  }
  const gameBytes = realFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/ files come to ${n(gameBytes)} bytes (max ${n(caps.game_max_bytes)})`);
  }
  const index = realFiles.find((f) => f.path === 'index.html');
  if (!index) found.push('dossier: game/index.html is missing');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/ images.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const full = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name} has an invalid name`);
    }
    const size = lstatSync(full).size;
    if (size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(maxShotBytes)})`);
    }
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
