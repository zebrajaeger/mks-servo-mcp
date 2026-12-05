import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, expect, test, vi } from 'vitest';
import { createServer } from '../src/mcp/server.js';
import net from 'node:net';
import childProcess from 'node:child_process';

afterEach(() => vi.restoreAllMocks());

test('importing the server opens no listener and starts no process', async () => {
  const listen = vi.spyOn(net.Server.prototype, 'listen').mockImplementation(() => {
    throw new Error('Unexpected listener');
  });
  const child = vi.spyOn(childProcess, 'spawn');
  vi.resetModules();
  await import('../src/mcp/server.js');
  expect(listen).not.toHaveBeenCalled();
  expect(child).not.toHaveBeenCalled();
});

test('initializes through MCP without advertising motor tools', async () => {
  const server = createServer();
  const client = new Client({ name: 'foundation-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    expect(client.getServerVersion()?.name).toBe('mks-servo-mcp');
    expect(client.getServerCapabilities()?.tools).toBeUndefined();
  } finally {
    await client.close();
    await server.close();
  }
});
