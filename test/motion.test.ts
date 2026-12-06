import { expect, it } from 'vitest';
import { quantizeMotion } from '../src/device/motion.js';

it('quantizes without modulo, rounds halves away from zero and checks technical fields', () => {
  expect(quantizeMotion(0.1, 10, 2)).toMatchObject({ raw: 5, encodedDegrees: 0.10986328125 });
  expect(quantizeMotion(-0.5 * 360 / 16384, 1, 0).raw).toBe(-1);
  expect(quantizeMotion(720, 3000, 255).raw).toBe(32768);
  for (const raw of [-2147483648, 2147483647]) expect(quantizeMotion(raw * 360 / 16384, 1, 1).raw).toBe(raw);
  for (const degrees of [NaN, Infinity, -Infinity, 2147483648 * 360 / 16384]) expect(() => quantizeMotion(degrees, 1, 1)).toThrow();
  for (const speed of [0, 3001, 1.5, NaN]) expect(() => quantizeMotion(1, speed, 1)).toThrow();
  for (const acceleration of [-1, 256, 1.5, Infinity]) expect(() => quantizeMotion(1, 1, acceleration)).toThrow();
});
