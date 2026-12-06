import { expect, it, vi } from 'vitest';
import { peer } from './fixtures/control-peer.js';
import { createApplication } from '../src/application/operations.js';
import { runPlan } from '../src/cli/runner.js';
import { parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

it('keeps a single prepared session through explicit enable, zero and absolute motion', async () => {
  const { transport } = peer();
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } }, devices: { m: { bus: 'a', address: 1 } } }), () => transport);
  const opens = vi.spyOn(transport, 'open');
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 2000, steps: [
    { id: 'prepare', operation: 'prepare_device', args: { device: 'm', mode: 'SR_CLOSE' } },
    { id: 'enable', operation: 'set_enabled', args: { device: 'm', enabled: true } },
    { id: 'zero', operation: 'set_zero', args: { device: 'm', confirm: true } },
    { id: 'move', operation: 'move_absolute', args: { device: 'm', positionDegrees: 1, speedRpm: 5, acceleration: 4 } },
  ] }, app);
  expect(result.exitCode).toBe(0); expect(result.steps).toHaveLength(4);
  expect(opens).toHaveBeenCalledTimes(1); expect(transport.isOpen).toBe(false);
  expect(transport.writes.filter(b => b[2] === 0xf5)).toHaveLength(1);
});

it('aborts after a sent write without sending its readback or a later step', async () => {
  const transport = new MemoryTransport();
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes);
    await new Promise(resolve => setTimeout(resolve, 25));
    const body = Buffer.from([0xfb, 1, bytes[2]!, 1]);
    transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])]));
  });
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 100 } }, devices: { m: { bus: 'a', address: 1 } } }), () => transport);
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 10, steps: [
    { id: 'write', operation: 'write_parameter', args: { device: 'm', name: 'screen_off', value: true } },
    { id: 'after', operation: 'get_position', args: { device: 'm' } },
  ] }, app);
  expect(result.exitCode).toBe(3);
  expect(transport.writes.map(b => b[2])).toEqual([0x87]);
  expect(result.steps[0]).toMatchObject({ executionState: 'accepted', result: { acknowledged: true, verified: false } });
  expect(result.steps[1]).toMatchObject({ status: 'skipped' });
});

it('cancels delay promptly on signals and stops heartbeat timers without device changes', async () => {
  const controller = new AbortController();
  const { transport } = peer();
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } }, devices: { m: { bus: 'a', address: 1 } } }), () => transport);
  const task = runPlan({ schemaVersion: 1, timeoutMs: 1000, steps: [
    { id: 'heartbeat', operation: 'configure_heartbeat', args: { device: 'm', mode: 'managed', timeoutMs: 100, intervalMs: 10, confirm: true } },
    { id: 'delay', delayMs: 900 },
    { id: 'later', operation: 'list_devices', args: {} },
  ] }, app, { signal: controller.signal });
  setTimeout(() => controller.abort('SIGINT'), 40);
  expect((await task).exitCode).toBe(130);
  const count = transport.writes.length;
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(transport.writes).toHaveLength(count);
  expect(transport.writes.filter(b => b[2] === 0x98)).toHaveLength(1);
  expect(transport.isOpen).toBe(false);
});

it('prevalidates the entire plan and marks subsequent steps skipped after runtime failure', async () => {
  const transport = new MemoryTransport(); const factory = vi.fn(() => transport);
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } }, devices: { m: { bus: 'a', address: 1 } } }), factory);
  await expect(runPlan({ schemaVersion: 1, timeoutMs: 50, steps: [
    { id: 'valid', operation: 'get_position', args: { device: 'm' } },
    { id: 'invalid', operation: 'missing', args: {} },
  ] }, app)).rejects.toThrow();
  expect(factory).not.toHaveBeenCalled();
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 100, steps: [
    { id: 'failure', operation: 'get_position', args: { device: 'm' } },
    { id: 'later', operation: 'list_devices', args: {} },
  ] }, app);
  expect(result.exitCode).toBe(4);
  expect(result.steps[1]).toMatchObject({ id: 'later', status: 'skipped', executionState: 'not_sent' });
  expect(transport.writes).toHaveLength(1);
});

it('uses a monotonic clock and refuses to catch up a late step', async () => {
  let time = 0;
  const app = createApplication();
  const execute = vi.spyOn(app, 'execute');
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 1000, steps: [
    { id: 'long', delayMs: 500 },
    { id: 'late', operation: 'list_devices', args: {}, atMs: 100, maxLatenessMs: 50 },
  ] }, app, { now: () => time, sleep: async ms => { time += ms; } });
  expect(result.exitCode).toBe(3);
  expect(result.steps[1]).toMatchObject({ status: 'failed', latenessMs: 400, executionState: 'not_sent' });
  expect(execute).not.toHaveBeenCalled();
});

