import { expect, it, vi } from 'vitest';
import { collectTelemetry } from '../src/device/diagnostics.js';
import { Bus } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { checksum } from '../src/protocol/codec.js';

it('retains individual results, recovers explicitly after timeout and never retries a command', async () => {
  vi.useFakeTimers();
  try {
    const transport = new MemoryTransport();
    const write = transport.write.bind(transport);
    vi.spyOn(transport, 'write').mockImplementation(async bytes => {
      await write(bytes);
      if (bytes[2] === 0x3a || bytes[2] === 0x40) return;
      const code = bytes[2] === 0 ? 0x82 : bytes[2]!;
      const body = Buffer.from([0xfb, 1, code, ...(code === 0x31 ? [0, 0, 0, 0, 0, 1] : [2])]);
      transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])]));
    });
    const pending = collectTelemetry(new Bus(transport, 50),
      { alias: 'a', port: 'fake', address: 1, baudRate: 38400 });
    await vi.runAllTimersAsync();
    const result = await pending;
    expect(result.position.ok).toBe(true);
    expect(result.enable).toMatchObject({ ok: false, error: { code: 'timeout' } });
    expect(result.mode.ok).toBe(true);
    expect(result.status.ok).toBe(true);
    expect(result.version).toMatchObject({ ok: false, error: { code: 'timeout' } });
    expect(transport.writes.map(b => b[2])).toEqual([0x31, 0x3a, 0, 0xf1, 0x40]);
    expect(transport.isOpen).toBe(false);
  } finally { vi.useRealTimers(); }
});

it('stops safely when recovery fails and closes the transport', async () => {
  vi.useFakeTimers();
  try {
    const transport = new MemoryTransport();
    const open = transport.open.bind(transport);
    vi.spyOn(transport, 'open').mockImplementationOnce(open).mockRejectedValue(new Error('unplugged'));
    const pending = collectTelemetry(new Bus(transport, 10),
      { alias: 'a', port: 'fake', address: 1, baudRate: 38400 });
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toMatchObject({
      position: { ok: false, error: { code: 'timeout' } },
      enable: { ok: false, error: { code: 'recovery' } },
      version: { ok: false, error: { code: 'recovery' } },
    });
    expect(transport.isOpen).toBe(false);
  } finally { vi.useRealTimers(); }
});
