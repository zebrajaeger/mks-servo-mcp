import { checksum } from './codec.js';

export interface Frame {
  address: number;
  command: number;
  payload: Buffer;
  kind: 'response' | 'event';
  receivedAt: string;
}
export type ParseIssue = 'checksum' | 'frame';

export class AmbiguousFrameError extends Error {
  constructor() { super('Ambiguous parameter response: unsupported sentinel or longer value prefix'); }
}

const lengths = new Map([[0x31, 10], [0x3a, 5], [0xf1, 5], [0x40, 8],
  [0x82, 5], [0x8c, 5], [0x92, 5], [0xf3, 5], [0xf7, 5],
  [0xf4, 5], [0xf5, 5], [0xfd, 5], [0xfe, 5],
  [0x83, 5], [0x84, 5], [0x85, 5], [0x86, 5], [0x87, 5], [0x89, 5], [0x9b, 5], [0x8f, 5], [0x42, 8],
  [0x96, 5], [0x97, 5], [0x88, 5], [0x9d, 5], [0x95, 5], [0x9e, 5], [0x90, 5], [0x94, 5], [0x9a, 5],
  [0x32, 6], [0x33, 8], [0x35, 10], [0x39, 8], [0x3b, 6], [0x3e, 5], [0x34, 5], [0x8b, 5], [0x8a, 5], [0x98, 5],
  [0x80, 5], [0x3d, 5], [0x41, 5], [0x3f, 5], [0x91, 5]]);

export class FrameParser {
  expectedLength: { command: number; length: number } | undefined;
  private buffer = Buffer.alloc(0);
  readonly issues: ParseIssue[] = [];
  constructor(readonly limit = 256) {
    if (!Number.isInteger(limit) || limit < 10) throw new RangeError('parser limit must be at least 10');
  }
  get bufferedBytes(): number { return this.buffer.length; }
  reset(): void { this.buffer = Buffer.alloc(0); this.issues.length = 0; this.expectedLength = undefined; }
  private issue(cause: ParseIssue): void {
    this.issues.push(cause);
    if (this.issues.length > this.limit) this.issues.shift();
  }
  push(bytes: Buffer): Frame[] {
    const frames: Frame[] = [];
    // Process incrementally, never copy an unbounded incoming chunk into storage.
    for (const byte of bytes) {
      this.buffer = Buffer.concat([this.buffer, Buffer.from([byte])]);
      while (this.buffer.length >= 3) {
        const command = this.buffer[2]!;
        if (this.buffer[0] !== 0xfb || this.buffer[1] === 0 || !lengths.has(command)) {
          this.issue('frame'); this.buffer = this.buffer.subarray(1); continue;
        }
        let length = this.expectedLength?.command === command ? this.expectedLength.length : lengths.get(command)!;
        if ([0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x89, 0x9b, 0x8f, 0x96, 0x97, 0x88, 0x9d, 0x95, 0x9e, 0x90, 0x94, 0x9a].includes(command) && this.buffer[3] === 0xff) {
          if (this.buffer.length < 5) break;
          if (this.buffer[4] === 0xff) {
            if (this.buffer.length < 6) break;
            // Only a checksum-valid short reply is the unsupported sentinel.
            // A longer valid value may start with FF FF too.
            if (checksum(this.buffer.subarray(0, 5)) === this.buffer[5]) {
              if (length > 6) throw new AmbiguousFrameError();
              length = 6;
            }
          }
        }
        if (this.buffer.length < length) break;
        const candidate = this.buffer.subarray(0, length);
        if (checksum(candidate.subarray(0, -1)) !== candidate[length - 1]) {
          this.issue('checksum'); this.buffer = this.buffer.subarray(1); continue;
        }
        frames.push({ address: candidate[1]!, command,
          payload: Buffer.from(candidate.subarray(3, -1)),
          kind: [0xf4, 0xf5, 0xfd, 0xfe].includes(command) ? 'event' : 'response',
          receivedAt: new Date().toISOString() });
        this.buffer = this.buffer.subarray(length);
      }
      if (this.buffer.length > this.limit) {
        this.issue('frame'); this.buffer = this.buffer.subarray(-this.limit);
      }
    }
    return frames;
  }
}
