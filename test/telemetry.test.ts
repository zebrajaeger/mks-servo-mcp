import { expect, it } from 'vitest';
import { ServoDevice } from '../src/device/servo.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

it('reads states, modes and raw versions without writes; preserves unknown values', async () => {
  const transport = new MemoryTransport(), bus = new Bus(transport);
  await bus.open();
  const device = new ServoDevice(bus, { alias: 'a', port: 'fake', address: 1, baudRate: 38400 });
  async function answer<T>(pending: Promise<T>, code: number, payload: number[]): Promise<T> {
    for (let i = 0; i < 10; i++) await Promise.resolve();
    const body = Buffer.from([0xfb, 1, code, ...payload]);
    transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])]));
    return pending;
  }
  expect(await answer(device.readEnable(), 0x3a, [0])).toMatchObject({ raw: 0, enabled: false });
  expect(await answer(device.readEnable(), 0x3a, [1])).toMatchObject({ raw: 1, enabled: true });
  expect(await answer(device.readEnable(), 0x3a, [99])).toMatchObject({ raw: 99, enabled: null });
  expect(await answer(device.readStatus(), 0xf1, [1])).toMatchObject({ raw: 1, meaning: 'stopped' });
  expect(await answer(device.readStatus(), 0xf1, [99])).toMatchObject({ raw: 99, meaning: null });
  expect(await answer(device.readMode(), 0x82, [5])).toMatchObject({ supported: true, raw: 5, meaning: 'SR_vFOC' });
  expect(await answer(device.readMode(), 0x82, [99])).toMatchObject({ supported: true, raw: 99, meaning: null });
  expect(await answer(device.readMode(), 0x82, [255, 255])).toMatchObject({ supported: false, raw: 65535, meaning: null });
  expect(await answer(device.readVersion(), 0x40, [0x11, 1, 0, 9])).toMatchObject({
    calibrated: true, hardwareRaw: 1, model: 'S42D_485', firmwareRaw: [1, 0, 9] });
  expect(await answer(device.readVersion(), 0x40, [0xef, 255, 2, 3])).toMatchObject({
    calibrated: null, calibrationRaw: 14, hardwareRaw: 15, model: null, firmwareRaw: [255, 2, 3] });
  for (const bytes of transport.writes) {
    expect([0x3a, 0xf1, 0, 0x40]).toContain(bytes[2]);
    if (bytes[2] === 0) expect([...bytes]).toEqual([0xfa, 1, 0, 0x82, 0x7d]);
    else expect(bytes).toHaveLength(4);
  }
  await bus.close();
});
