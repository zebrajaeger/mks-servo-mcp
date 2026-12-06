import { describe, expect, it, vi } from 'vitest';
import { MemoryTransport } from '../src/transport/memory.js';

describe('transport contract (hardware-free)', () => {
  it('opens explicitly, copies writes, receives controlled fragments and closes', async () => {
    const transport = new MemoryTransport();
    await expect(transport.write(Buffer.from([1]))).rejects.toThrow('closed');
    const receive = vi.fn();
    const unsubscribe = transport.onData(receive);
    await transport.open();
    const bytes = Buffer.from([0xfa, 1]);
    await transport.write(bytes);
    bytes[0] = 0;
    expect(transport.writes).toEqual([Buffer.from([0xfa, 1])]);
    transport.receive(Buffer.from([0xfb]));
    expect(receive).toHaveBeenCalledWith(Buffer.from([0xfb]));
    unsubscribe();
    transport.receive(Buffer.from([2]));
    expect(receive).toHaveBeenCalledTimes(1);
    await transport.close();
    expect(transport.isOpen).toBe(false);
    await expect(transport.write(bytes)).rejects.toThrow('closed');
  });

  it('supports simulated time and injected port errors without real I/O', async () => {
    vi.useFakeTimers();
    try {
      const transport = new MemoryTransport();
      const error = vi.fn();
      const data = vi.fn();
      transport.onError(error);
      transport.onData(data);
      await transport.open();
      setTimeout(() => transport.receive(Buffer.from([1])), 20);
      await vi.advanceTimersByTimeAsync(19);
      expect(data).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(data).toHaveBeenCalledTimes(1);
      transport.fail(new Error('unplugged'));
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: 'unplugged' }));
    } finally { vi.useRealTimers(); }
  });
});
