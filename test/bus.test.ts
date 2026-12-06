import { afterEach, expect, it, vi } from 'vitest';
import { Bus, validateDevices } from '../src/transport/bus.js';
import { MemoryTransport } from '../src/transport/memory.js';
import { readFixtures } from './fixtures/rs485.js';

const reply = Buffer.from(readFixtures[1]!.reply);
const tick = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
it('faults on ambiguous readback, rejects queued requests and requires explicit recovery', async () => {
  const transport = new MemoryTransport(), bus = new Bus(transport, 50);
  await bus.open();
  try {
    const pending = expect(bus.request(1, 0, Buffer.from([0x94]), 0x94, 11)).rejects.toMatchObject({ code: 'ambiguous' });
    const queued = expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
    await tick();
    transport.receive(Buffer.from([0xfb, 1, 0x94, 255, 255, 0x8e]));
    await pending; await queued;
    expect(transport.writes).toHaveLength(1);
    expect(bus.ready).toBe(false);
    await expect(bus.open()).rejects.toMatchObject({ code: 'not-ready' });
    await bus.recover(1, 100);
    const next = bus.request(1, 0x3a); await tick(); transport.receive(reply); await next;
  } finally { await bus.close(); }
});
afterEach(() => vi.useRealTimers());

it('serializes one request per port while independent ports progress', async () => {
  const a = new MemoryTransport(), b = new MemoryTransport();
  const first = new Bus(a), second = new Bus(b);
  await first.open(); await second.open();
  const p1 = first.request(1, 0x3a), p2 = first.request(1, 0x3a), p3 = second.request(1, 0x3a);
  await tick();
  expect(a.writes).toHaveLength(1); expect(b.writes).toHaveLength(1);
  a.receive(reply); b.receive(reply);
  await p1; await p3; await tick();
  expect(a.writes).toHaveLength(2);
  a.receive(reply); await p2;
  await first.close(); await second.close();
});

it('validates explicit configuration before opening ports', () => {
  expect(validateDevices([{ alias: 'a', port: 'COM3', address: 1, baudRate: 38400 },
    { alias: 'b', port: 'COM3', address: 2, baudRate: 38400 }])).toHaveLength(2);
  for (const extra of [{ alias: 'b', port: 'COM3', address: 1, baudRate: 38400 },
    { alias: 'a', port: 'COM4', address: 2, baudRate: 38400 },
    { alias: 'b', port: process.platform === 'win32' ? 'com3' : 'COM3', address: 2, baudRate: 9600 }]) {
    expect(() => validateDevices([{ alias: 'a', port: 'COM3', address: 1, baudRate: 38400 }, extra])).toThrow();
  }
  for (const baudRate of [0, -1, 12345, NaN]) expect(() => validateDevices([
    { alias: 'a', port: 'COM3', address: 1, baudRate }])).toThrow();
});

it('surfaces open/write/unplug failures and releases waiting requests', async () => {
  const transport = new MemoryTransport();
  const bus = new Bus(transport);
  vi.spyOn(transport, 'open').mockRejectedValueOnce(new Error('busy'));
  await expect(bus.open()).rejects.toMatchObject({ code: 'port' });
  await bus.open();
  const pending = bus.request(1, 0x3a);
  const rejected = expect(pending).rejects.toMatchObject({ code: 'port' });
  await tick(); transport.fail(new Error('unplugged')); await rejected;
  await expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
  await bus.close();
});

it('does not retry or accept late answers after timeout; explicit recovery has a quiet period', async () => {
  vi.useFakeTimers();
  const transport = new MemoryTransport(), bus = new Bus(transport, 50);
  await bus.open();
  const p = expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'timeout' });
  const queued = expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
  await vi.advanceTimersByTimeAsync(50); await p; await queued;
  transport.receive(reply);
  expect(transport.writes).toHaveLength(1);
  await expect(bus.open()).rejects.toMatchObject({ code: 'not-ready' });
  const recovery = bus.recover(20, 100);
  await tick();
  transport.receive(reply);
  await vi.advanceTimersByTimeAsync(19);
  await expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
  await vi.advanceTimersByTimeAsync(1); await recovery;
  const next = bus.request(1, 0x3a); await tick();
  transport.receive(reply); await next;
  await bus.close();
});

it('bounds recovery when noise prevents silence or open never completes', async () => {
  vi.useFakeTimers();
  const transport = new MemoryTransport(), bus = new Bus(transport, 10);
  await bus.open();
  const recovery = expect(bus.recover(20, 50)).rejects.toMatchObject({ code: 'recovery' });
  await tick();
  for (let i = 0; i < 5; i++) {
    transport.receive(Buffer.from([0])); await vi.advanceTimersByTimeAsync(10);
  }
  await recovery;
  await expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'not-ready' });
  vi.spyOn(transport, 'open').mockImplementation(() => new Promise(() => {}));
  const stuck = expect(bus.recover(10, 30)).rejects.toMatchObject({ code: 'recovery' });
  await vi.advanceTimersByTimeAsync(30); await stuck;
  await bus.close();
});

it('ignores foreign/event/bad frames without extending deadline and bounds events', async () => {
  vi.useFakeTimers();
  const transport = new MemoryTransport(), bus = new Bus(transport, 50);
  await bus.open();
  const pending = expect(bus.request(1, 0x3a)).rejects.toMatchObject({ code: 'timeout' });
  await tick();
  for (let i = 0; i < 100; i++) transport.receive(Buffer.from([0xfb, 2, 0x3a, 0, 0x37]));
  transport.receive(Buffer.from([0xfb, 1, 0xf4, 2, 0xf2]));
  transport.receive(Buffer.from([0xfb, 1, 0x3a, 0, 0]));
  expect(bus.events.length).toBe(64);
  expect(bus.issues).toContain('checksum');
  await vi.advanceTimersByTimeAsync(50); await pending;
  await bus.close();
});
