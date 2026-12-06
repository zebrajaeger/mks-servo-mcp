import { expect, it, vi } from 'vitest';
import { parseConfig, DeviceRegistry } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';

export const config = { buses: { main: { port: 'fake', baudRate: 38400, timeoutMs: 100 } },
  devices: { left: { bus: 'main', address: 1 }, right: { bus: 'main', address: 2 } } };

it('validates complete JSON configuration, aliases, bus ownership and addresses', () => {
  expect(parseConfig({})).toEqual({ buses: {}, devices: {} });
  expect(parseConfig(config)).toEqual(config);
  for (const bad of [null, { extra: 1 }, { buses: { x: { port: '', baudRate: 38400 } } },
    { ...config, devices: { bad: { bus: 'missing', address: 1 } } },
    { ...config, devices: { ...config.devices, duplicate: { bus: 'main', address: 1 } } },
    { buses: { ...config.buses, duplicate: config.buses.main }, devices: {} },
    { ...config, devices: { bad: { bus: 'main', address: 0 } } }]) expect(() => parseConfig(bad)).toThrow();
});

it('lists configured devices without transport construction, shares a lazy bus and closes explicitly', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  const registry = new DeviceRegistry(parseConfig(config), factory);
  expect(registry.listDevices()).toHaveLength(2);
  expect(factory).not.toHaveBeenCalled();
  expect(registry.device('left')).toBe(registry.device('left'));
  expect(factory).toHaveBeenCalledTimes(1);
  expect(() => registry.device('missing')).toThrow('Unknown device');
  await registry.close();
  expect(new DeviceRegistry(parseConfig({}), factory).listDevices()).toEqual([]);
});

it('opens a shared bus once for concurrent device access', async () => {
  const transport = new MemoryTransport();
  const open = vi.spyOn(transport, 'open');
  const registry = new DeviceRegistry(parseConfig(config), () => transport);
  await Promise.all([registry.connect('left'), registry.connect('right')]);
  expect(open).toHaveBeenCalledTimes(1);
  await registry.close();
});
