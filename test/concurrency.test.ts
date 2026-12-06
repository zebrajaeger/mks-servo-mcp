import { expect, it } from 'vitest';
import { peer } from './fixtures/control-peer.js';

it('orders concurrent preparation and enable as complete device operations', async () => {
  const { registry, transport } = peer();
  const servo = await registry.connect('motor');
  const preparation = servo.prepare('SR_vFOC');
  const enable = servo.setEnabled(true);
  expect(await preparation).toMatchObject({ prepared: true });
  expect(await enable).toMatchObject({ enabled: true });
  expect(transport.writes.map(b => b[2])).toEqual([0x3a, 0x82, 0x8c, 0, 0, 0x3a, 0xf3, 0x3a]);
  await registry.close();
});
