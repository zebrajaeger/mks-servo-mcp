import { expect, it } from 'vitest';
import { peer } from './fixtures/control-peer.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';

it('sends explicit stops without enable changes or lifecycle motor commands', async () => {
  const { registry, transport } = peer();
  const device = await registry.connect('motor');
  await device.prepare('SR_vFOC');
  const before = transport.writes.length;
  expect(await device.stop('decelerate', 4)).toMatchObject({ state: 'accepted' });
  expect(await device.stop('immediate')).toMatchObject({ state: 'accepted' });
  expect(transport.writes.slice(before).map(b => [...b.subarray(2, -1)])).toEqual([
    [0xf4, 0, 0, 4, 0, 0, 0, 0], [0xf7],
  ]);
  await registry.close();
  expect(transport.writes).toHaveLength(before + 2);
  await expect(device.stop('immediate')).rejects.toThrow();
});

it('prioritizes stop over unsent normal work without interrupting an active exchange', async () => {
  const transport = new MemoryTransport(), bus = new Bus(transport);
  await bus.open();
  const a = bus.request(1, 0x3a), b = bus.request(1, 0x3a);
  const stop = bus.request(1, 0xf7, Buffer.alloc(0), 0xf7, undefined, true);
  for (let i = 0; i < 10; i++) await Promise.resolve();
  transport.receive(Buffer.from([0xfb, 1, 0x3a, 0, 0x36])); await a;
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(transport.writes.map(b => b[2])).toEqual([0x3a, 0xf7]);
  transport.receive(Buffer.from([0xfb, 1, 0xf7, 1, 0xf4])); await stop;
  for (let i = 0; i < 10; i++) await Promise.resolve();
  transport.receive(Buffer.from([0xfb, 1, 0x3a, 0, 0x36])); await b;
  await bus.close();
});
