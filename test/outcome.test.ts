import { expect, it } from 'vitest';
import { classifyOutcome } from '../src/application/outcome.js';

it('distinguishes accepted/completed success from every partial or rejected outcome', () => {
  for (const result of [{ state: 'accepted' }, { state: 'completed' }, { raw: '1' }]) expect(classifyOutcome(result).exitCode).toBe(0);
  for (const result of [{ state: 'rejected' }, { state: 'unknown' }, { state: 'limit_reached' }, { state: 'not_applied' },
    { acknowledged: true, verified: false }, { prepared: false }, { supported: false }, { speed: { ok: false, error: 'unsupported' } }]) {
    expect(classifyOutcome(result).exitCode).toBe(3);
  }
  expect(classifyOutcome({ error: { code: 'timeout', executionState: 'unknown' } })).toMatchObject({ exitCode: 4, executionState: 'unknown' });
  expect(classifyOutcome({ acknowledged: true, verified: false, readback: { error: { code: 'ambiguous' } } }).exitCode).toBe(4);
});
