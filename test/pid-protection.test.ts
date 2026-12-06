import { describe, expect, it } from 'vitest';
import { decodeParameter, encodeParameter, getParameter } from '../src/device/parameters.js';

describe('PID and protection parameter families', () => {
  it('encodes four big-endian gains only in the effective mode', () => {
    const gains = { kp: 220, ki: 100, kd: 270, kv: 320 };
    expect(encodeParameter('vfoc_pid', gains, { mode: 'SR_vFOC' })).toEqual(Buffer.from('00dc0064010e0140', 'hex'));
    expect(decodeParameter('vfoc_pid', Buffer.from('00dc0064010e0140', 'hex'))).toEqual(gains);
    expect(() => encodeParameter('vfoc_pid', gains, { mode: 'SR_CLOSE' })).toThrow(/mode/i);
    expect(() => encodeParameter('close_pid', gains, { mode: 'SR_vFOC' })).toThrow(/mode/i);
    expect(() => encodeParameter('close_pid', { ...gains, kv: 1025 }, { mode: 'SR_CLOSE' })).toThrow();
    expect(() => encodeParameter('close_pid', { ...gains, extra: 1 }, { mode: 'SR_CLOSE' })).toThrow();
    expect(encodeParameter('close_pid', gains, { mode: 'SR_CLOSE' })).toHaveLength(8);
  });
  it('requires explicit confirmation and keeps protection scales separate', () => {
    expect(() => encodeParameter('overcurrent_protection', true, {})).toThrow(/confirm/i);
    expect(encodeParameter('overcurrent_protection', true, { confirm: true })).toEqual(Buffer.from([1]));
    const protection = { enabled: true, timeRaw: 20, errorRaw: 14000 };
    expect(encodeParameter('position_protection', protection, { confirm: true })).toEqual(Buffer.from('01001436b0', 'hex'));
    expect(encodeParameter('target_threshold', { enabled: true, thresholdRaw: 65535 }, { confirm: true }))
      .toEqual(Buffer.from('01ffff', 'hex'));
    expect(getParameter('target_threshold').unit).toBe('raw uint16');
    expect(() => encodeParameter('target_threshold', { enabled: true, thresholdRaw: 65536 }, { confirm: true })).toThrow();
    expect(() => encodeParameter('position_protection', { ...protection, timeRaw: -1 }, { confirm: true })).toThrow();
  });
});
