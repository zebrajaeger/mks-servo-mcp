# MKS Servo MCP

[Deutsche Dokumentation](README_de.md)

## Status

This is a hardware-free project foundation, not a motor controller yet. Available:
a local MCP server over **stdio only**, MCP initialization, orderly shutdown on
stdin EOF or termination signals, `--help`, and clear errors for unsupported CLI
arguments. There are **no motor tools**, serial connections, or HTTP/HTTPS listeners.
Runtime diagnostics go to stderr; stdout is reserved for MCP (except explicit help).
Importing the server factory does not start a process or open a port.

Planned, not implemented: serial device communication, telemetry, basic motor
control, and extended device configuration. See `openspec/changes/` for the plans.

## Requirements and local package start

Node.js **24 or later**, npm, and Windows, Linux, or macOS are required. No adapter
or hardware configuration is needed to start or test the foundation.

The package is **not published**. `mks-servo-mcp` is a provisional local package
and executable name, not a verified available npm name. From this checkout:

```sh
npm ci
npm run build
node dist/cli.js --help
node dist/cli.js
```

The last command waits for MCP input on stdin; it is not an interactive shell.
To test the actual package locally (no publishing):

```sh
npm pack
npm exec --yes --package=./mks-servo-mcp-0.1.0.tgz -- mks-servo-mcp --help
```

The tarball includes built JavaScript, metadata, and both READMEs. It does not
include TypeScript sources, tests, manufacturer PDFs, or local agent settings.
Consumers do not need a compiler or development dependencies. A registry-based
`npx` command is only possible after a separately approved publication.

## MCP client configuration

For a client supporting the common `mcpServers` format, replace the example path
with the **absolute path** to your built checkout (Windows JSON paths need escaped
backslashes, or use forward slashes). Other clients may use a different format.

```json
{
  "mcpServers": {
    "mks-servo": {
      "command": "node",
      "args": ["/absolute/path/to/MKS-Servo-mcp/dist/cli.js"]
    }
  }
}
```

The client owns the child process and communicates through stdin/stdout. The
server currently advertises no tool capability; there are no motor actions to call.

## Hardware context and limits

The planned initial setup is two **MKS Servo 42D** units via **ZK-U485**; support
for **57D** is planned. None has been validated by this foundation. The device
supply is **12–24 V**, using a **separate power supply**; USB/RS485 is not the motor
power source. Verify the manufacturer instructions, wiring, and exact device
ratings before any real commissioning. Device firmware is **unknown and unverified**.

Hardware validation is initially planned for Windows. The software targets Windows,
Linux, and macOS; CI does not validate adapter drivers, wiring, firmware, or motion.
No real port may be opened and no motor moved without explicit user approval for
the specific action. Hardware tests require a separate invocation and approval;
no hardware suite exists yet and none runs in standard tests or CI.

## Development and tests

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:package
```

`npm test` runs hardware-free unit and stdio process integration tests; it also
builds the CLI for process tests. `test:package` builds and packs, checks the exact
file boundary, installs outside the source tree with production dependencies only,
and initializes the packaged bin entry via an MCP client. Temporary files are
cleaned even on failure. Installation requires access to the configured npm registry.
No test opens a real network listener or serial port. CI runs these gates on
Node.js 24 across Windows, Linux, and macOS; local execution alone does not prove
all three platforms passed.

Use Red–Green–Refactor: demonstrate an expected failing test before implementing
behavior, then refactor with green tests. Code identifiers and tool names are
English; project planning, OpenSpec artifacts, and `AGENTS.md` are German.
Keep both READMEs technically equivalent. See
`doc/akzeptanz-projektfundament.md` for acceptance and TDD evidence.

## Publication prerequisites

No build, test, or CI job publishes this package. `private: true` prevents accidental
publication; `UNLICENSED` records that no redistribution license has been selected
and grants no license. Before public release: decide and verify the npm name,
choose and include a license with rights review, review the tarball contents, and
explicitly authorize publication. Manufacturer PDFs remain excluded until their
redistribution rights are resolved. Firmware verification remains a separate
prerequisite for hardware claims, not for running this software foundation.
