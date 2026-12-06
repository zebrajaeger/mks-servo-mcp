import { expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createApplication } from '../src/application/operations.js';
import { createServer } from '../src/mcp/server.js';
import { parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';

it('shares all 24 names and JSON input schemas with MCP without constructing ports', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  const app = createApplication(parseConfig({}), factory);
  const server = createServer(), client = new Client({ name: 'parity', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(b); await client.connect(a);
    const tools = (await client.listTools()).tools;
    expect(app.describe()).toHaveLength(24);
    for (const tool of tools) expect(app.describe().find(o => o.name === tool.name)?.inputSchema).toEqual(tool.inputSchema);
    expect(factory).not.toHaveBeenCalled();
    expect(() => app.validate('get_position', { device: 'missing' })).toThrow(/Unknown device/);
    expect(() => app.validate('factory_reset', { device: 'missing', confirm: false })).toThrow();
  } finally { await app.close(); await client.close(); await server.close(); }
});

it('checks parameter model and confirmation before opening transports', () => {
  const factory = vi.fn(() => new MemoryTransport());
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { m: { bus: 'a', address: 1, expectedModel: '42D' } } }), factory);
  expect(() => app.validate('write_parameter', { device: 'm', name: 'working_current', value: 4000 })).toThrow(/3000/);
  expect(() => app.validate('write_parameter', { device: 'm', name: 'overcurrent_protection', value: false })).toThrow(/confirm/i);
  expect(factory).not.toHaveBeenCalled();
});

it('does not construct buses while executing metadata operations', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { m: { bus: 'a', address: 1 } } }), factory);
  await app.execute('list_parameters', { device: 'm' });
  await app.execute('list_capabilities', { device: 'm' });
  expect(factory).not.toHaveBeenCalled(); await app.close();
});

it('honors device mode preconditions at runtime and reports a precondition without telegrams', async () => {
  const app = createApplication(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } }, devices: { m: { bus: 'a', address: 1 } } }), () => new MemoryTransport());
  const result = await app.execute('move_absolute', { device: 'm', positionDegrees: 1, speedRpm: 5, acceleration: 4 });
  expect(result).toMatchObject({ error: { code: 'precondition', executionState: 'not_sent' } });
  await app.close();
});
