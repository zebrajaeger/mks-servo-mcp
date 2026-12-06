import { expect, it, vi } from 'vitest';
import { peer } from './fixtures/control-peer.js';
import { checksum } from '../src/protocol/codec.js';

it('rejects calibration without confirmed unloaded shaft and decodes progress without claiming completion', async () => {
  const { registry, transport } = peer();
  const servo = registry.device('motor');
  await expect(servo.calibrateEncoder(true, false)).rejects.toThrow(/unloaded/i);
  expect(transport.writes).toEqual([]);
  await registry.connect('motor');
  vi.spyOn(transport, 'write').mockImplementation(async bytes => {
    expect([...bytes.subarray(2, -1)]).toEqual([0x80, 0]);
    transport.receive(Buffer.from([0xfb, 1, 0x80, 0, 0x7c]));
  });
  try { expect(await servo.calibrateEncoder(true, true)).toMatchObject({ state: 'accepted', referenced: false }); }
  finally { await registry.close(); }
});

it('requires confirmation for resets, invalidates preparation/reference and never replays motion', async () => {
  for (const action of ['restart', 'factory_reset'] as const) {
    const { registry, transport } = peer();
    const servo = await registry.connect('motor');
    await servo.prepare('SR_CLOSE'); await servo.setZero(true);
    const before = transport.writes.length;
    await expect(servo.resetDevice(action, false)).rejects.toThrow(/confirm/i);
    expect(transport.writes).toHaveLength(before);
    expect(await servo.resetDevice(action, true)).toMatchObject({ state: 'accepted', referenced: false });
    await expect(servo.setEnabled(true)).rejects.toThrow(/prepare/i);
    expect(transport.writes.slice(before).map(b => b[2])).toEqual([action === 'restart' ? 0x41 : 0x3f]);
    await registry.close();
  }
});

it('decodes clear-stall result without changing enable or auto-retrying', async () => {
  const { registry, transport } = peer(); const servo = await registry.connect('motor');
  try {
    await expect(servo.clearStall(false)).rejects.toThrow(/confirm/i);
    expect(await servo.clearStall(true)).toMatchObject({ state: 'accepted' });
    expect(transport.writes.map(b => b[2])).toEqual([0x3d]);
  } finally { await registry.close(); }
});

it('invalidates preparation after a calibration timeout without automatically recovering', async () => {
  const { registry, transport } = peer(); const servo = await registry.connect('motor');
  await servo.prepare('SR_CLOSE'); await servo.setZero(true);
  vi.spyOn(transport, 'write').mockImplementation(async () => { throw new Error('disconnected'); });
  try {
    expect(await servo.calibrateEncoder(true, true)).toMatchObject({ state: 'unknown', referenced: false });
    await expect(servo.setEnabled(true)).rejects.toThrow(/prepare/i);
  } finally { await registry.close(); }
});

it('requires consciously prepared reference parameters and distinguishes homing acceptance from observed completion', async () => {
  const { registry, transport } = peer(); const servo = await registry.connect('motor');
  try {
    await servo.prepare('SR_CLOSE'); await servo.setEnabled(true);
    await expect(servo.home('origin', 100, true)).rejects.toThrow(/reference parameters/i);
    const original = vi.mocked(transport.write).getMockImplementation()!;
    vi.spyOn(transport, 'write').mockImplementation(async bytes => {
      const code = bytes[2] === 0 ? bytes[3]! : bytes[2]!;
      if ([0x90, 0x94, 0x9e, 0x9a, 0x91, 0x3b].includes(code)) {
        const values: Record<number, number[]> = { 0x90: [0, 0, 0, 100, 0], 0x94: [0, 0, 32, 0, 0, 2, 88],
          0x9e: [0], 0x9a: [0, 2, 0, 0], 0x91: [1], 0x3b: [1, 1] };
        const body = Buffer.from([0xfb, 1, code, ...values[code]!]);
        queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
      } else await original(bytes);
    });
    for (const name of ['homing_motion', 'homing_origin', 'homing_port_mapping', 'single_turn_homing']) await servo.readParameter(name);
    expect(await servo.home('origin', 100, true)).toMatchObject({ state: 'completed', referenced: true });
  } finally { await registry.close(); }
});

it('does not pretend mechanical standstill on an expired homing observation', async () => {
  const { registry, transport } = peer(); const servo = await registry.connect('motor');
  try {
    await servo.prepare('SR_CLOSE'); await servo.setEnabled(true);
    const original = vi.mocked(transport.write).getMockImplementation()!;
    vi.spyOn(transport, 'write').mockImplementation(async bytes => {
      const code = bytes[2] === 0 ? bytes[3]! : bytes[2]!;
      const values: Record<number, number[]> = { 0x90: [0, 0, 0, 100, 0], 0x94: [0, 0, 32, 0, 0, 2, 88],
        0x9e: [0], 0x9a: [0, 2, 0, 0], 0x91: [1], 0x3b: [0, 0] };
      if (values[code]) {
        const body = Buffer.from([0xfb, 1, code, ...values[code]!]);
        queueMicrotask(() => transport.receive(Buffer.concat([body, Buffer.from([checksum(body)])])));
      } else await original(bytes);
    });
    for (const name of ['homing_motion', 'homing_origin', 'homing_port_mapping', 'single_turn_homing']) await servo.readParameter(name);
    expect(await servo.home('origin', 10, true)).toMatchObject({ state: 'unknown', reason: 'deadline', warning: expect.stringMatching(/motion/i) });
  } finally { await registry.close(); }
});
