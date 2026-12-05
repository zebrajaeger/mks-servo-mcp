#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './mcp/server.js';

async function main(args: string[]): Promise<void> {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    process.stdout.write('Usage: mks-servo-mcp [--help]\nLocal stdio MCP server; no motor tools available.\n');
    return;
  }
  if (args.length > 0) throw new Error(`Unknown argument: ${args[0]}`);

  const server = createServer();
  const transport = new StdioServerTransport();
  let closing = false;
  const shutdown = async (): Promise<void> => {
    if (closing) return;
    closing = true;
    process.stdin.off('end', onEnd);
    process.off('SIGINT', onEnd);
    process.off('SIGTERM', onEnd);
    await server.close();
    process.stdin.pause();
  };
  const onEnd = (): void => {
    void shutdown().catch(reportError);
  };
  process.stdin.once('end', onEnd);
  process.once('SIGINT', onEnd);
  process.once('SIGTERM', onEnd);
  await server.connect(transport);
  process.stderr.write('MCP server ready (stdio; no motor tools).\n');
}

function reportError(error: unknown): void {
  process.stderr.write(`mks-servo-mcp: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}

await main(process.argv.slice(2)).catch(reportError);
