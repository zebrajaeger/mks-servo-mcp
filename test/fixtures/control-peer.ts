import { vi } from 'vitest';
import { DeviceRegistry, parseConfig } from '../../src/device/registry.js';
import { MemoryTransport } from '../../src/transport/memory.js';
import { checksum } from '../../src/protocol/codec.js';

export function peer(rejectMode = false) {
  const transport = new MemoryTransport();
  let mode = 2;
  let enabled = 0;
  const write = transport.write.bind(transport);
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    await write(bytes);
    const command = bytes[2]!;
    if (command === 0x82 && !rejectMode) mode = bytes[3]!;
    if (command === 0xf3) enabled = bytes[3]!;
    const code = command === 0 ? bytes[3]! : command;
    const payload = command === 0 ? code === 0x82 ? [mode] : [1, 0]
      : command === 0x31 ? [0, 0, 0, 0, 0, 0] : command === 0x3a ? [enabled]
      : [command === 0x82 && rejectMode ? 0 : 1];
    const body = Buffer.from([0xfb, bytes[1]!, code, ...payload]);
    queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
  });
  const registry = new DeviceRegistry(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { motor: { bus: 'a', address: 1 } } }), () => transport);
  return { transport, registry };
}
