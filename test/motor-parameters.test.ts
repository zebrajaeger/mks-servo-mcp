import { describe, expect, it } from 'vitest';
import { getParameter, encodeParameter } from '../src/device/parameters.js';

describe('motor parameter encoding and guards', () => {
  const context = { model: '42D', mode: 'SR_CLOSE' };
  it('encodes current and its explicit persistence variants', () => {
    expect(encodeParameter('working_current', 3000, context, 'saved')).toEqual(Buffer.from([0x0b, 0xb8]));
    expect(encodeParameter('working_current', 1000, context, 'volatile')).toEqual(Buffer.from([3, 0xe8, 0]));
    expect(() => encodeParameter('working_current', 3001, context)).toThrow(/3000/);
    expect(encodeParameter('working_current', 5200, { model: '57D', mode: 'SR_CLOSE' })).toEqual(Buffer.from([0x14, 0x50]));
    expect(() => encodeParameter('working_current', 5201, { model: '57D', mode: 'SR_CLOSE' })).toThrow(/5200/);
    expect(() => encodeParameter('working_current', 1, { mode: 'SR_CLOSE' })).toThrow(/model/i);
    for (const value of [-1, 0.1, NaN, Infinity, '1000']) expect(() => encodeParameter('working_current', value, context)).toThrow();
  });
  it('uses 0 for 256 microsteps, with no silent truncation', () => {
    expect(encodeParameter('microsteps', 256, context)).toEqual(Buffer.from([0]));
    expect(encodeParameter('microsteps', 67, context)).toEqual(Buffer.from([67]));
    for (const value of [0, 257, 1.5]) expect(() => encodeParameter('microsteps', value, context)).toThrow();
    expect(() => encodeParameter('microsteps', 16, context, 'volatile')).toThrow(/persistence/i);
  });
  it('enforces holding current percentage and rejects ineffective vFOC writes', () => {
    expect(encodeParameter('holding_current_percent', 90, context)).toEqual(Buffer.from([8]));
    for (const value of [0, 15, 100]) expect(() => encodeParameter('holding_current_percent', value, context)).toThrow();
    expect(() => encodeParameter('holding_current_percent', 20, { model: '42D', mode: 'SR_vFOC' })).toThrow(/mode/i);
    expect(() => encodeParameter('holding_current_percent', 20, {})).toThrow(/mode/i);
  });
  it('encodes En level, pulse direction, and interpolation strictly', () => {
    expect(encodeParameter('en_level', 'always', context)).toEqual(Buffer.from([2]));
    expect(encodeParameter('direction', 'ccw', context)).toEqual(Buffer.from([1]));
    expect(encodeParameter('interpolation', true, context)).toEqual(Buffer.from([1]));
    expect(() => encodeParameter('en_level', 'unknown', context)).toThrow();
    expect(() => encodeParameter('direction', 1, context)).toThrow();
    expect(() => encodeParameter('interpolation', 1, context)).toThrow();
    expect(getParameter('direction').limits).toMatch(/pulse/i);
  });
});
