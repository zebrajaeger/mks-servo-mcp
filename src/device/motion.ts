export function quantizeMotion(degrees: number, speedRpm: number, acceleration: number) {
  if (!Number.isFinite(degrees)) throw new RangeError('Finite angle required');
  if (!Number.isInteger(speedRpm) || speedRpm < 1 || speedRpm > 3000) throw new RangeError('speedRpm must be 1..3000');
  if (!Number.isInteger(acceleration) || acceleration < 0 || acceleration > 255) throw new RangeError('acceleration must be 0..255');
  const scaled = degrees * 16384 / 360;
  const raw = Math.sign(scaled) * Math.floor(Math.abs(scaled) + 0.5);
  if (raw < -2147483648 || raw > 2147483647) throw new RangeError('int32 coordinate overflow');
  const encodedDegrees = raw * 360 / 16384;
  const payload = Buffer.alloc(7);
  payload.writeUInt16BE(speedRpm); payload[2] = acceleration; payload.writeInt32BE(raw, 3);
  return { requestedDegrees: degrees, raw, encodedDegrees, quantizationErrorDegrees: encodedDegrees - degrees, payload };
}
