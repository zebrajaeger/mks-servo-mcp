import { beforeAll, expect, test } from 'vitest';
import { resolve } from 'node:path';
import { initializeCli, npm, runCli } from './helpers.js';

const entry = resolve('dist/cli.js');
beforeAll(() => { npm(['run', 'build']); });

test('stdio initialization keeps diagnostics out of the protocol stream', async () => {
  await initializeCli(entry);
});

test('EOF closes the server successfully', async () => {
  const result = await runCli(entry);
  expect(result).toMatchObject({ code: 0, signal: null, stdout: '' });
  expect(result.stderr).toContain('MCP server ready');
});

test('explicit help succeeds without starting MCP', async () => {
  const result = await runCli(entry, ['--help']);
  expect(result).toMatchObject({ code: 0, stderr: '' });
  expect(result.stdout).toContain('Usage: mks-servo-mcp');
});

test('unknown arguments fail clearly on stderr only', async () => {
  const result = await runCli(entry, ['--unknown']);
  expect(result).toMatchObject({ code: 1, stdout: '' });
  expect(result.stderr).toContain('Unknown argument: --unknown');
});
