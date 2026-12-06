import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('refuses hardware test without explicit approval and device selection before constructing transport', () => {
  const result = spawnSync(process.execPath, ['scripts/hardware-read.mjs'], { encoding: 'utf8' });
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('Requires --port');
  const source = readFileSync('scripts/hardware-read.mjs', 'utf8');
  expect(source.indexOf("if (!values['approve-read-only']")).toBeLessThan(source.indexOf('new SerialTransport'));
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(manifest.scripts.test).not.toContain('hardware');
  expect(manifest.scripts['test:package']).not.toContain('hardware');
  const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
  expect(workflow).not.toContain('test:hardware');
});

it('refuses motion acceptance without specific approval and numeric limits', () => {
  const result = spawnSync(process.execPath, ['scripts/hardware-motion.mjs'], { encoding: 'utf8' });
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('Requires explicit port/address');
  const source = readFileSync('scripts/hardware-motion.mjs', 'utf8');
  expect(source.indexOf("if (!values['approve-motion-and-configuration']")).toBeLessThan(source.indexOf('new DeviceRegistry'));
});
