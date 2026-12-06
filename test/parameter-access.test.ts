import { describe, expect, it, vi } from 'vitest';
import { ServoDevice } from '../src/device/servo.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

function fixture(readback: number[] = [0x03, 0xe8]) {
  const transport = new MemoryTransport();
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes);
    const command = bytes[2]!;
    const payload = command === 0 ? readback : [bytes.length === 7 ? 2 : 1];
    const body = Buffer.from([0xfb, 1, command === 0 ? bytes[3]! : command, ...payload]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  const bus = new Bus(transport, 50);
  const device = new ServoDevice(bus, { alias: 'm', port: 'fake', baudRate: 38400, address: 1 });
  return { bus, device, transport };
}

describe('parameter telegrams and honest readback', () => {
  it('sends exact saved and volatile current telegrams and verifies readback', async () => {
    const { bus, device, transport } = fixture();
    await bus.open();
    try {
      const result = await device.writeParameter('working_current', 1000, { model: '42D' }, 'volatile');
      expect(result).toMatchObject({ acknowledged: true, verified: true, value: 1000 });
      expect(transport.writes.map(bytes => bytes.toString('hex'))).toEqual(['fa018303e80069', 'fa0100837e']);
    } finally { await bus.close(); }
  });
  it('does not send for unknown parameters or invalid model-dependent values', async () => {
    const { device, transport } = fixture();
    await expect(device.writeParameter('missing', 0, {})).rejects.toThrow(/Unknown parameter/);
    await expect(device.writeParameter('working_current', 4000, { model: '42D' })).rejects.toThrow(/3000/);
    expect(transport.writes).toEqual([]);
  });
  it('reports acknowledged but unreadable instead of inventing a value', async () => {
    const { bus, device } = fixture([255, 255]);
    await bus.open();
    try {
      expect(await device.writeParameter('working_current', 1000, { model: '42D' }))
        .toMatchObject({ acknowledged: true, verified: false, readback: { supported: false } });
    } finally { await bus.close(); }
  });
  it('handles unreadable one-byte parameters and validates user ID without prototype lookup', async () => {
    const { bus, device } = fixture([255, 255]);
    await bus.open();
    try { expect(await device.readParameter('screen_off')).toEqual({ supported: false }); }
    finally { await bus.close(); }
    const { encodeParameter, decodeParameter } = await import('../src/device/parameters.js');
    expect(encodeParameter('key_lock', true, {})).toEqual(Buffer.from([1]));
    expect(encodeParameter('user_id', 0xffffffff, {})).toEqual(Buffer.from([255, 255, 255, 255]));
    expect(decodeParameter('user_id', Buffer.from([255, 255, 255, 255]))).toBe(0xffffffff);
    expect(() => encodeParameter('user_id', -1, {})).toThrow();
  });
  it('keeps acknowledgement but never verifies ambiguous readback', async () => {
    const { bus, device, transport } = fixture([255, 255, 0x8e, 0, 0, 0, 1]);
    await bus.open();
    try {
      expect(await device.writeParameter('homing_origin', { offsetRaw: 1, mode: 'endstop', currentMa: 600 },
        { model: '42D', confirm: true })).toMatchObject({ acknowledged: true, verified: false,
          readback: { error: expect.stringMatching(/Ambiguous/) } });
      expect(bus.ready).toBe(false);
      expect(transport.writes).toHaveLength(2);
    } finally { await bus.close(); }
  });
});
