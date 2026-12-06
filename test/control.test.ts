import { expect, it } from 'vitest';
import { peer } from './fixtures/control-peer.js';

it('prepares only explicit bus mode and response policy and confirms both by reading back', async () => {
  const { transport, registry } = peer();
  const device = await registry.connect('motor');
  const result = await device.prepare('SR_vFOC');
  expect(result.prepared).toBe(true);
  expect(result).toMatchObject({ enableBefore: { enabled: false }, enableAfter: { enabled: false }, enableChanged: false });
  expect(result.steps).toHaveLength(4);
  expect(transport.writes.map(b => [...b.subarray(2, -1)])).toEqual([
    [0x3a], [0x82, 5], [0x8c, 1, 0], [0, 0x82], [0, 0x8c], [0x3a],
  ]);
  await registry.close();
});

it('requires explicit preparation for enable and keeps position readable while disabled', async () => {
  const { transport, registry } = peer();
  const device = await registry.connect('motor');
  await expect(device.setEnabled(true)).rejects.toThrow('prepare');
  expect(transport.writes).toHaveLength(0);
  expect(await device.readPosition()).toMatchObject({ raw: '0' });
  await device.prepare('SR_vFOC');
  expect(await device.setEnabled(true)).toMatchObject({ enabled: true });
  expect(await device.setEnabled(false)).toMatchObject({ enabled: false });
  expect(await device.readPosition()).toMatchObject({ raw: '0' });
  await registry.close();
});

it('requires confirmed zero, reads it back and invalidates reference on reconnect', async () => {
  const { registry } = peer();
  const device = await registry.connect('motor');
  await device.prepare('SR_vFOC');
  await expect(device.setZero(false)).rejects.toThrow('confirm');
  expect(await device.setZero(true)).toMatchObject({ referenced: true, position: { raw: '0' } });
  expect(device.referenceStatus().referenced).toBe(true);
  await registry.bus('a').recover(1, 50);
  expect(device.referenceStatus().referenced).toBe(false);
  await expect(device.setEnabled(true)).rejects.toThrow('prepare');
  await registry.close();
});

it('reports partial preparation without claiming atomic success', async () => {
  const { registry } = peer(true);
  const device = await registry.connect('motor');
  expect(await device.prepare('SR_CLOSE')).toMatchObject({ prepared: false,
    steps: [expect.objectContaining({ name: 'mode', ok: false })] });
  await registry.close();
});
