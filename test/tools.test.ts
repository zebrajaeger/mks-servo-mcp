import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { expect, it } from 'vitest';
import { createServer } from '../src/mcp/server.js';
import { parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';

it('advertises validated tools and structured unknown-device errors', async () => {
  const server = createServer();
  const client = new Client({ name: 'test', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(b); await client.connect(a);
    const tools = await client.listTools();
    expect(tools.tools.map(t => t.name).sort()).toEqual(['list_devices', 'get_device_info', 'get_status',
      'get_position', 'prepare_device', 'set_enabled', 'set_zero', 'move_absolute', 'move_relative', 'stop', 'reconnect_bus',
      'list_capabilities', 'list_parameters', 'read_parameter', 'write_parameter', 'get_diagnostics', 'change_address', 'change_baud_rate', 'configure_heartbeat',
      'calibrate_encoder', 'clear_stall', 'home', 'restart_device', 'factory_reset'].sort());
    expect((await client.callTool({ name: 'list_devices', arguments: {} })).structuredContent).toEqual({ devices: [] });
    expect(await client.callTool({ name: 'get_position', arguments: { device: 'missing' } })).toMatchObject({
      isError: true, structuredContent: { error: { executionState: 'not_sent', device: 'missing' } },
    });
    expect((await client.callTool({ name: 'set_zero', arguments: { device: 'a', confirm: false } })).isError).toBe(true);
  } finally { await client.close(); await server.close(); }
});

it('closes configured ports when the MCP client disconnects without explicit server.close', async () => {
  let transport: MemoryTransport | undefined;
  const server = createServer(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { motor: { bus: 'a', address: 1 } } }), () => {
    transport = new MemoryTransport();
    transport.write = async () => { transport!.receive(Buffer.from([0xfb, 1, 0x31, 0, 0, 0, 0, 0, 0, 0x2d])); };
    return transport;
  });
  const client = new Client({ name: 'close', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b); await client.connect(a);
  await client.callTool({ name: 'get_position', arguments: { device: 'motor' } });
  expect(transport?.isOpen).toBe(true);
  await client.close();
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(transport?.isOpen).toBe(false);
  await server.close();
});

it('isolates failed buses and never opens hardware for listing or invalid schemas', async () => {
  const server = createServer(parseConfig({ buses: {
    bad: { port: 'bad', baudRate: 38400, timeoutMs: 10 }, good: { port: 'good', baudRate: 38400 },
  }, devices: { bad: { bus: 'bad', address: 1 }, good: { bus: 'good', address: 1 } } }), port => {
    const transport = new MemoryTransport();
    if (port === 'good') transport.write = async () => { transport.receive(Buffer.from([0xfb, 1, 0x31, 0, 0, 0, 0, 0, 0, 0x2d])); };
    return transport;
  });
  const client = new Client({ name: 'isolation', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(b); await client.connect(a);
    expect((await client.callTool({ name: 'get_position', arguments: { device: 'bad' } })).isError).toBe(true);
    expect((await client.callTool({ name: 'get_position', arguments: { device: 'good' } })).structuredContent).toMatchObject({ raw: '0' });
  } finally { await client.close(); await server.close(); }
});
