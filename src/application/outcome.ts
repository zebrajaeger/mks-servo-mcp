export interface Outcome { exitCode: number; executionState: string }
const communication = new Set(['port', 'timeout', 'not-ready', 'recovery', 'ambiguous']);
export function classifyOutcome(value: unknown): Outcome {
  let failed = false, transport = false;
  function visit(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    const object = value as Record<string, unknown>;
    if (communication.has(String(object.code))) transport = true;
    if (['rejected', 'unknown', 'limit_reached', 'not_applied'].includes(String(object.state))
      || object.prepared === false || object.acknowledged === false || object.verified === false
      || object.supported === false
      || object.ok === false || Object.hasOwn(object, 'error')) failed = true;
    for (const child of Object.values(object)) visit(child);
  }
  visit(value);
  const result = value as Record<string, any>;
  return { exitCode: transport ? 4 : failed ? 3 : 0,
    executionState: result?.error?.executionState ?? result?.executionState
      ?? (['accepted', 'completed', 'rejected', 'unknown'].includes(result?.state) ? result.state
        : result?.acknowledged === true ? 'accepted' : failed ? 'unknown' : 'completed') };
}
