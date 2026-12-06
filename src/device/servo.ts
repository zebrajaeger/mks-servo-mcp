import { decodeInt48 } from '../protocol/codec.js';
import { validateDevices } from '../transport/bus.js';
import type { Bus, DeviceConfig } from '../transport/bus.js';
import { quantizeMotion } from './motion.js';
import { randomUUID } from 'node:crypto';

export class PreconditionError extends Error {}

export class ServoDevice {
  private changes: Promise<void> = Promise.resolve();
  private async lock(): Promise<() => void> {
    const previous = this.changes;
    let release!: () => void;
    this.changes = new Promise<void>(resolve => { release = resolve; });
    await previous;
    return release;
  }
  private async ordered<T>(action: () => Promise<T>): Promise<T> {
    const release = await this.lock();
    try { return await action(); } finally { release(); }
  }
  private prepared = false;
  private preparedGeneration = -1;
  private referenceGeneration = -1;
  private operationId: string | undefined;
  private lastMotionCommand = 0xf4;
  async stop(mode: 'decelerate' | 'immediate', acceleration?: number) {
    this.requirePrepared();
    if (mode !== 'decelerate' && mode !== 'immediate') throw new Error('Invalid stop mode');
    const payload = mode === 'immediate' ? Buffer.alloc(0) : Buffer.alloc(7);
    if (mode === 'decelerate') {
      if (!Number.isInteger(acceleration) || acceleration! < 1 || acceleration! > 255) throw new RangeError('Stop acceleration must be 1..255');
      payload[2] = acceleration!;
    }
    const command = mode === 'immediate' ? 0xf7 : this.lastMotionCommand;
    const frame = await this.bus.request(this.config.address, command, payload, command, undefined, true);
    this.operationId = undefined;
    return { state: frame.payload[0] === 1 ? 'accepted' : 'rejected',
      warning: 'Bus stop is not hardware emergency stop; immediate stop above 1000 RPM is discouraged.' };
  }
  async move(kind: 'absolute' | 'relative', degrees: number, speedRpm: number, acceleration: number,
    wait?: { timeoutMs: number; toleranceDegrees: number }, signal?: AbortSignal) {
    const release = await this.lock();
    try { return await this.executeMove(kind, degrees, speedRpm, acceleration, wait, signal, release); }
    finally { release(); }
  }
  private async executeMove(kind: 'absolute' | 'relative', degrees: number, speedRpm: number, acceleration: number,
    wait: { timeoutMs: number; toleranceDegrees: number } | undefined, signal: AbortSignal | undefined, release: () => void) {
    const quantized = quantizeMotion(degrees, speedRpm, acceleration);
    if (wait && (!Number.isFinite(wait.timeoutMs) || wait.timeoutMs <= 0 || !Number.isFinite(wait.toleranceDegrees) || wait.toleranceDegrees < 0)) {
      throw new RangeError('Finite positive wait deadline and nonnegative tolerance required');
    }
    if (signal?.aborted) throw new PreconditionError('Cancelled before sending');
    this.requirePrepared();
    if ((await this.readEnable()).enabled !== true) throw new PreconditionError('Motor must be explicitly enabled');
    if (kind === 'absolute' && !this.referenceStatus().referenced) throw new PreconditionError('Confirmed set_zero required');
    const operationId = randomUUID();
    const command = kind === 'absolute' ? 0xf5 : 0xf4;
    const target = kind === 'relative' && wait ? (await this.readPosition()).degrees + quantized.encodedDegrees : quantized.encodedDegrees;
    const { payload, ...coordinates } = quantized;
    try {
      const frame = await this.bus.request(this.config.address, command, payload);
      const status = frame.payload[0];
      const state = status === 1 ? 'accepted' : status === 0 ? 'rejected' : status === 3 ? 'limit_reached' : 'unknown';
      if (state === 'accepted') { this.operationId = operationId; this.lastMotionCommand = command; }
      release(); // Observation must not own the device mutation lock.
      if (state === 'accepted' && wait) {
        const deadline = Date.now() + wait.timeoutMs;
        const bounded = async <T>(query: Promise<T>): Promise<T | undefined> => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          let cancel = () => {};
          try {
            return await Promise.race([query, new Promise<undefined>(resolve => {
              timer = setTimeout(() => resolve(undefined), Math.max(0, deadline - Date.now()));
              const abort = () => resolve(undefined);
              signal?.addEventListener('abort', abort, { once: true });
              cancel = () => signal?.removeEventListener('abort', abort);
            })]);
          } finally { clearTimeout(timer); cancel(); }
        };
        let observedDegrees: number | undefined;
        while (Date.now() < deadline) {
          const reason = signal?.aborted ? 'cancelled' : this.operationId !== operationId ? 'superseded' : undefined;
          if (reason) return { state: 'unknown', executionState: 'unknown', operationId, reason, ...coordinates, observedDegrees };
          const status = await bounded(this.readStatus());
          if (!status) return { state: 'unknown', executionState: 'unknown', operationId, reason: signal?.aborted ? 'cancelled' : 'deadline', ...coordinates, observedDegrees };
          const position = await bounded(this.readPosition());
          if (!position) return { state: 'unknown', executionState: 'unknown', operationId, reason: signal?.aborted ? 'cancelled' : 'deadline', ...coordinates, observedDegrees };
          observedDegrees = position.degrees;
          if (this.operationId === operationId && !signal?.aborted && status.raw === 1 && Math.abs(observedDegrees - target) <= wait.toleranceDegrees) {
            return { state: 'completed', executionState: 'completed', operationId, ...coordinates, observedDegrees };
          }
          await new Promise(resolve => setTimeout(resolve, Math.min(50, Math.max(0, deadline - Date.now()))));
        }
        return { state: 'unknown', executionState: 'unknown', operationId, ...coordinates, reason: 'deadline', observedDegrees };
      }
      return { state, operationId, ...coordinates, executionState: state, rawStatus: status };
    } catch (cause) {
      return { state: 'unknown', operationId, ...coordinates, executionState: 'unknown',
        error: cause instanceof Error ? cause.message : String(cause) };
    }
  }
  referenceStatus() {
    return { referenced: this.bus.ready && this.referenceGeneration === this.bus.connectionGeneration,
      generation: this.bus.connectionGeneration };
  }
  private requirePrepared(): void {
    if (!this.prepared || !this.bus.ready || this.preparedGeneration !== this.bus.connectionGeneration) {
      throw new PreconditionError('Explicit prepare_device required');
    }
  }
  async setEnabled(enabled: boolean) {
    return this.ordered(() => this.executeEnable(enabled));
  }
  private async executeEnable(enabled: boolean) {
    this.requirePrepared();
    if (typeof enabled !== 'boolean') throw new PreconditionError('enabled must be boolean');
    const frame = await this.bus.request(this.config.address, 0xf3, Buffer.from([enabled ? 1 : 0]));
    if (frame.payload[0] !== 1) throw new Error('Enable rejected');
    const observed = await this.readEnable();
    if (observed.enabled !== enabled) throw new Error('Enable readback mismatch');
    return observed;
  }
  async setZero(confirm: boolean) {
    return this.ordered(() => this.executeZero(confirm));
  }
  private async executeZero(confirm: boolean) {
    this.requirePrepared();
    if (confirm !== true) throw new PreconditionError('Explicit confirm=true required');
    this.referenceGeneration = -1;
    const frame = await this.query(0x92);
    if (frame.payload[0] !== 1) throw new Error('Zero rejected');
    const position = await this.readPosition();
    if (position.raw !== '0') throw new Error(`Zero readback mismatch: raw=${position.raw}, degrees=${position.degrees}; reference remains invalid`);
    this.referenceGeneration = this.bus.connectionGeneration;
    return { ...this.referenceStatus(), position };
  }
  private readonly config: DeviceConfig;
  constructor(private readonly bus: Bus, config: DeviceConfig) {
    validateDevices([config]); this.config = { ...config };
  }
  private query(command: number) { return this.bus.request(this.config.address, command); }
  async prepare(mode: 'SR_OPEN' | 'SR_CLOSE' | 'SR_vFOC') {
    return this.ordered(() => this.executePrepare(mode));
  }
  private async executePrepare(mode: 'SR_OPEN' | 'SR_CLOSE' | 'SR_vFOC') {
    const modes = { SR_OPEN: 3, SR_CLOSE: 4, SR_vFOC: 5 };
    if (!Object.hasOwn(modes, mode)) throw new Error('Invalid bus mode');
    this.prepared = false;
    this.referenceGeneration = -1;
    const enableBefore = await this.readEnable();
    const steps: { name: string; ok: boolean; raw?: number[]; error?: string }[] = [];
    const actions = [
      { name: 'mode', command: 0x82, payload: Buffer.from([modes[mode]]), response: 0x82, length: 5, expected: [1] },
      { name: 'response-policy', command: 0x8c, payload: Buffer.from([1, 0]), response: 0x8c, length: 5, expected: [1] },
      { name: 'verify-mode', command: 0, payload: Buffer.from([0x82]), response: 0x82, length: 5, expected: [modes[mode]] },
      { name: 'verify-response-policy', command: 0, payload: Buffer.from([0x8c]), response: 0x8c, length: 6, expected: [1, 0] },
    ];
    for (const action of actions) {
      try {
        const frame = await this.bus.request(this.config.address, action.command, action.payload, action.response, action.length);
        const ok = frame.payload.equals(Buffer.from(action.expected));
        steps.push({ name: action.name, ok, raw: [...frame.payload] });
        if (!ok) return { prepared: false, steps };
      } catch (cause) {
        steps.push({ name: action.name, ok: false, error: cause instanceof Error ? cause.message : String(cause) });
        return { prepared: false, steps };
      }
    }
    this.prepared = true;
    this.preparedGeneration = this.bus.connectionGeneration;
    const enableAfter = await this.readEnable();
    return { prepared: true, steps, enableBefore, enableAfter,
      enableChanged: enableBefore.raw !== enableAfter.raw,
      warning: 'Changing control mode may change physical enable state; no enable command is sent by prepare_device.' };
  }
  async readPosition() {
    const frame = await this.query(0x31);
    const raw = decodeInt48(frame.payload);
    return { raw: raw.toString(), degrees: Number(raw) * 360 / 16384,
      receivedAt: frame.receivedAt, coordinates: 'device-cumulative-encoder' as const,
      device: { alias: this.config.alias, port: this.config.port, address: this.config.address } };
  }
  async readEnable() {
    const frame = await this.query(0x3a);
    const raw = frame.payload[0]!;
    return { raw, enabled: raw === 0 ? false : raw === 1 ? true : null, receivedAt: frame.receivedAt };
  }
  async readStatus() {
    const frame = await this.query(0xf1);
    const raw = frame.payload[0]!;
    const states = ['query-failed', 'stopped', 'accelerating', 'decelerating', 'full-speed', 'homing', 'calibrating'];
    return { raw, meaning: states[raw] ?? null, receivedAt: frame.receivedAt };
  }
  async readMode() {
    const frame = await this.bus.request(this.config.address, 0, Buffer.from([0x82]), 0x82);
    const raw = frame.payload.length === 2 ? frame.payload.readUInt16BE() : frame.payload[0]!;
    const modes = ['CR_OPEN', 'CR_CLOSE', 'CR_vFOC', 'SR_OPEN', 'SR_CLOSE', 'SR_vFOC'];
    return { raw, supported: raw !== 65535, meaning: modes[raw] ?? null, receivedAt: frame.receivedAt };
  }
  async readVersion() {
    const frame = await this.query(0x40);
    const calibrationRaw = frame.payload[0]! >> 4;
    const hardwareRaw = frame.payload[0]! & 15;
    const models: Record<number, string> = { 1: 'S42D_485', 2: 'S42D_CAN', 3: 'S57D_485', 4: 'S57D_CAN',
      5: 'S28D_RS485', 6: 'S28D_CAN', 7: 'S35D_RS485', 8: 'S35D_CAN' };
    return { calibrationRaw, calibrated: calibrationRaw === 0 ? false : calibrationRaw === 1 ? true : null,
      hardwareRaw, model: models[hardwareRaw] ?? null, firmwareRaw: [...frame.payload.subarray(1)], receivedAt: frame.receivedAt };
  }
}
