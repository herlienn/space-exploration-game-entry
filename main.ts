// Starlight Survey — the hand-in (Node 22, standard library only). The game
// is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library and no
// network request). This program copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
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
  console.error(describeRefusals(out, caps, err));
  process.exitCode = 1;
}

// ---- why buildDossier refused, in plain lines ----

/** One directory listing, or a note naming why it cannot be read. */
function readDir(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/**
 * Every refusal buildDossier would make of the entry in `dir`, one line
 * each: a cap with the path over it and what was measured, or another rule a
 * file breaks. buildDossier itself stops at the first; this walks the whole
 * entry so one run names them all.
 */
function describeRefusals(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const isDir = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };

  // game/: every file and directory, their sizes summed, paths measured.
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    let entries = 0;
    let totalBytes = 0;
    const queue = [''];
    const topCounts = new Map<string, number>();
    while (queue.length > 0) {
      const rel = queue.pop()!;
      const shown = rel === '' ? 'game/' : `game/${rel}/`;
      for (const e of readDir(rel === '' ? gameDir : join(gameDir, rel), shown, found)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max 1,000)`);
        entries++;
        const top = path.split('/')[0]!;
        topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) queue.push(path);
        else if (st.isFile()) totalBytes += st.size;
        else found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
    if (entries > 993) {
      const most = [...topCounts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, n]) => `game/${top}/ (${fmt(n)})`);
      found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max 993)${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    if (totalBytes > 50331648) found.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max 50,331,648)`);
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${fmt(lstatSync(indexPath).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain files, names in order, each a PNG or JPEG under the cap.
  const shotsDir = join(dir, 'screenshots');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max 4): ${shots.join(', ')}`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > Math.min(262144, DOSSIER_MAX_BYTES)) found.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(Math.min(262144, DOSSIER_MAX_BYTES))})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
