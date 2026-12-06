import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { initializeCli, npm } from './helpers.js';
import { execFileSync } from 'node:child_process';

test('tarball contains only runtime files and starts with production dependencies', async () => {
  const temporary = mkdtempSync(join(tmpdir(), 'mks-servo-package-'));
  try {
    const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temporary])) as {
      filename: string; files: { path: string }[];
    }[];
    if (!packed) throw new Error('npm pack returned no package');
    const files = packed.files.map((file) => file.path).sort();
    expect(files).toEqual(['README.md', 'README_de.md', 'dist/cli.js', 'dist/device/diagnostics.js',
      'dist/device/motion.js', 'dist/device/parameters.js', 'dist/device/registry.js', 'dist/device/servo.js',
      'dist/mcp/server.js', 'dist/protocol/codec.js', 'dist/protocol/parser.js',
      'dist/transport/bus.js', 'dist/transport/memory.js', 'dist/transport/serial.js',
      'dist/transport/types.js', 'package.json', 'dist/direct-cli.js',
      'dist/application/cancellation.js', 'dist/application/lifecycle.js', 'dist/application/operations.js', 'dist/application/outcome.js',
      'dist/cli/direct.js', 'dist/cli/plan.js', 'dist/cli/runner.js'].sort());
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
    expect(manifest.bin).toEqual({ 'mks-servo-mcp': 'dist/cli.js', 'mks-servo': 'dist/direct-cli.js' });
    expect(existsSync(join(destination, 'node_modules', 'typescript'))).toBe(false);
    expect(existsSync(join(destination, 'node_modules', 'vitest'))).toBe(false);
    expect(readdirSync(packageRoot)).not.toContain('src');
    const entry = resolve(packageRoot, manifest.bin['mks-servo-mcp']!);
    expect(readFileSync(entry, 'utf8').startsWith('#!/usr/bin/env node\n')).toBe(true);
    await initializeCli(entry, destination);
    // Test-owned Node loader replaces serialport before the packed CLI imports it.
    // No production CLI flag/environment variable can activate this peer.
    const preload = join(temporary, 'serial-peer.mjs');
    const configuration = join(temporary, 'devices.json');
    writeFileSync(configuration, JSON.stringify({ buses: { a: { port: 'test-only', baudRate: 38400 } },
      devices: { motor: { bus: 'a', address: 1 } } }));
    const peerSource = `import {EventEmitter} from 'node:events';
      export class SerialPort extends EventEmitter {
        isOpen=false; constructor(){super();}
        open(cb){this.isOpen=true;cb();} close(cb){this.isOpen=false;cb();}
        drain(cb){cb();} write(bytes,cb){cb();
          if(bytes[2]!==49)throw new Error('Unexpected non-position command');
          const b=Buffer.from([251,1,49,0,0,0,0,64,0]);
          const sum=[...b].reduce((a,v)=>(a+v)&255,0);
          queueMicrotask(()=>this.emit('data',Buffer.concat([b,Buffer.from([sum])])));
        }
      }`;
    writeFileSync(preload, `import {registerHooks} from 'node:module';
      registerHooks({resolve(specifier,context,next){
        if(specifier==='serialport')return {url:${JSON.stringify('data:text/javascript,' + encodeURIComponent(peerSource))},shortCircuit:true};
        return next(specifier,context);
       }});`);
    const direct = resolve(packageRoot, manifest.bin['mks-servo']!);
    const call = (args: string[]) => JSON.parse(execFileSync(process.execPath,
      ['--import', pathToFileURL(preload).href, direct, ...args], { cwd: destination, encoding: 'utf8' }));
    expect(call(['operations']).result.operations).toHaveLength(24);
    expect(call(['--config', configuration, 'call', 'get_position', '--args', '{"device":"motor"}']).result).toMatchObject({ raw: '16384' });
    const plan = join(temporary, 'plan.json');
    writeFileSync(plan, JSON.stringify({ schemaVersion: 1, timeoutMs: 1000, steps: [
      { id: 'position', operation: 'get_position', args: { device: 'motor' } },
    ] }));
    expect(call(['--config', configuration, 'validate', plan]).result.valid).toBe(true);
    expect(call(['--config', configuration, 'run', plan]).result.steps[0].result.raw).toBe('16384');
    const client = new Client({ name: 'packed-device-test', version: '1' });
    const transport = new StdioClientTransport({ command: process.execPath,
      args: ['--import', pathToFileURL(preload).href, entry, '--config', configuration], cwd: destination, stderr: 'pipe' });
    try {
      await client.connect(transport);
      expect((await client.listTools()).tools).toHaveLength(24);
      expect((await client.callTool({ name: 'get_position', arguments: { device: 'motor' } })).structuredContent)
        .toMatchObject({ raw: '16384', degrees: 360 });
      expect((await client.callTool({ name: 'get_position', arguments: { device: 'missing' } })).structuredContent)
        .toMatchObject({ error: { code: 'unknown_device', executionState: 'not_sent' } });
    } finally { await client.close(); }
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
