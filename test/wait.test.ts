import { expect, it, vi } from 'vitest';
import { peer } from './fixtures/control-peer.js';
import { checksum } from '../src/protocol/codec.js';

it('observes stopped position with tolerance; supports abort and replacement without stop writes', async () => {
  vi.useFakeTimers();
  try {
    const { registry, transport } = peer();
    const device = await registry.connect('motor');
    await device.prepare('SR_vFOC'); await device.setEnabled(true); await device.setZero(true);
    const complete = device.move('absolute', 0, 1, 1, { timeoutMs: 200, toleranceDegrees: 0 });
    await vi.runAllTimersAsync();
    expect(await complete).toMatchObject({ state: 'completed' });
    const outside = device.move('absolute', 10, 1, 1, { timeoutMs: 200, toleranceDegrees: 0 });
    await vi.runAllTimersAsync();
    expect(await outside).toMatchObject({ state: 'unknown', reason: 'deadline', observedDegrees: 0 });
    const controller = new AbortController();
    const cancelled = device.move('absolute', 10, 1, 1, { timeoutMs: 1000, toleranceDegrees: 0 }, controller.signal);
    await vi.advanceTimersByTimeAsync(1); controller.abort();
    await vi.runAllTimersAsync();
    expect(await cancelled).toMatchObject({ state: 'unknown', reason: 'cancelled' });
    const old = device.move('absolute', 10, 1, 1, { timeoutMs: 1000, toleranceDegrees: 0 });
    await vi.advanceTimersByTimeAsync(1);
    // A different device's read shares the bus without owning the observation.
    const originalWrite = vi.mocked(transport.write).getMockImplementation()!;
    vi.mocked(transport.write).mockImplementation(async bytes => {
      if (bytes[1] !== 2) return originalWrite(bytes);
      const body = Buffer.from([0xfb, 2, 0x31, 0, 0, 0, 0, 0, 0]);
      transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])]));
    });
    const other = registry.bus('a').request(2, 0x31);
    expect((await other).payload).toHaveLength(6);
    expect(await device.move('relative', 1, 1, 1)).toMatchObject({ state: 'accepted' });
    await vi.runAllTimersAsync();
    expect(await old).toMatchObject({ state: 'unknown', reason: 'superseded' });
    expect(transport.writes.some(b => b[2] === 0xf7)).toBe(false);
    await registry.close();
  } finally { vi.useRealTimers(); }
});

it('ends observation at its own deadline even when a poll response is lost', async () => {
  vi.useFakeTimers();
  try {
    const { registry, transport } = peer();
    const device = await registry.connect('motor');
    await device.prepare('SR_vFOC'); await device.setEnabled(true); await device.setZero(true);
    const original = vi.mocked(transport.write).getMockImplementation()!;
    vi.mocked(transport.write).mockImplementation(async bytes => {
      if (bytes[2] !== 0xf1) return original(bytes);
    });
    let result: unknown;
    const pending = device.move('absolute', 1, 1, 1, { timeoutMs: 20, toleranceDegrees: 0 }).then(value => { result = value; });
    await vi.advanceTimersByTimeAsync(21);
    expect(result).toMatchObject({ state: 'unknown', reason: 'deadline' });
    await vi.runAllTimersAsync(); await pending;
    await registry.close();
  } finally { vi.useRealTimers(); }
});
