/** Deliberately separate from npm test and CI. Never scans or changes a device. */
import { parseArgs } from 'node:util';
import { Bus, validateDevices } from '../dist/transport/bus.js';
import { SerialTransport } from '../dist/transport/serial.js';
import { collectTelemetry } from '../dist/device/diagnostics.js';

const { values } = parseArgs({ options: {
  port: { type: 'string' }, addresses: { type: 'string' }, baud: { type: 'string', default: '38400' },
  'approve-read-only': { type: 'boolean', default: false },
} });
if (!values['approve-read-only'] || !values.port || !values.addresses) {
  throw new Error('Requires --port <explicit path> --addresses <1 or 1,2> --approve-read-only. Obtain permission for these devices first.');
}
const addresses = values.addresses.split(',').map(Number);
if (addresses.length < 1 || addresses.length > 2) throw new Error('Test exactly one, then two explicitly addressed devices');
const devices = addresses.map(address => ({ alias: `servo-${address}`, port: values.port, address, baudRate: Number(values.baud) }));
validateDevices(devices);
for (const config of devices) {
  const bus = new Bus(new SerialTransport(values.port, Number(values.baud)), 1000);
  try {
    const readings = await collectTelemetry(bus, config);
    console.log(JSON.stringify({ device: config, readings,
      direction: 'unverified; no motion is requested by this test' }));
    if (Object.values(readings).some(result => !result.ok)) process.exitCode = 1;
  } catch (cause) {
    console.error(JSON.stringify({ device: config, error: cause instanceof Error ? cause.message : String(cause) }));
    process.exitCode = 1;
  }
}
