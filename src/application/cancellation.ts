import { AsyncLocalStorage } from 'node:async_hooks';

const scope = new AsyncLocalStorage<AbortSignal>();
export class OperationAbortedError extends Error {
  constructor() { super('Operation aborted; no further telegram sent'); }
}
export function checkCancellation(): void {
  if (scope.getStore()?.aborted) throw new OperationAbortedError();
}
export function withCancellation<T>(signal: AbortSignal, action: () => T): T {
  return scope.run(signal, action);
}
