import { expect, it } from 'vitest';
import { checksum, encodeRequest, decodeInt48, encodeInt48 } from '../src/protocol/codec.js';
import { calibrationVector, readFixtures } from './fixtures/rs485.js';

it('matches the manual additive checksum, not Modbus CRC16', () => {
  expect(checksum(calibrationVector.input)).toBe(0x7b);
  expect([...encodeRequest(1, 0x80, Buffer.from([0]))]).toEqual(calibrationVector.frame);
  for (const f of readFixtures) {
    expect(checksum(f.reply.slice(0, -1))).toBe(f.reply.at(-1));
    expect(checksum(f.request.slice(0, -1))).toBe(f.request.at(-1));
  }
});

it('roundtrips signed big-endian int48 boundaries without loss', () => {
  for (const n of [-(1n << 47n), -16384n, -1n, 0n, 32768n, (1n << 47n) - 1n]) {
    expect(decodeInt48(encodeInt48(n))).toBe(n);
  }
  expect([...encodeInt48(-16384n)]).toEqual([255, 255, 255, 255, 192, 0]);
  expect(() => encodeInt48(1n << 47n)).toThrow();
  expect(() => encodeInt48(-(1n << 47n) - 1n)).toThrow();
  expect(() => decodeInt48(Buffer.alloc(5))).toThrow();
});

it('rejects broadcast, invalid addresses and non-byte commands', () => {
  for (const address of [0, -1, 256, 1.5, NaN]) expect(() => encodeRequest(address, 0x31)).toThrow();
  expect(() => encodeRequest(1, 256)).toThrow();
  expect([...encodeRequest(255, 0x31)]).toEqual([250, 255, 49, 42]);
});
