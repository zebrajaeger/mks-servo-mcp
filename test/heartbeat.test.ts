import { afterEach, expect, it, vi } from 'vitest';
import { DeviceRegistry, parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

afterEach(() => vi.useRealTimers());
function fixture() {
  const transport = new MemoryTransport();
  let answer = true;
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes); if (!answer) return;
    const body = Buffer.from([0xfb, bytes[1]!, bytes[2]!, 1]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  const registry = new DeviceRegistry(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 10 } },
    devices: { a: { bus: 'a', address: 1 }, b: { bus: 'a', address: 2 } } }), () => transport);
  return { registry, transport, fail: () => { answer = false; } };
}
it('does not configure implicitly and validates managed time budget before sending', async () => {
  const { registry, transport } = fixture();
  expect(transport.writes).toEqual([]);
  await expect(registry.configureHeartbeat('a', 'managed', 50, 40, true)).rejects.toThrow(/budget/i);
  await expect(registry.configureHeartbeat('a', 'managed', 100, 20, false)).rejects.toThrow(/confirm/i);
  expect(transport.writes).toEqual([]); await registry.close();
});
it('encodes device-only and explicit disabled modes without starting host timers', async () => {
  vi.useFakeTimers(); const { registry, transport } = fixture();
  try {
    expect(await registry.configureHeartbeat('a', 'device_only', 1000, undefined, true)).toMatchObject({ mode: 'device_only' });
    expect(transport.writes[0]!.toString('hex')).toBe('fa0198000003e87e');
    await vi.advanceTimersByTimeAsync(2000); expect(transport.writes).toHaveLength(1);
    await registry.configureHeartbeat('a', 'disabled', 0, undefined, true);
    expect(transport.writes[1]!.subarray(3, -1)).toEqual(Buffer.alloc(4));
  } finally { await registry.close(); }
});
it('manages two devices via normal reads, faults without reconnecting and frees all timers without device writes', async () => {
  vi.useFakeTimers(); const { registry, transport, fail } = fixture();
  await registry.configureHeartbeat('a', 'managed', 100, 20, true);
  await registry.configureHeartbeat('b', 'managed', 100, 20, true);
  await vi.advanceTimersByTimeAsync(20);
  expect(transport.writes.filter(b => b[2] === 0x3a).map(b => b[1])).toEqual([1, 2]);
  fail(); await vi.advanceTimersByTimeAsync(40);
  expect(registry.heartbeatStatus('a')).toMatchObject({ state: 'fault' });
  expect(registry.heartbeatStatus('b')).toMatchObject({ state: 'fault' });
  const writes = transport.writes.length;
  await registry.close(); await vi.advanceTimersByTimeAsync(500);
  expect(transport.writes).toHaveLength(writes);
  expect(transport.writes.filter(b => b[2] === 0x98)).toHaveLength(2);
  expect(vi.getTimerCount()).toBe(0);
});
it('does not silently resume a failed heartbeat after explicit bus recovery', async () => {
  vi.useFakeTimers(); const { registry, transport, fail } = fixture();
  await registry.configureHeartbeat('a', 'managed', 100, 20, true);
  fail(); await vi.advanceTimersByTimeAsync(35);
  expect(registry.heartbeatStatus('a')).toMatchObject({ state: 'fault' });
  const recovering = registry.bus('a').recover(1, 100);
  await vi.advanceTimersByTimeAsync(1); await recovering;
  const count = transport.writes.length;
  await vi.advanceTimersByTimeAsync(100);
  expect(transport.writes).toHaveLength(count);
  await registry.close();
});
