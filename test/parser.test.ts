import { expect, it } from 'vitest';
import { FrameParser } from '../src/protocol/parser.js';
import { checksum } from '../src/protocol/codec.js';
import { readFixtures } from './fixtures/rs485.js';

it('handles every fragmentation boundary, noise and multiple frames', () => {
  for (const fixture of readFixtures) {
    const bytes = Buffer.from(fixture.reply);
    for (let split = 1; split < bytes.length; split++) {
      const parser = new FrameParser();
      expect(parser.push(Buffer.concat([Buffer.from([1, 2, 0xfa]), bytes.subarray(0, split)]))).toEqual([]);
      expect(parser.push(bytes.subarray(split))).toHaveLength(1);
    }
  }
  const parser = new FrameParser();
  expect(parser.push(Buffer.concat(readFixtures.map(f => Buffer.from(f.reply))))).toHaveLength(readFixtures.length);
});

it('rejects invalid checksum, address, length and unknown codes and resynchronizes', () => {
  const good = Buffer.from(readFixtures[1]!.reply);
  for (const bad of [Buffer.from([0xfb, 1, 0x3a, 0, 0]), Buffer.from([0xfb, 0, 0x3a, 0, 0x35]),
    Buffer.from([0xfb, 1, 0x31, 0]), Buffer.from([0xfb, 1, 0xaa, 0])]) {
    const parser = new FrameParser();
    const frames = parser.push(Buffer.concat([bad, good, good]));
    expect(frames.filter(f => f.command === 0x3a)).toHaveLength(2);
    expect(parser.issues.length).toBeGreaterThan(0);
  }
});

it('classifies active motion events separately and bounds retained memory', () => {
  const parser = new FrameParser(32);
  const frames = parser.push(Buffer.from([0xfb, 1, 0xf4, 2, 0xf2]));
  expect(frames[0]?.kind).toBe('event');
  parser.push(Buffer.alloc(100000, 0xfb));
  expect(parser.bufferedBytes).toBeLessThanOrEqual(32);
  expect(parser.issues.length).toBeLessThanOrEqual(32);
  parser.reset();
  expect(parser.bufferedBytes).toBe(0);
});
it('does not truncate nonambiguous multi-byte readback and rejects ambiguous short replies', () => {
  const parser = new FrameParser();
  parser.expectedLength = { command: 0x94, length: 11 };
  const body = Buffer.from([0xfb, 1, 0x94, 255, 255, 0, 0, 0, 0, 1]);
  const full = Buffer.concat([body, Buffer.from([checksum(body)])]);
  expect(parser.push(full)).toHaveLength(1);
  parser.expectedLength = { command: 0x94, length: 11 };
  expect(() => parser.push(Buffer.from([0xfb, 1, 0x94, 255, 255, 0x8e]))).toThrow(/Ambiguous/);
});

it('rejects a valid longer value with a sentinel prefix at every fragmentation boundary', () => {
  const body = Buffer.from([0xfb, 1, 0x94, 255, 255, 0x8e, 0, 0, 0, 1]);
  const full = Buffer.concat([body, Buffer.from([checksum(body)])]);
  for (let split = 0; split <= full.length; split++) {
    const parser = new FrameParser();
    parser.expectedLength = { command: 0x94, length: 11 };
    expect(() => { parser.push(full.subarray(0, split)); parser.push(full.subarray(split)); }).toThrow(/Ambiguous/);
  }
});
