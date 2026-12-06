#!/usr/bin/env node
import { runCli } from './cli/direct.js';

const controller = new AbortController();
let signalCode: number | undefined;
const interrupt = () => { signalCode = 130; controller.abort('SIGINT'); };
const terminate = () => { signalCode = 143; controller.abort('SIGTERM'); };
process.once('SIGINT', interrupt); process.once('SIGTERM', terminate);
try {
  const result = await runCli(process.argv.slice(2), { signal: controller.signal });
  process.stdout.write(result.text);
  process.exitCode = signalCode ?? result.exitCode;
} finally {
  process.off('SIGINT', interrupt); process.off('SIGTERM', terminate);
}
