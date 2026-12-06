import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createApplication } from '../src/application/operations.js';
import { parseConfig } from '../src/device/registry.js';
import { validatePlan } from '../src/cli/plan.js';

it('validates documented examples without ports and keeps both README contracts aligned', () => {
  const app = createApplication(parseConfig({ buses: { a: { port: 'never-open', baudRate: 38400 } }, devices: { axis: { bus: 'a', address: 1 } } }), () => { throw new Error('No transport allowed'); });
  for (const file of ['examples/read-sequence.json', 'examples/motion-sequence.json']) {
    expect(validatePlan(JSON.parse(readFileSync(file, 'utf8')), app).steps.length).toBeGreaterThan(0);
  }
  for (const file of ['README.md', 'README_de.md']) {
    const text = readFileSync(file, 'utf8');
    for (const term of ['mks-servo-mcp', 'mks-servo', 'maxLatenessMs', 'SIGINT', 'SIGTERM', 'doc/cli-und-ablaeufe.md']) expect(text).toContain(term);
  }
  const rules = readFileSync('AGENTS.md', 'utf8');
  expect(rules).toContain('src/application/'); expect(rules).toContain('konkrete Aktion');
  const context = readFileSync('openspec/config.yaml', 'utf8');
  expect(context).toContain('direkter CLI'); expect(context).toContain('Keine harte Echtzeit');
});
