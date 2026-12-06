import { encodeRequest, validateAddress } from '../protocol/codec.js';
import { FrameParser } from '../protocol/parser.js';
import type { Frame } from '../protocol/parser.js';
import type { Transport } from './types.js';

export class CommunicationError extends Error {
  constructor(readonly code: 'port' | 'timeout' | 'not-ready' | 'recovery', message: string, options?: ErrorOptions) {
    super(message, options);
  }
}
export interface DeviceConfig { alias: string; port: string; address: number; baudRate: number }
const baudRates = [9600, 19200, 25000, 38400, 57600, 115200, 256000];
export function validateDevices(devices: readonly DeviceConfig[]): readonly DeviceConfig[] {
  const aliases = new Set<string>(), addresses = new Set<string>(), ports = new Map<string, number>();
  for (const d of devices) {
    validateAddress(d.address);
    const port = process.platform === 'win32' ? d.port.toLowerCase() : d.port;
    if (!d.alias.trim() || !d.port.trim() || !baudRates.includes(d.baudRate)) throw new Error('invalid explicit device configuration');
    if (aliases.has(d.alias) || addresses.has(`${port}:${d.address}`)) throw new Error('duplicate alias or port/address');
    if (ports.has(port) && ports.get(port) !== d.baudRate) throw new Error('conflicting baud rates for port');
    aliases.add(d.alias); addresses.add(`${port}:${d.address}`); ports.set(port, d.baudRate);
  }
  return devices;
}

interface Pending {
  address: number; command: number;
  resolve: (frame: Frame) => void; reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** One owner per physical port; callers must share this instance. */
export class Bus {
  private readonly parser = new FrameParser();
  readonly events: Frame[] = [];
  get issues(): readonly string[] { return this.parser.issues; }
  private state: 'closed' | 'ready' | 'fault' = 'closed';
  private tail: Promise<unknown> = Promise.resolve();
  private pending: Pending | undefined;
  private unsubscribe: (() => void)[] = [];
  private generation = 0;
  private recovering = false;
  constructor(private readonly transport: Transport, readonly timeoutMs = 500) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('finite positive deadline required');
  }
  async open(): Promise<void> {
    if (this.state === 'ready') return;
    if (this.state === 'fault') throw new CommunicationError('not-ready', 'explicit recovery required');
    this.unsubscribe = [this.transport.onData(bytes => this.receive(bytes)),
      this.transport.onError(error => this.fault(new CommunicationError('port', error.message, { cause: error })))];
    try { await this.transport.open(); this.state = 'ready'; }
    catch (cause) {
      this.detach();
      throw new CommunicationError('port', 'port open failed (busy, missing or inaccessible)', { cause });
    }
  }
  private detach(): void { for (const fn of this.unsubscribe) fn(); this.unsubscribe = []; }
  private fault(error: Error): void {
    this.state = 'fault';
    if (this.pending) {
      clearTimeout(this.pending.timer); this.pending.reject(error); this.pending = undefined;
    }
  }
  private receive(bytes: Buffer): void {
    if (this.state !== 'ready') return;
    for (const frame of this.parser.push(bytes)) {
      const p = this.pending;
      if (p && frame.kind === 'response' && frame.address === p.address && frame.command === p.command) {
        clearTimeout(p.timer); this.pending = undefined; p.resolve(frame);
      } else {
        this.events.push(frame);
        if (this.events.length > 64) this.events.shift();
      }
    }
  }
  request(address: number, command: number, payload = Buffer.alloc(0), responseCommand = command): Promise<Frame> {
    const bytes = encodeRequest(address, command, payload);
    const generation = this.generation;
    const run = this.tail.then(() => {
      if (this.state !== 'ready' || generation !== this.generation) throw new CommunicationError('not-ready', 'bus not ready');
      return new Promise<Frame>((resolve, reject) => {
        const timer = setTimeout(() => this.fault(new CommunicationError('timeout', 'response deadline exceeded')), this.timeoutMs);
        this.pending = { address, command: responseCommand, resolve, reject, timer };
        void this.transport.write(bytes).catch(cause => {
          this.fault(new CommunicationError('port', 'port write failed', { cause }));
        });
      });
    });
    this.tail = run.catch(() => undefined);
    return run;
  }
  async recover(quietMs = 100, maximumMs = 2000): Promise<void> {
    if (this.recovering) throw new CommunicationError('not-ready', 'recovery already running');
    if (!Number.isFinite(quietMs) || !Number.isFinite(maximumMs) || quietMs <= 0 || maximumMs <= quietMs) {
      throw new RangeError('recovery requires finite positive quiet and maximum periods');
    }
    this.recovering = true;
    this.generation++;
    this.fault(new CommunicationError('not-ready', 'explicit recovery'));
    this.detach(); this.parser.reset(); this.events.length = 0;
    let active = true;
    let quietTimer: ReturnType<typeof setTimeout> | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    let stopListening = () => {};
    try {
      const work = (async () => {
        await this.transport.close();
        if (!active) return;
        await this.transport.open();
        if (!active) { await this.transport.close(); return; }
        await new Promise<void>((resolve, reject) => {
          const resetQuiet = () => { clearTimeout(quietTimer); quietTimer = setTimeout(resolve, quietMs); };
          const data = this.transport.onData(resetQuiet);
          const errors = this.transport.onError(reject);
          stopListening = () => { data(); errors(); };
          resetQuiet();
        });
      })();
      await Promise.race([work, new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error('recovery deadline exceeded')), maximumMs);
      })]);
      this.unsubscribe = [this.transport.onData(bytes => this.receive(bytes)),
        this.transport.onError(error => this.fault(new CommunicationError('port', error.message, { cause: error })))];
      this.state = 'ready';
    } catch (cause) {
      this.state = 'fault';
      throw new CommunicationError('recovery', 'recovery failed; bus remains unavailable', { cause });
    } finally {
      active = false; clearTimeout(deadline); clearTimeout(quietTimer); stopListening(); this.recovering = false;
    }
  }
  async close(): Promise<void> {
    this.generation++;
    this.fault(new CommunicationError('not-ready', 'bus closed'));
    this.detach(); this.parser.reset(); this.events.length = 0;
    try { await this.transport.close(); }
    catch (cause) { throw new CommunicationError('port', 'port close failed', { cause }); }
    finally { this.state = 'closed'; }
  }
}
