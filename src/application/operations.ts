import { z } from 'zod';
import { DeviceRegistry, parseConfig } from '../device/registry.js';
import type { Configuration, TransportFactory } from '../device/registry.js';
import { CommunicationError } from '../transport/bus.js';
import { PreconditionError } from '../device/servo.js';
import { getParameter, listParameters, encodeParameter } from '../device/parameters.js';
import { withCancellation } from './cancellation.js';

export function createApplication(config: Configuration = parseConfig({}), factory?: TransportFactory) {
  const registry = new DeviceRegistry(config, factory);
  const operations = new Map<string, { name: string; description: string; schema: z.ZodObject;
    handler: (args: Record<string, any>, signal: AbortSignal) => Promise<unknown> }>();
  function validate(name: string, input: unknown): Record<string, any> {
    const operation = operations.get(name);
    if (!operation) throw new RangeError(`Unknown operation: ${name}`);
    const args: Record<string, any> = operation.schema.parse(input);
    if (typeof args.device === 'string' && !Object.hasOwn(config.devices, args.device)) throw new PreconditionError(`Unknown device: ${args.device}`);
    if (typeof args.bus === 'string' && !Object.hasOwn(config.buses, args.bus)) throw new PreconditionError(`Unknown bus: ${args.bus}`);
    if (name === 'read_parameter') getParameter(args.name);
    if (name === 'write_parameter') {
      const parameter = getParameter(args.name);
      const model = config.devices[args.device]!.expectedModel;
      encodeParameter(args.name, args.value, { model, confirm: args.confirm, mode: parameter.modes?.[0] }, args.persistence);
    }
    return args;
  }
  const device = z.string().min(1);
  const wait = z.object({ timeoutMs: z.number().finite().positive(), toleranceDegrees: z.number().finite().nonnegative() }).strict().optional();
  const motion = { device, speedRpm: z.number().int().min(1).max(3000), acceleration: z.number().int().min(0).max(255), wait };
  function register(name: string, shape: Record<string, z.ZodType>, description: string,
    handler: (args: Record<string, any>, signal: AbortSignal) => Promise<unknown>) {
    operations.set(name, { name, description, schema: z.object(shape).strict(), handler });
  }
  async function invoke(name: string, input: unknown, signal: AbortSignal = new AbortController().signal) {
    let args = input as Record<string, any>;
      try {
        args = validate(name, input);
        const result = await operations.get(name)!.handler(args, signal) as Record<string, unknown>;
        return { content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result,
          ...(result.state === 'unknown' || result.state === 'rejected' || result.prepared === false ? { isError: true } : {}) };
      } catch (cause) {
        const code = cause instanceof CommunicationError ? cause.code
          : typeof args.device === 'string' && !Object.hasOwn(config.devices, args.device) ? 'unknown_device'
          : typeof args.bus === 'string' && !Object.hasOwn(config.buses, args.bus) ? 'unknown_bus'
          : cause instanceof PreconditionError ? 'precondition' : cause instanceof RangeError ? 'range' : 'device_error';
        const result = { error: { code,
          message: cause instanceof Error ? cause.message : String(cause), device: args.device ?? null,
          bus: args.bus ?? null, operation: name,
          executionState: cause instanceof PreconditionError || cause instanceof RangeError ? 'not_sent' : 'unknown' } };
        return { isError: true, content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
      }
  }
  register('list_devices', {}, 'List configured devices without opening ports; not a scan.', async () => ({ devices: registry.listDevices() }));
  register('change_address', { device, address: z.number().int().min(1).max(255), confirm: z.literal(true) },
    'Exclusive bus maintenance; one address write, bounded read-only verification; runtime mapping only, no configuration file edits.',
    async a => registry.changeAddress(a.device, a.address, a.confirm));
  register('change_baud_rate', { device, baudRate: z.number().int().positive(), confirm: z.literal(true), isolated: z.literal(true) },
    'Exclusive isolated single-device bus maintenance; replaces host transport and probes only new/old baud; configuration file unchanged.',
    async a => registry.changeBaudRate(a.device, a.baudRate, a.confirm, a.isolated));
  register('configure_heartbeat', { device, mode: z.enum(['device_only', 'managed', 'disabled']),
    timeoutMs: z.number().int().min(0).max(0xffffffff), intervalMs: z.number().int().positive().optional(), confirm: z.literal(true) },
    'Explicit firmware-dependent communication protection; managed reads share the normal queue. Shutdown does not disable device protection; no certified safety or real-time guarantee.',
    async a => registry.configureHeartbeat(a.device, a.mode, a.timeoutMs, a.intervalMs, a.confirm));
  register('calibrate_encoder', { device, confirm: z.literal(true), unloaded: z.literal(true) },
    'Calibrate only with explicitly confirmed unloaded shaft; device restarts; preparation/reference invalidated.',
    async a => (await registry.connect(a.device)).calibrateEncoder(a.confirm, a.unloaded));
  register('clear_stall', { device, confirm: z.literal(true) }, 'Explicitly clear stall without enable or motion; stall may recur.',
    async a => (await registry.connect(a.device)).clearStall(a.confirm));
  register('home', { device, mode: z.enum(['origin', 'coordinate']), timeoutMs: z.number().finite().positive().max(0x7fffffff), confirm: z.literal(true) },
    'Homing requires explicit preparation, enable and consciously read reference parameters. Observation timeout/cancellation does not stop motion.',
    async (a, signal) => (await registry.connect(a.device)).home(a.mode, a.timeoutMs, a.confirm, signal));
  register('restart_device', { device, confirm: z.literal(true) }, 'Restart invalidates preparation/reference; no automatic enable, reconnect or motion replay.',
    async a => (await registry.connect(a.device)).resetDevice('restart', a.confirm));
  register('factory_reset', { device, confirm: z.literal(true) }, 'Restore defaults and restart; communication settings may change. No automatic reconfiguration or motion.',
    async a => (await registry.connect(a.device)).resetDevice('factory_reset', a.confirm));
  register('list_parameters', { device }, 'List parameter metadata without ports; firmware and hardware validation remain unknown.', async () => ({ parameters: listParameters() }));
  register('list_capabilities', { device }, 'Distinguish documented functions, software implementation and hardware evidence; not a hardware probe.', async a => ({
    firmware: 'unknown', hardwareValidated: false, modbus: 'deferred', parameters: listParameters(),
    documented: 'RS485 and Modbus manuals V1.0.9; see doc/befehlsabdeckung.md',
    maintenance: 'implemented_not_hardware_validated', heartbeat: registry.heartbeatStatus(a.device), evidence: 'doc/akzeptanz-erweiterte-geraetekontrolle.md',
  }));
  register('read_parameter', { device, name: z.string().min(1) }, 'Read catalogued parameter; unsupported readback is not a value.', async a => {
    getParameter(a.name);
    return (await registry.connect(a.device)).readParameter(a.name);
  });
  register('write_parameter', { device, name: z.string().min(1), value: z.unknown(),
    persistence: z.enum(['saved', 'volatile']).optional(), confirm: z.boolean().optional() },
  'Explicit typed parameter write. Protection/reference changes require confirm. Unknown persistence cannot be promised. No maintenance backdoor.', async a => {
    const parameter = getParameter(a.name);
    const expected = config.devices[a.device]!.expectedModel;
    const model = expected === '42D' || expected === '57D' ? expected : undefined;
    // Validate shape, persistence, confirmation and configured model before opening.
    encodeParameter(a.name, a.value, { model, confirm: a.confirm, mode: parameter.modes?.[0] }, a.persistence);
    const servo = await registry.connect(a.device);
    const mode = parameter.modes ? (await servo.readMode()).meaning ?? undefined : undefined;
    return servo.writeParameter(a.name, a.value, { model, mode, confirm: a.confirm }, a.persistence);
  });
  register('get_diagnostics', { device }, 'Read speed, pulses, raw position, error, homing, stall and inputs; preserve partial errors; no automatic recovery.',
    async a => (await registry.connect(a.device)).getDiagnostics());
  register('get_device_info', { device }, 'Read raw version/hardware; absent replies remain unknown.', async a => (await registry.connect(a.device)).readVersion());
  register('get_position', { device }, 'Read cumulative coordinates, not guaranteed mechanical accuracy.', async a => {
    const servo = await registry.connect(a.device);
    return { ...await servo.readPosition(), reference: servo.referenceStatus() };
  });
  register('get_status', { device }, 'Read enable, mode, state and session reference.', async a => {
    const servo = await registry.connect(a.device);
    return { enable: await servo.readEnable(), mode: await servo.readMode(), status: await servo.readStatus(), reference: servo.referenceStatus() };
  });
  register('prepare_device', { device, mode: z.enum(['SR_OPEN', 'SR_CLOSE', 'SR_vFOC']) }, 'Explicit bus mode and response policy; no enable, zero, current or protection changes.', async a => (await registry.connect(a.device)).prepare(a.mode));
  register('set_enabled', { device, enabled: z.boolean() }, 'Explicit enable/disable, requires verified preparation.', async a => (await registry.connect(a.device)).setEnabled(a.enabled));
  register('set_zero', { device, confirm: z.literal(true) }, 'Set current position to logical zero; not homing.', async a => (await registry.connect(a.device)).setZero(a.confirm));
  register('move_absolute', { ...motion, positionDegrees: z.number().finite() }, 'Absolute move requires zero. Accepted is not completed. Cancelling observation does not stop motion.', async (a, signal) => (await registry.connect(a.device)).move('absolute', a.positionDegrees, a.speedRpm, a.acceleration, a.wait, signal));
  register('move_relative', { ...motion, deltaDegrees: z.number().finite() }, 'Relative move. Cancelling observation does not stop motion.', async (a, signal) => (await registry.connect(a.device)).move('relative', a.deltaDegrees, a.speedRpm, a.acceleration, a.wait, signal));
  register('stop', { device, mode: z.enum(['decelerate', 'immediate']), acceleration: z.number().int().min(1).max(255).optional() }, 'Bus stop, not hardware emergency stop; immediate stop above 1000 RPM discouraged. Decelerate requires acceleration.', async a => (await registry.connect(a.device)).stop(a.mode, a.acceleration));
  register('reconnect_bus', { bus: z.string().min(1) }, 'Explicit recovery; invalidates preparation and reference on this bus.', async a => {
    await registry.bus(a.bus).recover(); return { recovered: true, bus: a.bus };
  });
  return { registry, operations, validate, invoke,
    async execute(name: string, input: unknown, signal?: AbortSignal) {
      const response = await withCancellation(signal ?? new AbortController().signal, () => invoke(name, input, signal));
      const result = response.structuredContent;
      const args = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
      const busId = args.bus ?? config.devices[args.device]?.bus;
      const cause = busId ? registry.communicationError(busId) : undefined;
      if (cause instanceof CommunicationError) return { ...result, communicationError: { code: cause.code, message: cause.message } };
      return result;
    },
    describe: () => [...operations.values()].map(({ name, description, schema }) => ({ name, description,
      inputSchema: z.toJSONSchema(schema, { target: 'draft-7', unrepresentable: 'any' }) })),
    close: () => registry.close() };
}
