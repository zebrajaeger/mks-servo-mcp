import { z } from 'zod';
import { Bus, validateDevices } from '../transport/bus.js';
import { SerialTransport } from '../transport/serial.js';
import type { Transport } from '../transport/types.js';
import { ServoDevice } from './servo.js';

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
  private readonly buses = new Map<string, Bus>();
  private readonly devices = new Map<string, ServoDevice>();
  constructor(readonly config: Configuration,
    private readonly factory: TransportFactory = (port, baud) => new SerialTransport(port, baud)) {}
  listDevices() {
    return Object.entries(this.config.devices).map(([device, configuration]) => ({ device, ...configuration }));
  }
  bus(id: string): Bus {
    const config = this.config.buses[id];
    if (!Object.hasOwn(this.config.buses, id) || !config) throw new Error(`Unknown bus: ${id}`);
    let bus = this.buses.get(id);
    if (!bus) {
      bus = new Bus(this.factory(config.port, config.baudRate), config.timeoutMs);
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
      device = new ServoDevice(this.bus(config.bus), { alias, ...bus, address: config.address });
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
    const results = await Promise.allSettled([...this.buses.values()].map(bus => bus.close()));
    const errors = results.filter(result => result.status === 'rejected');
    if (errors.length) throw new AggregateError(errors.map(result => result.reason), 'Bus close failed');
  }
}
