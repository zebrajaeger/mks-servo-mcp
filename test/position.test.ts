import { expect, it } from 'vitest';
import { ServoDevice } from '../src/device/servo.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum, encodeInt48 } from '../src/protocol/codec.js';

it('reads cumulative signed positions and JSON without enabling or changing coordinates', async () => {
  const transport = new MemoryTransport(), bus = new Bus(transport);
  await bus.open();
  const device = new ServoDevice(bus, { alias: 'left', port: 'fake', address: 1, baudRate: 38400 });
  for (const raw of [-16384n, 32768n, -(1n << 47n), (1n << 47n) - 1n]) {
    const pending = device.readPosition();
    await Promise.resolve();
    const body = Buffer.concat([Buffer.from([0xfb, 1, 0x31]), encodeInt48(raw)]);
    const before = Date.now();
    transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])]));
    const value = await pending;
    expect(value.raw).toBe(raw.toString());
    expect(value.degrees).toBe(Number(raw) * 360 / 16384);
    expect(value.coordinates).toBe('device-cumulative-encoder');
    expect(value.device).toEqual({ alias: 'left', port: 'fake', address: 1 });
    expect(Date.parse(value.receivedAt)).toBeGreaterThanOrEqual(before);
    expect(JSON.parse(JSON.stringify(value)).raw).toBe(raw.toString());
  }
  expect(transport.writes.every(bytes => bytes.equals(Buffer.from([0xfa, 1, 0x31, 0x2c])))).toBe(true);
  await bus.close();
});
