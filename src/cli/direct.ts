import { readFile } from 'node:fs/promises';
import { createApplication } from '../application/operations.js';
import { classifyOutcome } from '../application/outcome.js';
import { parseConfig } from '../device/registry.js';
import type { TransportFactory } from '../device/registry.js';
import { readPlan, validatePlan } from './plan.js';
import { runPlan } from './runner.js';
import { boundedClose } from '../application/lifecycle.js';

export interface CliOptions { factory?: TransportFactory; signal?: AbortSignal }
export async function runCli(argv: string[], options: CliOptions = {}): Promise<{ exitCode: number; text: string }> {
  let command = 'invalid';
  let exitCode = 0;
  let result: unknown;
  let error: unknown;
  let app: ReturnType<typeof createApplication> | undefined;
  try {
    const args = [...argv];
    if (args.length === 1 && ['--help', '-h'].includes(args[0]!)) return { exitCode: 0,
      text: 'Usage: mks-servo [--config <file>] operations|call <operation> [--args <json-object>]|validate <plan.json>|run <plan.json>\nDirect JSON CLI; no hard real-time guarantee. Separate calls do not share preparation/reference.\n' };
    let configPath: string | undefined;
    if (args[0] === '--config') { args.shift(); configPath = args.shift(); if (!configPath || configPath.startsWith('--')) throw new Error('Configuration path required'); }
    command = args.shift() ?? 'invalid';
    if (!['operations', 'call', 'validate', 'run'].includes(command)) throw new Error('Unknown command');
    let operation: string | undefined, planPath: string | undefined, input: unknown = {};
    if (command === 'call') {
      operation = args.shift();
      if (!operation || operation.startsWith('-')) throw new Error('Operation required');
      if (args.length) {
        if (args.length !== 2 || args[0] !== '--args') throw new Error('Expected --args <json-object>');
        input = JSON.parse(args[1]!); args.length = 0;
      }
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Arguments must be a JSON object');
    }
    if (command === 'validate' || command === 'run') {
      planPath = args.shift(); if (!planPath || planPath.startsWith('-')) throw new Error('Plan path required');
    }
    if (args.length) throw new Error('Unexpected arguments');
    const config = parseConfig(configPath ? JSON.parse(await readFile(configPath, 'utf8')) : {});
    app = createApplication(config, options.factory);
    if (command === 'operations') result = { operations: app.describe() };
    else if (command === 'call') {
      const validated = app.validate(operation!, input);
      if (operation === 'configure_heartbeat' && validated.mode === 'managed') throw new Error('Managed heartbeat requires run, not a single call');
      result = await app.execute(operation!, validated, options.signal);
      exitCode = classifyOutcome(result).exitCode;
    } else {
      const plan = validatePlan(await readPlan(planPath!), app);
      if (command === 'validate') result = { valid: true, steps: plan.steps.length, hardwareValidated: false };
      else { const run = await runPlan(plan, app, options.signal ? { signal: options.signal } : {}); result = run; exitCode = run.exitCode; app = undefined; }
    }
  } catch (cause) {
    exitCode = 2; error = { code: 'input', message: cause instanceof Error ? cause.message : String(cause), executionState: 'not_sent' };
  } finally {
    try { if (app) await boundedClose(() => app!.close()); }
    catch (cause) { exitCode = 4; error = { code: 'lifecycle', message: String(cause), executionState: 'unknown' }; }
  }
  if (options.signal?.aborted) exitCode = options.signal.reason === 'SIGTERM' ? 143 : options.signal.reason === 'SIGINT' ? 130 : 3;
  return { exitCode, text: JSON.stringify({ schemaVersion: 1, command, ok: exitCode === 0,
    ...(result !== undefined ? { result } : {}), ...(error ? { error } : {}) }) + '\n' };
}
