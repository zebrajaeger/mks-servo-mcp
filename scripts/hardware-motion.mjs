/** Opt-in acceptance only. Never called by CI or npm test. */
import { parseArgs } from 'node:util';
import { DeviceRegistry, parseConfig } from '../dist/device/registry.js';
const { values } = parseArgs({ options: {
  port: { type: 'string' }, address: { type: 'string' }, baud: { type: 'string', default: '38400' },
  degrees: { type: 'string' }, 'speed-rpm': { type: 'string' }, acceleration: { type: 'string' },
  'approve-motion-and-configuration': { type: 'boolean', default: false },
} });
if (!values['approve-motion-and-configuration'] || !values.port || !values.address || !values.degrees || !values['speed-rpm'] || !values.acceleration) {
  throw new Error('Requires explicit port/address/degrees/speed-rpm/acceleration and --approve-motion-and-configuration; obtain permission for the exact mechanical setup and mode/response/zero/enable changes first.');
}
const degrees = Number(values.degrees), speed = Number(values['speed-rpm']), acceleration = Number(values.acceleration);
if (!Number.isFinite(degrees) || Math.abs(degrees) > 10 || degrees === 0 || !Number.isInteger(speed) || speed < 1 || speed > 10 || !Number.isInteger(acceleration) || acceleration < 1 || acceleration > 255) {
  throw new Error('Acceptance script only: nonzero angle up to 10 degrees, 1..10 RPM, acceleration 1..255');
}
const registry = new DeviceRegistry(parseConfig({ buses: { acceptance: {
  port: values.port, baudRate: Number(values.baud), timeoutMs: 1000,
} }, devices: { motor: { bus: 'acceptance', address: Number(values.address) } } }));
try {
  const servo = await registry.connect('motor');
  console.log(JSON.stringify({ step: 'before', position: await servo.readPosition(), enable: await servo.readEnable(), mode: await servo.readMode() }));
  const prepared = await servo.prepare('SR_vFOC');
  console.log(JSON.stringify({ step: 'prepare', ...prepared }));
  if (!prepared.prepared) throw new Error('Preparation not verified; no enable/motion');
  console.log(JSON.stringify({ step: 'disable-before-zero', ...await servo.setEnabled(false) }));
  console.log(JSON.stringify({ step: 'zero', ...await servo.setZero(true) }));
  console.log(JSON.stringify({ step: 'enable', ...await servo.setEnabled(true) }));
  const move = await servo.move('absolute', degrees, speed, acceleration, { timeoutMs: 10000, toleranceDegrees: 0.2 });
  console.log(JSON.stringify({ step: 'move', ...move }));
  if (move.state !== 'completed') throw new Error('Motion outcome not confirmed; no implicit recovery/stop/disable after communication failure. Inspect mechanics.');
  console.log(JSON.stringify({ step: 'explicit-stop', ...await servo.stop('decelerate', acceleration) }));
  console.log(JSON.stringify({ step: 'disable', ...await servo.setEnabled(false) }));
  console.log(JSON.stringify({ step: 'after', position: await servo.readPosition(),
    manualCheck: 'Manually rotate only when mechanically safe; read position separately. No absolute accuracy or CW/CCW claim.' }));
} finally { await registry.close(); }
