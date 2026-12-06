import { expect, it, vi } from 'vitest';
import { DeviceRegistry, parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

function fixture(lost = false, two = false) {
  const transport = new MemoryTransport();
  let address = 1;
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes);
    const code = bytes[2]!;
    if (code === 0x8b) { address = bytes[3]!; if (lost) return; }
    else if (bytes[1] !== address) return;
    const body = Buffer.from([0xfb, bytes[1]!, code, 1]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  const config = parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } },
    devices: { m: { bus: 'a', address: 1 }, ...(two ? { other: { bus: 'a', address: 2 } } : {}) } });
  const registry = new DeviceRegistry(config, () => transport);
  return { registry, transport, config };
}

it('rejects address conflicts and absent confirmation before port creation', async () => {
  const { registry, transport } = fixture(false, true);
  await expect(registry.changeAddress('m', 2, true)).rejects.toThrow(/conflict/i);
  await expect(registry.changeAddress('m', 3, false)).rejects.toThrow(/confirm/i);
  expect(transport.isOpen).toBe(false); expect(transport.writes).toEqual([]);
});

it('updates only runtime address with stable alias after a verified address change', async () => {
  const { registry, config, transport } = fixture();
  try {
    expect(await registry.changeAddress('m', 3, true)).toMatchObject({ state: 'applied', address: 3 });
    expect(registry.listDevices()).toMatchObject([{ device: 'm', address: 3 }]);
    expect(config.devices.m!.address).toBe(1);
    expect((await (await registry.connect('m')).readEnable()).enabled).toBe(true);
    expect(transport.writes.filter(b => b[2] === 0x8b)).toHaveLength(1);
  } finally { await registry.close(); }
});

it('probes old and new addresses after lost acknowledgement without resending the write', async () => {
  const { registry, transport } = fixture(true);
  try {
    expect(await registry.changeAddress('m', 3, true)).toMatchObject({ state: 'applied', acknowledged: false, address: 3 });
    expect(transport.writes.filter(b => b[2] === 0x8b)).toHaveLength(1);
    expect(transport.writes.filter(b => b[2] === 0x3a).map(b => b[1])).toEqual([1, 3]);
  } finally { await registry.close(); }
});

it('blocks other bus requests while a maintenance lease is held', async () => {
  const { registry } = fixture();
  const bus = registry.bus('a'); await bus.open();
  try {
    await bus.maintenance(async lease => {
      await expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
      await expect(bus.recover()).rejects.toMatchObject({ code: 'not-ready' });
      expect((await bus.request(1, 0x3a, Buffer.alloc(0), 0x3a, undefined, false, lease)).payload[0]).toBe(1);
    });
    expect((await bus.request(1, 0x3a)).payload[0]).toBe(1);
  } finally { await registry.close(); }
});

it('blocks runtime access when neither address can be verified after a sent write', async () => {
  const { registry, transport } = fixture(true);
  vi.spyOn(transport, 'write').mockImplementation(async () => {});
  try {
    expect(await registry.changeAddress('m', 3, true)).toMatchObject({ state: 'unknown' });
    await expect(registry.connect('m')).rejects.toThrow(/identity|unknown/i);
  } finally { await registry.close(); }
});
