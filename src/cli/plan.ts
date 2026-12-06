import { z } from 'zod';
import { open } from 'node:fs/promises';
import type { createApplication } from '../application/operations.js';

const milliseconds = z.number().int().min(0).max(86400000);
const timing = { id: z.string().min(1).max(64), atMs: milliseconds.optional(), maxLatenessMs: milliseconds.optional() };
const operation = z.object({ ...timing, operation: z.string().min(1), args: z.record(z.string(), z.unknown()) }).strict();
const delay = z.object({ ...timing, delayMs: milliseconds }).strict();
const schema = z.object({ schemaVersion: z.literal(1), timeoutMs: milliseconds.min(1),
  steps: z.array(z.union([operation, delay])).min(1).max(1000) }).strict();
export type Plan = z.infer<typeof schema>;
export type Application = ReturnType<typeof createApplication>;
export function validatePlan(input: unknown, app: Application): Plan {
  const plan = schema.parse(input);
  const ids = new Set<string>(); let lastOffset = 0;
  for (const step of plan.steps) {
    if (ids.has(step.id)) throw new RangeError('Duplicate step id'); ids.add(step.id);
    if (step.maxLatenessMs !== undefined && step.atMs === undefined) throw new RangeError('maxLatenessMs requires atMs');
    if (step.atMs !== undefined) {
      if (step.atMs < lastOffset || step.atMs > plan.timeoutMs) throw new RangeError('Offsets must be ordered within plan deadline');
      lastOffset = step.atMs;
    }
    if ('delayMs' in step && step.delayMs > plan.timeoutMs) throw new RangeError('Delay exceeds deadline');
    if ('operation' in step) app.validate(step.operation, step.args);
  }
  return plan;
}
export async function readPlan(path: string): Promise<unknown> {
  const file = await open(path, 'r');
  try {
    const bytes = Buffer.alloc(1048577);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await file.read(bytes, length, bytes.length - length, null);
      if (!bytesRead) break; length += bytesRead;
    }
    if (length > 1048576) throw new RangeError('Plan exceeds 1 MiB');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
  } finally { await file.close(); }
}
