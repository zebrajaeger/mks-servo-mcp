import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export function npm(args: string[], cwd = process.cwd()): string {
  const npmPath = process.env.npm_execpath;
  if (!npmPath) throw new Error('Run tests through npm');
  return execFileSync(process.execPath, [npmPath, ...args], {
    cwd, encoding: 'utf8', timeout: 120000,
  });
}

export async function initializeCli(entry: string, cwd = process.cwd()): Promise<void> {
  const transport = new StdioClientTransport({
    command: process.execPath, args: [entry], cwd, stderr: 'pipe',
  });
  const client = new Client({ name: 'stdio-test', version: '1.0.0' });
  let diagnostics = '';
  transport.stderr?.on('data', (data: Buffer) => { diagnostics += data.toString(); });
  try {
    await client.connect(transport);
    expectInitialized(client);
    if (!diagnostics.includes('MCP server ready')) throw new Error('Missing stderr diagnostic');
  } finally {
    await client.close();
  }
}

function expectInitialized(client: Client): void {
  if (client.getServerVersion()?.name !== 'mks-servo-mcp') throw new Error('Invalid server identity');
  if (client.getServerCapabilities()?.tools) throw new Error('Unexpected motor tools');
}

export async function runCli(entry: string, args: string[] = []) {
  const child = spawn(process.execPath, [entry, ...args], { stdio: 'pipe' });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (data: Buffer) => { stdout += data.toString(); });
  child.stderr.on('data', (data: Buffer) => { stderr += data.toString(); });
  const timer = setTimeout(() => child.kill(), 10000);
  const closed = once(child, 'close');
  child.stdin.end();
  try {
    const [code, signal] = await closed;
    return { code, signal, stdout, stderr };
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null) child.kill();
  }
}
