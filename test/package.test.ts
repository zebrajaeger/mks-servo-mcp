import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { initializeCli, npm } from './helpers.js';

test('tarball contains only runtime files and starts with production dependencies', async () => {
  const temporary = mkdtempSync(join(tmpdir(), 'mks-servo-package-'));
  try {
    const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temporary])) as {
      filename: string; files: { path: string }[];
    }[];
    if (!packed) throw new Error('npm pack returned no package');
    const files = packed.files.map((file) => file.path).sort();
    expect(files).toEqual(['README.md', 'README_de.md', 'dist/cli.js', 'dist/device/diagnostics.js', 'dist/device/servo.js',
      'dist/mcp/server.js', 'dist/protocol/codec.js', 'dist/protocol/parser.js',
      'dist/transport/bus.js', 'dist/transport/memory.js', 'dist/transport/serial.js',
      'dist/transport/types.js', 'package.json']);
    const destination = join(temporary, 'consumer');
    mkdirSync(destination);
    npm(['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund',
      '--package-lock=false', join(temporary, packed.filename)], destination);
    const packageRoot = join(destination, 'node_modules', 'mks-servo-mcp');
    const manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
      bin: Record<string, string>; engines: { node: string }; type: string;
    };
    expect(manifest.type).toBe('module');
    expect(manifest.engines.node).toBe('>=24');
    expect(manifest.bin).toEqual({ 'mks-servo-mcp': 'dist/cli.js' });
    expect(existsSync(join(destination, 'node_modules', 'typescript'))).toBe(false);
    expect(existsSync(join(destination, 'node_modules', 'vitest'))).toBe(false);
    expect(readdirSync(packageRoot)).not.toContain('src');
    const entry = resolve(packageRoot, manifest.bin['mks-servo-mcp']!);
    expect(readFileSync(entry, 'utf8').startsWith('#!/usr/bin/env node\n')).toBe(true);
    await initializeCli(entry, destination);
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
