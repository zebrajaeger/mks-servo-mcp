# MKS Servo MCP

[Deutsche Dokumentation](README_de.md)

## Status

This is a stdio MCP foundation with a separate read-only driver, not a motor controller yet. Available:
a local MCP server over **stdio only**, MCP initialization, orderly shutdown on
stdin EOF or termination signals, `--help`, and clear errors for unsupported CLI
arguments. There are **no MCP motor tools** or HTTP/HTTPS listeners. The separate
driver supports explicit serial connections and read-only telemetry; starting MCP
does not open a serial port.
Runtime diagnostics go to stderr; stdout is reserved for MCP (except explicit help).
Importing the server factory does not start a process or open a port.

Planned, not implemented: MCP telemetry tools, basic motor control, and extended
device configuration. See `openspec/changes/` for the plans.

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
the separate read-only test below never runs in standard tests or CI.

## Separate serial driver (not exposed through MCP)

Built modules under `dist/transport/`, `dist/protocol/`, and `dist/device/`
provide the proprietary FA/FB protocol, not Modbus. Configure the port path,
baud rate and unique addresses explicitly. Use one shared `Bus` per physical port;
`validateDevices` rejects duplicate aliases/port-address pairs and conflicting baud
rates before access. Do not construct competing buses for the same port. The serial
adapter requests an exclusive OS lock; busy/access/driver failures are reported.
No scanning, broadcasts, retries, or configuration changes are performed.

ZK-U485 requires the appropriate OS driver and serial-port permissions (for example
the relevant device group on Linux). Verify A/B polarity, common reference and
termination. **38400 baud, 8N1** is the documented starting point, not detection;
match the actual device settings and disable Modbus via the device menu if needed.
Both motors may default to address 1: connect individually and assign unique menu
addresses before connecting both. Software cannot reliably detect address collisions,
power, wiring, firmware compatibility, or USB-PD negotiation. Supply **12–24 V
separately** within the actual device limits; USB/RS485 does not power the motors.

`ServoDevice` reads cumulative int48 position (`0x31`), enable (`0x3A`), operating
status (`0xF1`), mode (`0x00/0x82`), and raw version information (`0x40`). Position
returns a decimal raw string, degrees without modulo, local receive time and device
identity. 16384 counts/revolution is resolution, not absolute accuracy. The manual's
CW/CCW contradiction leaves direction unverified. Unknown states/models remain
unknown; firmware bytes are not converted into an invented version string. Reading
does not enable the motor; a disabled shaft is not necessarily mechanically free.

Each request has a deadline. Port, timeout and parser checksum/frame causes are
available separately (`CommunicationError.code`, `Bus.issues`). After timeout,
explicit `bus.recover()` closes/reopens and requires a bounded quiet period.
There are no transaction IDs: extremely late identical replies after recovery and
automatic telemetry sharing the response code cannot be distinguished. Disable
automatic telemetry externally for reliable request/response operation.

The checkout-only `scripts/hardware-read.mjs` requires a prior build, explicit
`--port`, `--addresses` (one address first, then two unique addresses), optional
`--baud`, and `--approve-read-only`. Run it separately via `npm run test:hardware:read -- ...`
only after permission for that exact port/devices. It sends only the five reads
above, prints raw evidence, and never moves or reconfigures a motor. It does not
verify rotation direction. Current hardware evidence and its limits are in
`doc/akzeptanz-serielle-geraetekommunikation.md`: one 42D responds to position,
enable, mode and status reads on COM11; version reading times out. The user reports
v1.0.9 on the display, not verified firmware bytes. The second motor and 57D remain
untested. No direction convention has been validated.

The diagnostic collects each reading as `{ok:true,value}` or `{ok:false,error}`.
Position is read first, version last. A failed reading does not erase successful
results. A timeout requires explicit bounded recovery before the next different
query; no command is retried. Failed recovery blocks remaining queries. The port
is closed on completion; any failed reading produces exit code 1 (partial results
are still printed as JSON). This behavior belongs to the separate diagnostic,
not an implicit retry/recovery policy in normal device calls.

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
