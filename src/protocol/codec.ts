export function checksum(bytes: Iterable<number>): number {
  let sum = 0;
  for (const byte of bytes) sum = (sum + byte) & 0xff;
  return sum;
}

export function validateAddress(address: number): void {
  if (!Number.isInteger(address) || address < 1 || address > 255) throw new RangeError('address must be 1..255 (no broadcast)');
}

export function encodeRequest(address: number, command: number, payload = Buffer.alloc(0)): Buffer {
  validateAddress(address);
  if (!Number.isInteger(command) || command < 0 || command > 255) throw new RangeError('command must be a byte');
  const body = Buffer.concat([Buffer.from([0xfa, address, command]), payload]);
  return Buffer.concat([body, Buffer.from([checksum(body)])]);
}

export function decodeInt48(bytes: Buffer): bigint {
  if (bytes.length !== 6) throw new RangeError('int48 requires six bytes');
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value & (1n << 47n) ? value - (1n << 48n) : value;
}

export function encodeInt48(value: bigint): Buffer {
  if (value < -(1n << 47n) || value >= (1n << 47n)) throw new RangeError('int48 overflow');
  const bytes = Buffer.alloc(6);
  bytes.writeIntBE(Number(value), 0, 6);
  return bytes;
}
