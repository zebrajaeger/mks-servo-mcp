import { expect, it, vi } from 'vitest';
import { runCli } from '../src/cli/direct.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum } from '../src/protocol/codec.js';

it('provides help, all operation schemas and JSON single calls without hardware', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  expect((await runCli(['--help'], { factory })).text).toContain('mks-servo');
  const operations = await runCli(['operations'], { factory });
  expect(operations.exitCode).toBe(0);
  expect(JSON.parse(operations.text).result.operations).toHaveLength(24);
  const list = await runCli(['call', 'list_devices'], { factory });
  expect(JSON.parse(list.text)).toMatchObject({ schemaVersion: 1, command: 'call', ok: true, result: { devices: [] } });
  expect(factory).not.toHaveBeenCalled();
});

it('preserves communication causes inside partial write outcomes and closes the session', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'servo-cli-'));
  const config = join(dir, 'config.json');
  await writeFile(config, JSON.stringify({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } }, devices: { m: { bus: 'a', address: 1 } } }));
  const transport = new MemoryTransport();
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes); if (bytes[2] === 0) return;
    const body = Buffer.from([0xfb, 1, bytes[2]!, 1]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  try {
    const result = await runCli(['--config', config, 'call', 'write_parameter', '--args', '{"device":"m","name":"screen_off","value":true}'], { factory: () => transport });
    expect(result.exitCode).toBe(4);
    expect(JSON.parse(result.text)).toMatchObject({ result: { acknowledged: true, verified: false } });
    expect(transport.isOpen).toBe(false);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

it('returns JSON input errors and never constructs a transport for invalid calls', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  for (const args of [['--bad'], ['call', 'list_devices', 'extra'], ['call', 'list_devices', '--args', '[]'],
    ['call', 'missing'], ['--config', 'missing-config.json', 'operations'],
    ['call', 'configure_heartbeat', '--args', '{"device":"m","mode":"managed","timeoutMs":1000,"intervalMs":100,"confirm":true}']]) {
    const result = await runCli(args, { factory });
    expect(result.exitCode, args.join(' ')).toBe(2);
    expect(JSON.parse(result.text)).toMatchObject({ schemaVersion: 1, ok: false });
  }
  expect(factory).not.toHaveBeenCalled();
});

it('validates files and enforces the byte limit before constructing ports', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'servo-plan-'));
  const path = join(dir, 'plan.json'); const factory = vi.fn(() => new MemoryTransport());
  try {
    await writeFile(path, JSON.stringify({ schemaVersion: 1, timeoutMs: 100, steps: [{ id: 'list', operation: 'list_devices', args: {} }] }));
    expect((await runCli(['validate', path], { factory })).exitCode).toBe(0);
    const executed = await runCli(['run', path], { factory });
    expect(executed.exitCode).toBe(0);
    expect(JSON.parse(executed.text).result.steps[0]).toMatchObject({ status: 'completed' });
    await writeFile(path, ' '.repeat(1048577));
    expect((await runCli(['validate', path], { factory })).exitCode).toBe(2);
    expect(factory).not.toHaveBeenCalled();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

it('maps lifecycle failures to code 4 instead of losing the operation result', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'servo-close-')); const path = join(dir, 'config.json');
  await writeFile(path, JSON.stringify({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } }, devices: { m: { bus: 'a', address: 1 } } }));
  const transport = new MemoryTransport(); vi.spyOn(transport, 'close').mockRejectedValue(new Error('close failed'));
  try {
    const result = await runCli(['--config', path, 'call', 'get_position', '--args', '{"device":"m"}'], { factory: () => transport });
    expect(result.exitCode).toBe(4);
    expect(JSON.parse(result.text)).toMatchObject({ error: { code: 'lifecycle' } });
  } finally { await rm(dir, { recursive: true, force: true }); }
});
