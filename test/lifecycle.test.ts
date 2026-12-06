import { expect, it } from 'vitest';
import { DeviceRegistry, parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';

it('does not send motor or protection commands when starting or closing', async () => {
  const transport = new MemoryTransport();
  const registry = new DeviceRegistry(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { motor: { bus: 'a', address: 1 } } }), () => transport);
  expect(transport.isOpen).toBe(false);
  await registry.connect('motor');
  await registry.close();
  expect(transport.writes).toEqual([]);
});
