import { expect, it, vi } from 'vitest';
import { DeviceRegistry, parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

it('rejects multi-device baud changes and missing isolation before creating ports', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  const registry = new DeviceRegistry(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { a: { bus: 'a', address: 1 }, b: { bus: 'a', address: 2 } } }), factory);
  await expect(registry.changeBaudRate('a', 9600, true, true)).rejects.toThrow(/single|one/i);
  await expect(registry.changeBaudRate('a', 9600, true, false)).rejects.toThrow(/isolat/i);
  expect(factory).not.toHaveBeenCalled();
});

it('writes once, replaces the host transport and verifies the isolated device', async () => {
  const ports: MemoryTransport[] = [];
  let actualBaud = 38400;
  const factory = vi.fn((_port: string, baud: number) => {
    const port = new MemoryTransport(); ports.push(port);
    const write = port.write.bind(port);
    vi.spyOn(port, 'write').mockImplementation(async bytes => {
      await write(bytes);
      if (bytes[2] === 0x8a) { actualBaud = 9600; return; } // Lost acknowledgement at old rate.
      if (baud !== actualBaud) return;
      const body = Buffer.from([0xfb, bytes[1]!, bytes[2]!, 1]);
      queueMicrotask(() => port.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
    });
    return port;
  });
  const config = parseConfig({ buses: { a: { port: 'fake', baudRate: 38400, timeoutMs: 5 } }, devices: { m: { bus: 'a', address: 1 } } });
  const registry = new DeviceRegistry(config, factory);
  try {
    expect(await registry.changeBaudRate('m', 9600, true, true)).toMatchObject({ state: 'applied', baudRate: 9600 });
    expect(config.buses.a!.baudRate).toBe(38400);
    expect(factory.mock.calls.map(call => call[1])).toEqual([38400, 9600]);
    expect(ports[0]!.isOpen).toBe(false);
    expect(ports.flatMap(port => port.writes).filter(bytes => bytes[2] === 0x8a)).toHaveLength(1);
    expect((await (await registry.connect('m')).readEnable()).enabled).toBe(true);
  } finally { await registry.close(); }
});
