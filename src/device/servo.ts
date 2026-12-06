import { decodeInt48 } from '../protocol/codec.js';
import { validateDevices } from '../transport/bus.js';
import type { Bus, DeviceConfig } from '../transport/bus.js';

export class ServoDevice {
  private readonly config: DeviceConfig;
  constructor(private readonly bus: Bus, config: DeviceConfig) {
    validateDevices([config]); this.config = { ...config };
  }
  private query(command: number) { return this.bus.request(this.config.address, command); }
  async readPosition() {
    const frame = await this.query(0x31);
    const raw = decodeInt48(frame.payload);
    return { raw: raw.toString(), degrees: Number(raw) * 360 / 16384,
      receivedAt: frame.receivedAt, coordinates: 'device-cumulative-encoder' as const,
      device: { alias: this.config.alias, port: this.config.port, address: this.config.address } };
  }
  async readEnable() {
    const frame = await this.query(0x3a);
    const raw = frame.payload[0]!;
    return { raw, enabled: raw === 0 ? false : raw === 1 ? true : null, receivedAt: frame.receivedAt };
  }
  async readStatus() {
    const frame = await this.query(0xf1);
    const raw = frame.payload[0]!;
    const states = ['query-failed', 'stopped', 'accelerating', 'decelerating', 'full-speed', 'homing', 'calibrating'];
    return { raw, meaning: states[raw] ?? null, receivedAt: frame.receivedAt };
  }
  async readMode() {
    const frame = await this.bus.request(this.config.address, 0, Buffer.from([0x82]), 0x82);
    const raw = frame.payload.length === 2 ? frame.payload.readUInt16BE() : frame.payload[0]!;
    const modes = ['CR_OPEN', 'CR_CLOSE', 'CR_vFOC', 'SR_OPEN', 'SR_CLOSE', 'SR_vFOC'];
    return { raw, supported: raw !== 65535, meaning: modes[raw] ?? null, receivedAt: frame.receivedAt };
  }
  async readVersion() {
    const frame = await this.query(0x40);
    const calibrationRaw = frame.payload[0]! >> 4;
    const hardwareRaw = frame.payload[0]! & 15;
    const models: Record<number, string> = { 1: 'S42D_485', 2: 'S42D_CAN', 3: 'S57D_485', 4: 'S57D_CAN',
      5: 'S28D_RS485', 6: 'S28D_CAN', 7: 'S35D_RS485', 8: 'S35D_CAN' };
    return { calibrationRaw, calibrated: calibrationRaw === 0 ? false : calibrationRaw === 1 ? true : null,
      hardwareRaw, model: models[hardwareRaw] ?? null, firmwareRaw: [...frame.payload.subarray(1)], receivedAt: frame.receivedAt };
  }
}
