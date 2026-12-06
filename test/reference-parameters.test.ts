import { describe, expect, it } from 'vitest';
import { decodeParameter, encodeParameter, getParameter } from '../src/device/parameters.js';

describe('reference parameter families', () => {
  const context = { model: '42D', confirm: true };
  it('encodes mapping and trigger/direction/speed/limit together', () => {
    expect(encodeParameter('homing_port_mapping', true, context)).toEqual(Buffer.from([1]));
    expect(encodeParameter('homing_motion', { trigger: 'low', direction: 'cw', speedRpm: 100, limitEnabled: true }, context))
      .toEqual(Buffer.from('0000006401', 'hex'));
    expect(() => encodeParameter('homing_motion', { trigger: 'low', direction: 'cw', speedRpm: 3001, limitEnabled: true }, context)).toThrow();
    expect(() => encodeParameter('homing_port_mapping', true, {})).toThrow(/confirm/i);
  });
  it('checks model-dependent homing current and keeps offset raw', () => {
    const value = { offsetRaw: 8192, mode: 'mechanical_limit', currentMa: 600 };
    const payload = encodeParameter('homing_origin', value, context);
    expect(payload).toEqual(Buffer.from('00002000010258', 'hex'));
    expect(decodeParameter('homing_origin', payload)).toEqual(value);
    expect(() => encodeParameter('homing_origin', { ...value, currentMa: 3001 }, context)).toThrow();
    expect(() => encodeParameter('homing_origin', value, { confirm: true })).toThrow(/model/i);
  });
  it('makes power-on behavior and zero changes explicit', () => {
    const value = { mode: 'nearest', zero: 'unchanged', speed: 4, direction: 'ccw' };
    expect(encodeParameter('single_turn_homing', value, context)).toEqual(Buffer.from([2, 2, 4, 1]));
    expect(() => encodeParameter('single_turn_homing', { ...value, speed: 5 }, context)).toThrow();
    expect(getParameter('single_turn_homing').sideEffect).toMatch(/power.on/i);
  });
  it('rejects unknown boolean bytes rather than silently coercing them', () => {
    expect(() => decodeParameter('homing_motion', Buffer.from([0, 0, 0, 100, 2]))).toThrow();
    expect(() => decodeParameter('position_protection', Buffer.from([2, 0, 1, 0, 1]))).toThrow();
    expect(() => decodeParameter('target_threshold', Buffer.from([2, 0, 1]))).toThrow();
  });
});
