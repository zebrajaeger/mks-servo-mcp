import { describe, expect, it, vi } from 'vitest';
import { ServoDevice } from '../src/device/servo.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

describe('extended diagnostics', () => {
  it('only reads, decodes signed/raw values and keeps partial errors', async () => {
    const transport = new MemoryTransport();
    const responses: Record<number, number[]> = {
      0x32: [255, 254], 0x33: [0, 0, 0, 17], 0x35: [255, 255, 255, 255, 255, 255],
      0x39: [255, 255, 255, 254], 0x3b: [1, 2], 0x3e: [3], 0x34: [3],
    };
    const write = transport.write.bind(transport);
    vi.spyOn(transport, 'write').mockImplementation(async bytes => {
      await write(bytes);
      const body = Buffer.from([0xfb, 1, bytes[2]!, ...responses[bytes[2]!]!]);
      queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
    });
    const bus = new Bus(transport, 50);
    const servo = new ServoDevice(bus, { alias: 'm', port: 'fake', baudRate: 38400, address: 1 });
    await bus.open();
    try {
      const result = await servo.getDiagnostics();
      expect(result.speed).toMatchObject({ ok: true, value: { raw: -2, unit: 'RPM' } });
      expect(result.pulses).toMatchObject({ ok: true, value: { raw: 17 } });
      expect(result.rawPosition).toMatchObject({ ok: true, value: { raw: '-1' } });
      expect(result.positionError).toMatchObject({ ok: true, value: { raw: -2 } });
      expect(result.stall).toMatchObject({ ok: false });
      expect(result.inputs).toMatchObject({ ok: true, value: { raw: 3, input1: true, input2: true } });
      expect(transport.writes.every(bytes => bytes.length === 4)).toBe(true);
    } finally { await bus.close(); }
  });
});
