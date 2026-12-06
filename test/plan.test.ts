import { expect, it } from 'vitest';
import { createApplication } from '../src/application/operations.js';
import { validatePlan } from '../src/cli/plan.js';

const app = createApplication();
const valid = { schemaVersion: 1, timeoutMs: 1000, steps: [{ id: 'list', operation: 'list_devices', args: {} }] };
it('validates every step before any transport use', () => {
  expect(validatePlan(valid, app).steps).toHaveLength(1);
  for (const bad of [
    { ...valid, schemaVersion: 2 }, { ...valid, timeoutMs: 0 }, { ...valid, extra: true },
    { ...valid, steps: [...valid.steps, { id: 'bad', operation: 'missing', args: {} }] },
    { ...valid, steps: [...valid.steps, valid.steps[0]] },
    { ...valid, steps: [{ id: 'mix', operation: 'list_devices', args: {}, delayMs: 0 }] },
    { ...valid, steps: [{ id: 'unknown', operation: 'get_position', args: { device: 'missing' } }] },
    { ...valid, steps: [{ id: 'x', delayMs: 1001 }] },
    { ...valid, steps: [{ id: 'x', delayMs: 0, maxLatenessMs: 1 }] },
    { ...valid, steps: [{ id: 'x', delayMs: 0, atMs: 100 }, { id: 'y', delayMs: 0, atMs: 1 }] },
    { ...valid, steps: Array.from({ length: 1001 }, (_, i) => ({ id: String(i), delayMs: 0 })) },
  ]) expect(() => validatePlan(bad, app)).toThrow();
});
