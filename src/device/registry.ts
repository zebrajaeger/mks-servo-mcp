import { z } from 'zod';
import { Bus, validateDevices } from '../transport/bus.js';
import { SerialTransport } from '../transport/serial.js';
import type { Transport } from '../transport/types.js';
import { PreconditionError, ServoDevice } from './servo.js';

const name = z.string().min(1).refine(value => value.trim() === value);
const schema = z.object({
  buses: z.record(name, z.object({ port: z.string().min(1), baudRate: z.number().int().positive(),
    timeoutMs: z.number().finite().positive().default(500) }).strict()).default({}),
  devices: z.record(name, z.object({ bus: name, address: z.number().int().min(1).max(255),
    expectedModel: z.string().optional() }).strict()).default({}),
}).strict();
export type Configuration = z.infer<typeof schema>;
export function parseConfig(input: unknown): Configuration {
  const config = schema.parse(input);
  const ports = new Set<string>();
  for (const bus of Object.values(config.buses)) {
    const port = process.platform === 'win32' ? bus.port.toLowerCase() : bus.port;
    if (ports.has(port)) throw new Error('Duplicate physical port');
    ports.add(port);
    validateDevices([{ alias: 'validation', ...bus, address: 1 }]);
  }
  validateDevices(Object.entries(config.devices).map(([alias, device]) => {
    const bus = config.buses[device.bus];
    if (!bus) throw new Error(`Unknown bus: ${device.bus}`);
    return { alias, ...bus, address: device.address };
  }));
  return config;
}
export type TransportFactory = (port: string, baudRate: number) => Transport;

