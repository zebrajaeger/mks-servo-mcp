import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ instance: undefined as unknown }));
vi.mock('serialport', () => ({ SerialPort: class extends EventEmitter {
  isOpen = false;
  writes: Buffer[] = [];
  constructor(readonly options: object) { super(); fake.instance = this; }
  open(cb: (error?: Error) => void) { this.isOpen = true; cb(); }
  close(cb: (error?: Error) => void) { this.isOpen = false; this.emit('close'); cb(); }
  write(bytes: Buffer, cb: (error?: Error) => void) { this.writes.push(Buffer.from(bytes)); cb(); }
  drain(cb: (error?: Error) => void) { cb(); }
} }));
import { SerialTransport } from '../src/transport/serial.js';

it('keeps real adapter construction inert, writes one complete frame and removes listeners', async () => {
  const adapter = new SerialTransport('fake-only', 38400);
  const port = fake.instance as EventEmitter & { isOpen: boolean; options: object; writes: Buffer[] };
  expect(port.isOpen).toBe(false);
  expect(port.options).toMatchObject({ autoOpen: false, lock: true, dataBits: 8, stopBits: 1, parity: 'none' });
  const receive = vi.fn(), fail = vi.fn();
  const data = adapter.onData(receive), errors = adapter.onError(fail);
  await adapter.open(); await adapter.write(Buffer.from([0xfa, 1, 0x31, 0x2c]));
  expect(port.writes).toEqual([Buffer.from([0xfa, 1, 0x31, 0x2c])]);
  port.emit('data', Buffer.from([0xfb])); port.emit('error', new Error('injected'));
  expect(receive).toHaveBeenCalledTimes(1); expect(fail).toHaveBeenCalledTimes(1);
  data(); errors(); await adapter.close();
  expect(port.listenerCount('data') + port.listenerCount('error') + port.listenerCount('close')).toBe(0);
});
