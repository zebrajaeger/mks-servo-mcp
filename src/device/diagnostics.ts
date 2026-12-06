import { CommunicationError } from '../transport/bus.js';
import type { Bus, DeviceConfig } from '../transport/bus.js';
import { ServoDevice } from './servo.js';

type Result<T> = { ok: true; value: T } | { ok: false; error: { code: string; message: string } };
type Telemetry = {
  [K in 'position' | 'enable' | 'mode' | 'status' | 'version']: Result<unknown>;
};
function failure(cause: unknown): Result<never> {
  return { ok: false, error: {
    code: cause instanceof CommunicationError ? cause.code : 'unknown',
    message: cause instanceof Error ? cause.message : String(cause),
  } };
}

/** Explicit diagnostic sequence: never retries; recovery only precedes a different read. */
export async function collectTelemetry(bus: Bus, config: DeviceConfig): Promise<Telemetry> {
  const servo = new ServoDevice(bus, config);
  const queries = {
    position: () => servo.readPosition(), enable: () => servo.readEnable(),
    mode: () => servo.readMode(), status: () => servo.readStatus(), version: () => servo.readVersion(),
  };
  const results = {} as Telemetry;
  let recover = false;
  let blocked: unknown;
  try {
    try { await bus.open(); } catch (cause) { blocked = cause; }
    for (const name of Object.keys(queries) as (keyof Telemetry)[]) {
      if (blocked) { results[name] = failure(blocked); continue; }
      try {
        if (recover) { await bus.recover(); recover = false; }
        results[name] = { ok: true, value: await queries[name]() };
      } catch (cause) {
        results[name] = failure(cause);
        if (cause instanceof CommunicationError && cause.code === 'timeout') recover = true;
        else blocked = cause;
      }
    }
    return results;
  } finally { await bus.close(); }
}
