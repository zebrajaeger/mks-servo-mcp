import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createApplication } from '../application/operations.js';
import { parseConfig } from '../device/registry.js';
import type { Configuration, TransportFactory } from '../device/registry.js';

export function createServer(config: Configuration = parseConfig({}), factory?: TransportFactory): McpServer {
  const server = new McpServer({ name: 'mks-servo-mcp', version: '0.1.0' });
  const app = createApplication(config, factory);
  for (const operation of app.operations.values()) {
    server.registerTool(operation.name, { description: operation.description, inputSchema: operation.schema },
      (args, extra) => app.invoke(operation.name, args, extra.signal));
  }
  const close = server.close.bind(server);
  server.server.onclose = () => {
    void app.close().catch(error => { process.stderr.write(`Bus close failed: ${String(error)}\n`); });
  };
  server.close = async () => { try { await app.close(); } finally { await close(); } };
  return server;
}