it('uses only monotonic offsets despite wall-clock changes and records relative timing', async () => {
  let time = 0;
  const app = createApplication();
  const date = vi.spyOn(Date, 'now').mockImplementation(() => 999999 - time * 100);
  try {
    const result = await runPlan({ schemaVersion: 1, timeoutMs: 1000, steps: [
      { id: 'wait', delayMs: 20 }, { id: 'read', operation: 'list_devices', args: {}, atMs: 100, maxLatenessMs: 0 },
    ] }, app, { now: () => time, sleep: async ms => { time += ms; } });
    expect(result.exitCode).toBe(0);
    expect(result.steps[1]).toMatchObject({ startedMs: 100, endedMs: 100, latenessMs: 0 });
  } finally { date.mockRestore(); }
});

it('preserves stable aliases and runtime address changes within a plan', async () => {
  const transport = new MemoryTransport(); let address = 1;
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes); const code = bytes[2]!;
    if (code === 0x8b) address = bytes[3]!;
    else expect(bytes[1]).toBe(address);
    const body = Buffer.from([0xfb, bytes[1]!, code, ...(code === 0x31 ? [0, 0, 0, 0, 0, 0] : [1])]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  const config = parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } }, devices: { m: { bus: 'a', address: 1 } } });
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 1000, steps: [
    { id: 'change', operation: 'change_address', args: { device: 'm', address: 2, confirm: true } },
    { id: 'read', operation: 'get_position', args: { device: 'm' } },
  ] }, createApplication(config, () => transport));
  expect(result.exitCode).toBe(0); expect(transport.writes.at(-1)?.[1]).toBe(2);
  expect(config.devices.m!.address).toBe(1);
});

it('fails fast for acknowledged but unverified writes and diagnostic partial errors', async () => {
  for (const partial of [{ acknowledged: true, verified: false }, { speed: { ok: false, error: 'unsupported' } }]) {
    const app = createApplication(); vi.spyOn(app, 'execute').mockResolvedValue(partial);
    const result = await runPlan({ schemaVersion: 1, timeoutMs: 1000, steps: [
      { id: 'failure', operation: 'list_devices', args: {} }, { id: 'later', operation: 'list_devices', args: {} },
    ] }, app);
    expect(result.exitCode).toBe(3); expect(result.steps[1]?.status).toBe('skipped');
    expect(app.execute).toHaveBeenCalledTimes(1);
  }
});

it('bounds close even when a transport never resolves', async () => {
  vi.useFakeTimers();
  const app = createApplication(); vi.spyOn(app, 'close').mockImplementation(() => new Promise(() => {}));
  const task = runPlan({ schemaVersion: 1, timeoutMs: 100, steps: [{ id: 'list', operation: 'list_devices', args: {} }] }, app);
  try { await vi.advanceTimersByTimeAsync(2001); expect((await task).exitCode).toBe(4); }
  finally { vi.useRealTimers(); }
});

it('expires before the first send and preserves no-send state on a pre-aborted signal', async () => {
  const app = createApplication(); const execute = vi.spyOn(app, 'execute');
  const controller = new AbortController(); controller.abort('SIGTERM');
  const result = await runPlan({ schemaVersion: 1, timeoutMs: 100, steps: [{ id: 'list', operation: 'list_devices', args: {} }] }, app, { signal: controller.signal });
  expect(result.exitCode).toBe(143); expect(execute).not.toHaveBeenCalled();
  expect(result.steps[0]?.executionState).toBe('not_sent');
});

it('stops observation on cancellation without a stop or disable telegram', async () => {
  const { transport } = peer();
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 50 } }, devices: { m: { bus: 'a', address: 1 } } }), () => transport);
  const controller = new AbortController();
  const task = runPlan({ schemaVersion: 1, timeoutMs: 2000, steps: [
    { id: 'prepare', operation: 'prepare_device', args: { device: 'm', mode: 'SR_CLOSE' } },
    { id: 'enable', operation: 'set_enabled', args: { device: 'm', enabled: true } },
    { id: 'move', operation: 'move_relative', args: { device: 'm', deltaDegrees: 90, speedRpm: 5, acceleration: 4, wait: { timeoutMs: 1000, toleranceDegrees: 1 } } },
    { id: 'stop', operation: 'stop', args: { device: 'm', mode: 'immediate' } },
  ] }, app, { signal: controller.signal });
  setTimeout(() => controller.abort('SIGINT'), 40);
  const result = await task;
  expect(result.exitCode).toBe(130); expect(result.steps[3]?.status).toBe('skipped');
  expect(transport.writes.filter(b => b[2] === 0xf7)).toHaveLength(0);
  expect(transport.writes.filter(b => b[2] === 0xf3 && b[3] === 0)).toHaveLength(0);
});
