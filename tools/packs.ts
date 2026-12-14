/** Node-only helpers: read pack files from disk. The engine itself never touches the file system. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registryFrom, type PackFile } from '../engine/packs.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const PACKS_DIR = join(ROOT, 'packs');

export interface LoadedPack { source: string; path: string; file: PackFile }

/** Every *.json under a packs directory, with sources named by relative path. */
export function readPackDir(dir = PACKS_DIR, prefix = 'packs'): LoadedPack[] {
  const out: LoadedPack[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith('.json')) {
        const source = prefix + '/' + relative(dir, p).split(sep).join('/');
        out.push({ source, path: p, file: JSON.parse(readFileSync(p, 'utf8')) as PackFile });
      }
    }
  };
  walk(dir);
  return out;
}

export function loadRegistry(extraDirs: { dir: string; prefix: string }[] = []) {
  const files = readPackDir();
  for (const e of extraDirs) files.push(...readPackDir(e.dir, e.prefix));
  return registryFrom(files);
}
