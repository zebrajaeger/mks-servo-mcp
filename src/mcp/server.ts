import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { z } from 'zod';
import { DeviceRegistry, parseConfig } from '../device/registry.js';
import type { Configuration, TransportFactory } from '../device/registry.js';
import { CommunicationError } from '../transport/bus.js';
import { PreconditionError } from '../device/servo.js';

export function createServer(config: Configuration = parseConfig({}), factory?: TransportFactory): McpServer {
  const server = new McpServer({ name: 'mks-servo-mcp', version: '0.1.0' });
  const registry = new DeviceRegistry(config, factory);
  const device = z.string().min(1);
  const wait = z.object({ timeoutMs: z.number().finite().positive(), toleranceDegrees: z.number().finite().nonnegative() }).strict().optional();
  const motion = { device, speedRpm: z.number().int().min(1).max(3000), acceleration: z.number().int().min(0).max(255), wait };
  function register(name: string, shape: Record<string, z.ZodType>, description: string,
    handler: (args: Record<string, any>, signal: AbortSignal) => Promise<unknown>) {
    server.registerTool(name, { description, inputSchema: z.object(shape).strict() }, async (args, extra) => {
      try {
        if (typeof args.device === 'string' && !Object.hasOwn(config.devices, args.device)) throw new PreconditionError(`Unknown device: ${args.device}`);
        if (typeof args.bus === 'string' && !Object.hasOwn(config.buses, args.bus)) throw new PreconditionError(`Unknown bus: ${args.bus}`);
        const result = await handler(args, extra.signal) as Record<string, unknown>;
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
    });
  }
  register('list_devices', {}, 'List configured devices without opening ports; not a scan.', async () => ({ devices: registry.listDevices() }));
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
  const close = server.close.bind(server);
  server.server.onclose = () => {
    void registry.close().catch(error => { process.stderr.write(`Bus close failed: ${String(error)}\n`); });
  };
  server.close = async () => { try { await registry.close(); } finally { await close(); } };
  return server;
}
