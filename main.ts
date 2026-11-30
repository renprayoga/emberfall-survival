// EMBERFALL — hand-in script for the best-survival-game bounty.
//
// What this does, in order: it copies the playable game (game/) and the four
// screenshots the maker captured of it (screenshots/) into the hand-in
// directory, then asks the vendored make.fun library to build dossier.json,
// the summary the judge reads. Run it with Node 22+ and the standard
// library only — no dependencies, no network.
//
//   node main.ts                          # writes /output
//   MAKEFUN_OUTPUT_DIR=out node main.ts   # writes ./out instead
//
// To try the game itself: `node serve.ts`, then open http://localhost:8080.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
  type Dirent,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Where the hand-in goes: /output in the grader, overridable locally.
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const SOURCE_DIR = fileURLToPath(new URL('.', import.meta.url));

// The scorer's own limits (from the kit's reference/gate.json). Only
// text_max_bytes changes how many bytes the dossier itself may hold; the
// rest make us refuse an entry the scorer would refuse anyway: at most 4
// screenshots of 256 KiB each, at most 993 entries / 48 MiB under game/,
// and no path under game/ longer than 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

handIn();

function handIn(): void {
  // The game first, then its screenshots: both copied whole, byte for byte.
  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(join(SOURCE_DIR, 'game'), join(OUTPUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  if (existsSync(join(SOURCE_DIR, 'screenshots'))) {
    cpSync(join(SOURCE_DIR, 'screenshots'), join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(OUTPUT_DIR, CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
    console.log(`dossier.json written (${dossier.length} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; print every one instead, each
    // path with the cap it breaks, and exit 1. The grader keeps a run's
    // output from you, so a local run is where you read this before submit.
    console.error(refusalReport(OUTPUT_DIR, 'game', CAPS, err));
    process.exitCode = 1;
  }
}

// ---- refusal report: every rule buildDossier would refuse on, listed ----
// This block mirrors the same helper in every make.fun game/app kit's
// main.ts: one line per refusal, `dossier cap:` for a limit that is over
// (with the path and what was measured) and `dossier:` for any other rule
// a file breaks. It only reads directory listings and each screenshot's
// first 8 bytes.

/** Format a count or byte size the way the report does. */
function fmt(value: number): string {
  return value.toLocaleString('en-US');
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Read a directory's entries; on failure, record the refusal and yield none. */
function readEntries(path: string, shown: string, found: string[]): Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/** Pull one of the per-root caps out of the caps object by key suffix. */
function rootCap(caps: DossierCaps, root: 'game' | 'app', key: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined {
  const table = caps as unknown as Record<string, number | undefined>;
  return table[`${root}_${key}`];
}

/** All refusals inside the handed-in game/app tree, in walk order. */
function treeRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const treeDir = join(dir, root);
  const maxEntries = rootCap(caps, root, 'max_files') ?? Infinity;
  const maxTreeBytes = rootCap(caps, root, 'max_bytes') ?? Infinity;
  const maxPathBytes = rootCap(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isDir(treeDir)) {
    found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
    return found;
  }

  // Walk the tree the way buildDossier walks it: every file, directory and
  // link counts as an entry, and the files' sizes are summed.
  const files: { path: string; bytes: number }[] = [];
  const longPaths: string[] = [];
  const perTopDir = new Map<string, number>(); // entries below each top-level dir
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const entry of readEntries(rel === '' ? treeDir : join(treeDir, rel), shown, found)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        longPaths.push(`dossier cap: ${root}/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
      }
      entries += 1;
      const top = path.split('/')[0]!;
      const st = lstatSync(join(treeDir, path));
      if (st.isDirectory()) {
        stack.push(path);
      } else if (st.isFile()) {
        files.push({ path, bytes: st.size });
      } else {
        found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
      if (rel !== '') perTopDir.set(top, (perTopDir.get(top) ?? 0) + 1);
    }
  }

  // Over-long paths first (at most five shown), then the entry count, then
  // the total size — the same order buildDossier would hit them in.
  found.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    found.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under ${root}/ over ${fmt(maxPathBytes)} bytes`);
  }
  if (entries > maxEntries) {
    const biggest = [...perTopDir]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${root}/${top}/ (${fmt(count)})`);
    found.push(`dossier cap: ${root}/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > maxTreeBytes) {
    found.push(`dossier cap: ${root}/ is ${fmt(totalBytes)} bytes (max ${fmt(maxTreeBytes)})`);
  }
  return found;
}

/** All refusals among the screenshots: count, size, and file magic. */
function screenshotRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = caps.screenshots?.max ?? DOSSIER_MAX_IMAGES;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;

  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
    return found;
  }
  const shots = readEntries(shotsDir, 'screenshots/', found);
  const names = shots
    .filter((e) => !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) found.push('dossier: screenshots/ holds no screenshots');
  if (names.length > maxShots) {
    found.push(`dossier cap: screenshots/ holds ${fmt(names.length)} images (max ${fmt(maxShots)})`);
  }
  for (const name of names.slice(0, maxShots + 1)) {
    const path = join(shotsDir, name);
    const st = lstatSync(path);
    if (!st.isFile()) {
      found.push(`dossier: screenshots/${name} is not a regular file`);
      continue;
    }
    if (st.size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${fmt(st.size)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const fd = openSync(path, 'r');
    const head = Buffer.alloc(8);
    readSync(fd, head, 0, 8, 0);
    closeSync(fd);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpg) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

/** The dossier itself, against its byte cap. */
function dossierSizeRefusal(dir: string): string[] {
  const dossierPath = join(dir, 'dossier.json');
  if (!existsSync(dossierPath)) return [];
  const size = lstatSync(dossierPath).size;
  if (size <= DOSSIER_MAX_BYTES) return [];
  return [`dossier cap: dossier.json is ${fmt(size)} bytes (max ${fmt(DOSSIER_MAX_BYTES)})`];
}

/** Every refusal buildDossier would make of `dir` under `caps`, one line each. */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  return [
    ...treeRefusals(dir, root, caps),
    ...screenshotRefusals(dir, caps),
    ...dossierSizeRefusal(dir),
  ];
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  lines.unshift(`dossier: ${err.message}`);
  return lines.join('\n');
}
