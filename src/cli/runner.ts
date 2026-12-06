import { performance } from 'node:perf_hooks';
import { setTimeout as sleepTimer } from 'node:timers/promises';
import { classifyOutcome } from '../application/outcome.js';
import { validatePlan } from './plan.js';
import type { Application } from './plan.js';
import { boundedClose } from '../application/lifecycle.js';

export interface RunnerOptions {
  signal?: AbortSignal;
  now?: () => number;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}
export async function runPlan(input: unknown, app: Application, options: RunnerOptions = {}) {
  const plan = validatePlan(input, app);
  const now = options.now ?? (() => performance.now());
  const sleep = options.sleep ?? ((ms, signal) => sleepTimer(ms, undefined, { signal }));
  const start = now();
  const controller = new AbortController();
  const abort = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  const timer = setTimeout(() => controller.abort('deadline'), plan.timeoutMs);
  const elapsed = () => now() - start;
  let exitCode = 0;
  let lifecycleError: string | undefined;
  const steps: Record<string, unknown>[] = [];
  try {
    for (const [index, step] of plan.steps.entries()) {
      const entry: Record<string, unknown> = { id: step.id, index, ...('operation' in step ? { operation: step.operation } : {}),
        ...(step.atMs !== undefined ? { atMs: step.atMs } : {}), status: 'skipped', executionState: 'not_sent' };
      steps.push(entry);
      if (exitCode) continue;
      try {
        if (controller.signal.aborted || elapsed() >= plan.timeoutMs) throw new Error('Plan aborted or deadline exceeded');
        if (step.atMs !== undefined && elapsed() < step.atMs) await sleep(step.atMs - elapsed(), controller.signal);
        const startedMs = elapsed();
        const latenessMs = step.atMs === undefined ? 0 : Math.max(0, startedMs - step.atMs);
        Object.assign(entry, { startedMs, latenessMs });
        if (controller.signal.aborted || startedMs >= plan.timeoutMs) throw new Error('Plan deadline exceeded');
        if (step.maxLatenessMs !== undefined && latenessMs > step.maxLatenessMs) throw new Error('Step start budget exceeded');
        if ('delayMs' in step) {
          await sleep(step.delayMs, controller.signal);
          Object.assign(entry, { status: 'completed', executionState: 'completed' });
        } else {
          const result = await app.execute(step.operation, step.args, controller.signal);
          const outcome = classifyOutcome(result);
          exitCode = outcome.exitCode;
          Object.assign(entry, { status: exitCode ? 'failed' : 'completed', result, executionState: outcome.executionState });
        }
        if (controller.signal.aborted || elapsed() >= plan.timeoutMs) {
          exitCode ||= 3;
          entry.status = 'failed';
          entry.error = { code: 'time_budget', message: 'Plan deadline reached; observed execution state retained' };
        }
      } catch (cause) {
        exitCode = 3;
        Object.assign(entry, { status: 'failed', error: { code: 'time_budget', message: cause instanceof Error ? cause.message : String(cause) } });
      } finally { if (entry.status !== 'skipped') entry.endedMs = elapsed(); }
      if (controller.signal.aborted) exitCode = options.signal?.reason === 'SIGINT' ? 130 : options.signal?.reason === 'SIGTERM' ? 143 : 3;
    }
  } finally {
    clearTimeout(timer); options.signal?.removeEventListener('abort', abort);
    try { await boundedClose(() => app.close()); } catch (cause) { exitCode = 4; lifecycleError = String(cause); }
  }
  return { exitCode, ok: exitCode === 0, steps, elapsedMs: elapsed(), ...(lifecycleError ? { lifecycleError } : {}) };
}
