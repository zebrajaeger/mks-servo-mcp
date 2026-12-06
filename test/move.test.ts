import { expect, it, vi } from 'vitest';
import { peer } from './fixtures/control-peer.js';
import { checksum } from '../src/protocol/codec.js';

it('requires preparation, enable and absolute reference; returns acceptance not completion', async () => {
  const { registry, transport } = peer();
  const device = await registry.connect('motor');
  await expect(device.move('absolute', 1, 10, 2)).rejects.toThrow('prepare');
  await device.prepare('SR_vFOC');
  await expect(device.move('relative', 1, 10, 2)).rejects.toThrow('enabled');
  await device.setEnabled(true);
  await expect(device.move('absolute', 1, 10, 2)).rejects.toThrow('set_zero');
  await device.setZero(true);
  expect(await device.move('absolute', 0.1, 10, 2)).toMatchObject({ state: 'accepted', raw: 5 });
  expect([...transport.writes.at(-1)!.subarray(2, -1)]).toEqual([0xf5, 0, 10, 2, 0, 0, 0, 5]);
  expect(await device.move('relative', -360, 10, 2)).toMatchObject({ state: 'accepted', raw: -16384 });
  await registry.close();
});

it('distinguishes rejection, limit and unknown response loss with no retry', async () => {
  vi.useFakeTimers();
  try {
    const { registry, transport } = peer();
    const device = await registry.connect('motor');
    await device.prepare('SR_vFOC'); await device.setEnabled(true);
    const original = vi.mocked(transport.write).getMockImplementation()!;
    for (const status of [0, 3, 5]) {
      vi.mocked(transport.write).mockImplementation(async bytes => {
        if (bytes[2] !== 0xf4) return original(bytes);
        const body = Buffer.from([0xfb, 1, 0xf4, status]);
        queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
      });
      expect((await device.move('relative', 1, 1, 1)).state).toBe(status === 0 ? 'rejected' : status === 3 ? 'limit_reached' : 'unknown');
    }
    vi.mocked(transport.write).mockImplementation(async bytes => {
      if (bytes[2] !== 0xf4) return original(bytes);
    });
    const pending = device.move('relative', 1, 1, 1);
    await vi.runAllTimersAsync();
    expect(await pending).toMatchObject({ state: 'unknown' });
    await registry.close();
  } finally { vi.useRealTimers(); }
});
