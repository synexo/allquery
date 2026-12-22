import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('loading the systems', () => {
  it('the playtest script loads the tools and every system with no import cycle left half done', () => {
    const r = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/playtest.ts', '--only', 'none', '--turns', '1', '--out', mkdtempSync(join(tmpdir(), 'imports-'))], { encoding: 'utf8' });
    expect(r.stderr).not.toMatch(/before initialization/);
    expect(r.status).toBe(0);
  }, 120000);
});
