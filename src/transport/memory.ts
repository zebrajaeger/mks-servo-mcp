import type { Transport } from './types.js';

/** Deterministic peer. Scheduling is owned by the caller (fake timers in tests). */
export class MemoryTransport implements Transport {
  isOpen = false;
  readonly writes: Buffer[] = [];
  private readonly data = new Set<(bytes: Buffer) => void>();
  private readonly errors = new Set<(error: Error) => void>();

  async open(): Promise<void> { this.isOpen = true; }
  async close(): Promise<void> { this.isOpen = false; }
  async write(bytes: Buffer): Promise<void> {
    if (!this.isOpen) throw new Error('transport closed');
    this.writes.push(Buffer.from(bytes));
  }
  onData(listener: (bytes: Buffer) => void): () => void {
    this.data.add(listener);
    return () => { this.data.delete(listener); };
  }
  onError(listener: (error: Error) => void): () => void {
    this.errors.add(listener);
    return () => { this.errors.delete(listener); };
  }
  receive(bytes: Buffer): void {
    if (this.isOpen) for (const listener of this.data) listener(Buffer.from(bytes));
  }
  fail(error: Error): void { for (const listener of this.errors) listener(error); }
}
