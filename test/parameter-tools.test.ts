import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { expect, it, vi } from 'vitest';
import { createServer } from '../src/mcp/server.js';
import { parseConfig } from '../src/device/registry.js';
import { MemoryTransport } from '../src/transport/memory.js';

it('lists honest capabilities without ports and rejects invalid writes before opening', async () => {
  const factory = vi.fn(() => new MemoryTransport());
  const server = createServer(parseConfig({ buses: { a: { port: 'fake', baudRate: 38400 } },
    devices: { m: { bus: 'a', address: 1, expectedModel: '42D' } } }), factory);
  const client = new Client({ name: 'parameters', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(b); await client.connect(a);
    expect((await client.callTool({ name: 'list_parameters', arguments: { device: 'm' } })).structuredContent)
      .toMatchObject({ parameters: expect.any(Array) });
    expect((await client.callTool({ name: 'list_capabilities', arguments: { device: 'm' } })).structuredContent)
      .toMatchObject({ hardwareValidated: false, firmware: 'unknown', modbus: 'deferred' });
    for (const args of [
      { name: 'missing', value: 1 }, { name: 'working_current', value: 4000 },
      { name: 'microsteps', value: 16, persistence: 'volatile' }, { name: 'overcurrent_protection', value: false },
      { name: 'address', value: 2 },
    ]) expect((await client.callTool({ name: 'write_parameter', arguments: { device: 'm', ...args } })).isError).toBe(true);
    expect(factory).not.toHaveBeenCalled();
  } finally { await client.close(); await server.close(); }
});
