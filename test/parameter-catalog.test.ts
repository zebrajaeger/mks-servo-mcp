import { describe, expect, it } from 'vitest';
import { getParameter, listParameters } from '../src/device/parameters.js';

describe('executable parameter catalog', () => {
  it('publishes metadata separately from hardware validation', () => {
    const parameters = listParameters();
    expect(parameters.length).toBeGreaterThan(0);
    for (const parameter of parameters) {
      expect(parameter).toMatchObject({ readable: true, writable: true,
        hardwareValidated: false, firmware: 'unknown' });
      expect(['unknown', 'saved/volatile']).toContain(parameter.persistence);
      expect(parameter.name).toMatch(/^[a-z_]+$/);
      expect(parameter.source).toMatchObject({ manual: 'RS485 V1.0.9', section: expect.any(String), page: expect.any(Number) });
      expect(parameter.unit).not.toBe('');
      expect(parameter.values).not.toBe('');
      expect(parameter.limits).not.toBe('');
      expect(parameter.sideEffect).not.toBe('');
    }
  });
  it('rejects unknown names including inherited properties and raw opcodes', () => {
    for (const name of ['missing', 'constructor', '__proto__', '0x83']) {
      expect(() => getParameter(name)).toThrow(/Unknown parameter/);
    }
  });
  it('does not expose dedicated maintenance or raw commands as parameters', () => {
    for (const name of ['address', 'baud_rate', 'heartbeat', 'work_mode', 'response_policy', 'factory_reset']) {
      expect(() => getParameter(name)).toThrow(/Unknown parameter/);
    }
    expect(getParameter('screen_off').encode(true)).toEqual(Buffer.from([1]));
    expect(() => getParameter('screen_off').encode(1)).toThrow();
  });
});