export class DeviceRegistry {
  communicationError(id: string): Error | undefined {
    const bus = this.buses.get(id);
    return bus && !bus.ready ? bus.lastError : undefined;
  }
  private readonly buses = new Map<string, Bus>();
  private readonly devices = new Map<string, ServoDevice>();
  private readonly runtimeAddresses = new Map<string, number>();
  private readonly runtimeBaudRates = new Map<string, number>();
  private readonly uncertainBuses = new Set<string>();
  private readonly heartbeats = new Map<string, { mode: string; state: 'active' | 'fault' | 'disabled';
    timeoutMs: number; intervalMs?: number; timer?: ReturnType<typeof setTimeout>; reserveMs?: number; error?: string }>();
  private closed = false;
  heartbeatStatus(alias: string) {
    const heartbeat = this.heartbeats.get(alias);
    if (!heartbeat) return { mode: 'unmanaged', state: 'unknown' };
    const { timer: _timer, ...status } = heartbeat;
    return { ...status };
  }
  async configureHeartbeat(alias: string, mode: 'device_only' | 'managed' | 'disabled', timeoutMs: number,
    intervalMs: number | undefined, confirm: boolean) {
    const device = this.config.devices[alias];
    if (!Object.hasOwn(this.config.devices, alias) || !device) throw new PreconditionError('Unknown device');
    if (this.closed) throw new PreconditionError('Registry closed');
    if (confirm !== true) throw new PreconditionError('Explicit confirm=true required');
    if (!['device_only', 'managed', 'disabled'].includes(mode)) throw new RangeError('Unknown heartbeat mode');
    if (!Number.isInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 0xffffffff || (mode !== 'disabled' && timeoutMs === 0)
      || (mode === 'disabled' && timeoutMs !== 0)) throw new RangeError('Heartbeat uint32 time required; disabled requires zero');
    const busConfig = this.config.buses[device.bus]!;
    const peers = Object.values(this.config.devices).filter(d => d.bus === device.bus).length;
    const budget = peers * busConfig.timeoutMs;
    if (mode === 'managed' && (!Number.isInteger(intervalMs) || intervalMs! <= 0 || intervalMs! > 0x7fffffff
      || intervalMs! + budget >= timeoutMs)) throw new RangeError('Insufficient heartbeat deadline budget');
    if (mode !== 'managed' && intervalMs !== undefined) throw new RangeError('Host interval only applies to managed mode');
    const bus = this.bus(device.bus); await bus.open();
    return bus.maintenance(async lease => {
      const payload = Buffer.alloc(4); payload.writeUInt32BE(timeoutMs);
      const reply = await bus.request(this.address(alias), 0x98, payload, 0x98, 5, false, lease);
      if (reply.payload[0] !== 1) throw new Error('Heartbeat configuration not acknowledged');
      const previous = this.heartbeats.get(alias); clearTimeout(previous?.timer);
      const heartbeat: { mode: string; state: 'active' | 'fault' | 'disabled'; timeoutMs: number;
        intervalMs?: number; timer?: ReturnType<typeof setTimeout>; reserveMs?: number; error?: string } = {
          mode, timeoutMs, state: mode === 'disabled' ? 'disabled' : 'active',
          ...(mode === 'managed' ? { intervalMs: intervalMs!, reserveMs: timeoutMs - intervalMs! - budget } : {}),
        };
      this.heartbeats.set(alias, heartbeat);
      if (mode === 'managed') {
        const tick = async () => {
          if (this.closed || this.heartbeats.get(alias) !== heartbeat || heartbeat.state !== 'active') return;
          try {
            const reply = await bus.request(this.address(alias), 0x3a);
            if (reply.payload[0]! > 1) throw new Error('Unknown heartbeat read response');
          } catch (cause) {
            heartbeat.state = 'fault'; heartbeat.error = cause instanceof Error ? cause.message : String(cause); return;
          }
          if (!this.closed && this.heartbeats.get(alias) === heartbeat) {
            heartbeat.timer = setTimeout(() => { void tick(); }, intervalMs!); heartbeat.timer.unref();
          }
        };
        heartbeat.timer = setTimeout(() => { void tick(); }, intervalMs!); heartbeat.timer.unref();
      }
      return { ...this.heartbeatStatus(alias), warning: 'Device stop behavior firmware-dependent; no hard real-time or certified safety guarantee' };
    });
  }
  private baudRate(bus: string): number { return this.runtimeBaudRates.get(bus) ?? this.config.buses[bus]!.baudRate; }
  async changeBaudRate(alias: string, baudRate: number, confirm: boolean, isolated: boolean) {
    const device = this.config.devices[alias];
    if (!Object.hasOwn(this.config.devices, alias) || !device) throw new PreconditionError('Unknown device');
    if (confirm !== true) throw new PreconditionError('Explicit confirm=true required');
    if (isolated !== true) throw new PreconditionError('Confirmed physical isolation required');
    if (Object.values(this.config.devices).filter(d => d.bus === device.bus).length !== 1) throw new PreconditionError('Exactly one configured device required');
    const rates = [9600, 19200, 25000, 38400, 57600, 115200, 256000];
    if (!rates.includes(baudRate) || baudRate === this.baudRate(device.bus)) throw new RangeError('Different supported baud rate required');
    const bus = this.bus(device.bus); await bus.open();
    return bus.maintenance(async lease => {
      const oldBaudRate = this.baudRate(device.bus), address = this.address(alias);
      let acknowledged = false;
      try {
        const reply = await bus.request(address, 0x8a, Buffer.from([rates.indexOf(baudRate) + 1]), 0x8a, 5, false, lease);
        if (reply.payload[0] === 0) return { state: 'rejected', baudRate: oldBaudRate };
        acknowledged = reply.payload[0] === 1;
      } catch { /* No repeated write; only new/old rate probes. */ }
      for (const candidate of [baudRate, oldBaudRate]) {
        try {
          await bus.replaceTransport(this.factory(this.config.buses[device.bus]!.port, candidate), lease);
          const reply = await bus.request(address, 0x3a, Buffer.alloc(0), 0x3a, 5, false, lease);
          if (reply.payload[0]! > 1) continue;
          this.runtimeBaudRates.set(device.bus, candidate);
          this.uncertainBuses.delete(device.bus);
          this.devices.get(alias)?.updateAddress(address);
          return { state: candidate === baudRate ? 'applied' : 'not_applied', acknowledged, baudRate: candidate,
            oldBaudRate, warning: 'Runtime only; configuration file unchanged; no atomic multi-device change' };
        } catch { /* Try at most the other documented candidate rate. */ }
      }
      this.uncertainBuses.add(device.bus);
      await bus.close();
      return { state: 'unknown', acknowledged, oldBaudRate, requestedBaudRate: baudRate };
    });
  }
  private address(alias: string): number { return this.runtimeAddresses.get(alias) ?? this.config.devices[alias]!.address; }
  async changeAddress(alias: string, address: number, confirm: boolean) {
    const device = this.config.devices[alias];
    if (!Object.hasOwn(this.config.devices, alias) || !device) throw new PreconditionError('Unknown device');
    if (confirm !== true) throw new PreconditionError('Explicit confirm=true required');
    if (!Number.isInteger(address) || address < 1 || address > 255) throw new RangeError('Address must be 1..255');
    if (Object.entries(this.config.devices).some(([other, d]) => d.bus === device.bus && this.address(other) === address)) {
      throw new PreconditionError('Address conflict with configured device');
    }
    const bus = this.bus(device.bus);
    await bus.open();
    return bus.maintenance(async lease => {
      const oldAddress = this.address(alias);
      let acknowledged = false;
      try {
        const reply = await bus.request(oldAddress, 0x8b, Buffer.from([address]), 0x8b, 5, false, lease);
        if (reply.payload[0] === 0) return { state: 'rejected', acknowledged: false, address: oldAddress };
        acknowledged = reply.payload[0] === 1;
      } catch { /* Single write only; resolve identity using bounded read-only probes. */ }
      const probe = async (target: number) => {
        try {
          if (!bus.ready) await bus.recover(100, 2000, lease);
          const reply = await bus.request(target, 0x3a, Buffer.alloc(0), 0x3a, 5, false, lease);
          return reply.payload[0] === 0 || reply.payload[0] === 1;
        } catch { return false; }
      };
      const oldResponds = acknowledged ? false : await probe(oldAddress);
      const newResponds = await probe(address);
      if (newResponds && !oldResponds) {
        this.runtimeAddresses.set(alias, address);
        this.devices.get(alias)?.updateAddress(address);
        return { state: 'applied', acknowledged, address, oldAddress, oldResponds, newResponds,
          warning: 'Runtime mapping only; configuration file unchanged; external address conflicts cannot be excluded' };
      }
      this.uncertainBuses.add(device.bus);
      await bus.close();
      return { state: 'unknown', acknowledged, oldAddress, requestedAddress: address, oldResponds, newResponds };
    });
  }
  constructor(readonly config: Configuration,
    private readonly factory: TransportFactory = (port, baud) => new SerialTransport(port, baud)) {}
  listDevices() {
    return Object.entries(this.config.devices).map(([device, configuration]) => ({ device, ...configuration, address: this.address(device) }));
  }
  bus(id: string): Bus {
    const config = this.config.buses[id];
    if (!Object.hasOwn(this.config.buses, id) || !config) throw new Error(`Unknown bus: ${id}`);
    if (this.uncertainBuses.has(id)) throw new PreconditionError('Bus identity unknown; recreate registry with verified configuration');
    let bus = this.buses.get(id);
    if (!bus) {
      bus = new Bus(this.factory(config.port, this.baudRate(id)), config.timeoutMs);
      this.buses.set(id, bus);
    }
    return bus;
  }
  device(alias: string): ServoDevice {
    const config = this.config.devices[alias];
    if (!Object.hasOwn(this.config.devices, alias) || !config) throw new Error(`Unknown device: ${alias}`);
    let device = this.devices.get(alias);
    if (!device) {
      const bus = this.config.buses[config.bus]!;
      device = new ServoDevice(this.bus(config.bus), { alias, ...bus, address: this.address(alias) });
      this.devices.set(alias, device);
    }
    return device;
  }
  async connect(alias: string): Promise<ServoDevice> {
    const device = this.device(alias);
    await this.bus(this.config.devices[alias]!.bus).open();
    return device;
  }
  async close(): Promise<void> {
    this.closed = true;
    for (const heartbeat of this.heartbeats.values()) clearTimeout(heartbeat.timer);
    const results = await Promise.allSettled([...this.buses.values()].map(bus => bus.close()));
    const errors = results.filter(result => result.status === 'rejected');
    if (errors.length) throw new AggregateError(errors.map(result => result.reason), 'Bus close failed');
  }
}
