import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SERVER = path.resolve(process.cwd());
const MIDDLEWARE = path.join(SERVER, 'src/shared/middleware');

/**
 * The bundler in the test runner rewrites named imports, so a name the installed
 * package does not export arrives as `undefined` and only explodes when that
 * branch runs. Node itself refuses the module at link time, which is exactly what
 * happens at boot. So every middleware file, and the app that mounts them, is
 * imported here by plain node in a child process.
 */
describe('middleware imports', () => {
  it('loads every middleware file, and the app, under plain node', () => {
    const files = readdirSync(MIDDLEWARE).filter((name) => name.endsWith('.js'));

    expect(files.length).toBeGreaterThan(3);

    const script = `
      const fs = await import('node:fs');
      const path = await import('node:path');
      const dir = path.resolve('src/shared/middleware');
      for (const name of fs.readdirSync(dir)) {
        if (name.endsWith('.js')) await import(path.join(dir, name));
      }
      await import('./src/app.js');
      console.log('loaded');
    `;

    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: SERVER,
      env: { ...process.env, NODE_ENV: 'test' },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    expect(output).toContain('loaded');
  }, 30_000);
});
