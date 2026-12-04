// Starlight Survey — the make.fun entrypoint (Node 22, standard library only). The game is
// this directory's game/ folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request). This program hands it
// in: it copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Every path below is resolved from this file's own directory (import.meta.url), never from
// the working directory: run it from anywhere and it still hands in this entry.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse — more than 4 screenshots or one over 256 KiB, more
// than 993 files in game/ or 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(scriptDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(scriptDir, 'screenshots'))) {
    cpSync(join(scriptDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outputDir, CAPS));
  // A dossier that does not parse is no hand-in at all: fail loudly here, not at the grader.
  const written = JSON.parse(readFileSync(dossierPath, 'utf8'));
  if (typeof written !== 'object' || written === null || Array.isArray(written)) {
    throw new Error('dossier.json did not parse as a JSON object');
  }
}

try {
  handIn();
  console.log(`starlight-survey handed in to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is
  // over, and exit 1. The grader keeps a run's output from you, so a local run (above) is
  // where you read this before you submit.
  console.error(describeRefusals(outputDir));
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- what buildDossier would refuse, all of it at once ----

const fmt = (value: number): string => value.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Every file under `dir`, walked the way buildDossier walks it. */
function walkTree(dir: string): { files: { path: string; bytes: number }[]; entries: number; problems: string[] } {
  const files: { path: string; bytes: number }[] = [];
  const problems: string[] = [];
  const counts = new Map<string, number>();
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true });
    } catch {
      problems.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      counts.set(path.split('/')[0]!, (counts.get(path.split('/')[0]!) ?? 0) + 1);
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      const stat = lstatSync(join(dir, path));
      if (stat.isDirectory()) stack.push(path);
      else if (stat.isFile()) files.push({ path, bytes: stat.size });
      else problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
  return { files, entries, problems };
}

function checkGameTree(dir: string): string[] {
  const found: string[] = [];
  const treeDir = join(dir, 'game');
  if (!isDir(treeDir)) {
    return ['dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)'];
  }
  const { files, entries, problems } = walkTree(treeDir);
  found.push(...problems);
  if (entries > CAPS.game_max_files) {
    found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(CAPS.game_max_files)})`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalBytes > CAPS.game_max_bytes) {
    const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
      .map((file) => `game/${file.path} (${fmt(file.bytes)} bytes)`);
    found.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(CAPS.game_max_bytes)}); the largest: ${largest.join(', ')}`);
  }
  const index = files.find((file) => file.path === 'index.html');
  if (index === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  return found;
}

function checkScreenshots(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    return ['dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)'];
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return ['dossier: screenshots/ cannot be read'];
  }
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal it would make. */
function describeRefusals(dir: string): string {
  let found: string[] = [];
  try {
    found = [...checkGameTree(dir), ...checkScreenshots(dir)];
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return 'main.ts: no dossier.json written';
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
  ].join('\n');
}
