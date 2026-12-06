import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('prints exactly one JSON document for results/errors and keeps stderr separate', () => {
  const entry = resolve('dist/direct-cli.js');
  const good = execFileSync(process.execPath, [entry, 'call', 'list_devices'], { encoding: 'utf8' });
  expect(JSON.parse(good)).toMatchObject({ schemaVersion: 1, ok: true });
  expect(good.trim().split('\n')).toHaveLength(1);
  expect(execFileSync(process.execPath, [entry, '--help'], { encoding: 'utf8' })).toContain('mks-servo');
  try { execFileSync(process.execPath, [entry, '--unknown'], { encoding: 'utf8', stdio: 'pipe' }); throw new Error('Expected failure'); }
  catch (cause) {
    expect(cause).toMatchObject({ status: 2 });
    expect(JSON.parse((cause as { stdout: string }).stdout)).toMatchObject({ ok: false, error: { code: 'input' } });
  }
});

it('handles SIGINT/SIGTERM during delays through the same cross-platform signal handlers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'servo-signal-'));
  const path = join(dir, 'plan.json');
  writeFileSync(path, JSON.stringify({ schemaVersion: 1, timeoutMs: 10000, steps: [
    { id: 'wait', delayMs: 9000 }, { id: 'later', operation: 'list_devices', args: {} },
  ] }));
  try {
    for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]] as const) {
      // process.emit exercises identical handlers on Windows, where OS kill is forceful.
      const source = `setTimeout(()=>process.emit('${signal}'),700); process.argv=['node','cli','run',${JSON.stringify(path)}]; await import(${JSON.stringify(new URL('../dist/direct-cli.js', import.meta.url).href)});`;
      const child = spawn(process.execPath, ['--input-type=module', '-e', source], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      child.stdout.on('data', b => { out += b; }); child.stderr.on('data', b => { err += b; });
      const exit = await new Promise<number | null>((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
      expect(exit, err).toBe(code);
      const result = JSON.parse(out);
      expect(result.result.steps[1]).toMatchObject({ status: 'skipped', executionState: 'not_sent' });
      expect(result.ok).toBe(false);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
