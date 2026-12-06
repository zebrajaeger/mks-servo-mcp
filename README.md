# MKS Servo MCP

## Direct CLI and local sequences

`mks-servo-mcp [--config devices.json]` remains the stdio MCP server. The additional
`mks-servo` executable runs the same 24 operations directly with one JSON result
on stdout and diagnostics on stderr. No network service or interactive prompts.

```sh
mks-servo operations
mks-servo --config devices.json call get_position --args '{"device":"axis"}'
mks-servo --config devices.json validate examples/read-sequence.json
mks-servo --config devices.json run examples/read-sequence.json
```

In a checkout, build first and substitute `node dist/direct-cli.js`. JSON quoting
depends on the shell. Configuration is unchanged. `operations` lists input schemas
without hardware; `validate` checks the whole plan before ports but cannot verify
device preconditions. Examples and the [full CLI reference](doc/cli-und-ablaeufe.md)
are checkout documentation, not included in the tarball.

Separate `call` processes do not share preparation/reference. Use one `run` for
explicit prepare/enable/zero/motion sequences. Managed heartbeat is rejected in
single calls; in a plan it lives only as long as that process. Do not run MCP and
CLI against the same exclusively owned port. No implicit preparation or recovery.

Plan version 1: required `schemaVersion:1`, positive integer `timeoutMs` up to
86400000, up to 1000 uniquely named steps, file at most 1 MiB. A step has either
`operation`/`args` or `delayMs`, optionally nondecreasing `atMs` (earliest monotonic
offset) and `maxLatenessMs`. Late starts outside the budget abort without sending.
The final journal includes actual timing, original results and skipped steps.
This avoids agent roundtrips but **does not guarantee hard real-time**.

Exit codes: 0 success, 2 invalid input/static precondition, 3 runtime rejection,
partial/unverified outcome or timing failure, 4 communication/lifecycle failure,
130 SIGINT, 143 SIGTERM. Accepted is not completed. First failure stops following
steps. **No automatic stop, disable, restore, rollback or resume**; a final explicit
stop step will not run after an earlier failure. Abort does not stop mechanical
motion. Shutdown ends host timers but does not disable device protection.

`examples/motion-sequence.json` is **MOVING AND CONFIGURATION-CHANGING** and needs
concrete separate hardware approval. Examples are validated, never executed on
real hardware by standard tests. This CLI change adds no hardware evidence.

## Extended control

The OpenSpec implementation is complete. Selected hardware acceptance on one
42D covers read diagnostics, a reversible screen-off write, managed/device-only
heartbeat configuration without motion, and address maintenance 1→2→1.
All changed values were restored and COM11 closed. This does not validate
heartbeat stopping under motion, every maintenance tool, or 57D support;
the detailed limitations in the acceptance report take precedence over earlier
implementation-stage statements below. Firmware remains display-reported v1.0.9.

Five additional MCP tools are available: `list_capabilities`, `list_parameters`,
`read_parameter`, `write_parameter`, and `get_diagnostics`. The parameter catalog
covers motor current, holding current, microsteps, En level, pulse direction,
interpolation, display/key lock, user ID, PID, protection and homing configuration.
Dedicated address/baud maintenance, managed heartbeat and homing/reset actions
are implemented in software; only the selected operations above have hardware evidence. Listing capabilities does not open ports.

Writes report acknowledgement separately from readback verification. Explicit
`confirm: true` is required for protection and reference configuration. Model-
dependent current limits require configured `expectedModel: "42D"` or `"57D"`;
this is an operator-supplied assumption, not automatic hardware identification.
Working current supports `saved`/`volatile`; other persistence is unknown and
explicit persistence requests are rejected. Hardware validation remains separate:
one read-only observation confirms byte 0 for 256 microsteps on one 42D, not
write behavior or 57D support. See [coverage catalog](doc/befehlsabdeckung.md)
and [acceptance evidence](doc/akzeptanz-erweiterte-geraetekontrolle.md).

Ambiguous multi-byte parameter replies fail with communication code `ambiguous`
and require explicit bus recovery. A checksum-valid short `FFFF` sentinel can
also be a longer value's prefix; it is never accepted as verified readback.
An already acknowledged write remains acknowledged but unverified. No retry,
automatic recovery or rollback is performed.

Maintenance tools: `change_address`, `change_baud_rate`, `configure_heartbeat`,
`calibrate_encoder`, `clear_stall`, `home`, `restart_device`, `factory_reset`.
All require `confirm: true`; calibration additionally requires `unloaded: true`.
Baud changes require exactly one configured device and `isolated: true` for
physical isolation. Runtime address/baud changes do not modify configuration files.
Unresolved identity requires restarting with independently verified configuration.

Heartbeat modes are `device_only`, `managed`, `disabled`; `timeoutMs` is a raw
uint32 millisecond protection time. `managed` requires `intervalMs` plus the
configured bus deadline budget to be smaller than device time. Heartbeats use
normal queued reads; failures stop host scheduling without reconnecting or
resuming motion. Shutdown stops timers without disabling device protection.
This is neither hard real-time nor a certified emergency stop.

Before `home`, explicitly prepare/enable the device and consciously read all four
reference parameter groups. Choose `origin` or `coordinate` and finite `timeoutMs`;
coordinate homing also requires a valid reference. Timeout/cancellation does not
stop mechanical motion. Reset-like actions invalidate preparation/reference and
never automatically enable or replay a move. See the [parameter reference](doc/parameterreferenz.md)
and [separate hardware profiles](doc/hardwaretestprofile.md). Standard tests are hardware-free.


## MCP basic control (current)

Eleven tools are now implemented over stdio only: `list_devices`, `get_device_info`,
`get_status`, `get_position`, `prepare_device`, `set_enabled`, `set_zero`,
`move_absolute`, `move_relative`, `stop`, `reconnect_bus`. This section supersedes
the historical foundation status below. No hardware movement has been validated
for this change. Extended device configuration remains planned.

Start with `node dist/cli.js --config devices.json`. Without configuration the
device list is empty; startup/listing opens no ports. Example JSON:

```json
{
  "buses": { "main": { "port": "COM11", "baudRate": 38400, "timeoutMs": 1000 } },
  "devices": { "left": { "bus": "main", "address": 1 } }
}
```

Bus IDs and device aliases are unique; never configure COM10 for this setup.
Add a second device only after assigning a distinct address; it is currently absent.
`expectedModel` is optional metadata, not proof of detected hardware compatibility.
The operator must verify actual model/firmware. Device errors do not terminate MCP.

Explicit workflow: `prepare_device({device:"left",mode:"SR_vFOC"})` sets bus mode,
responses on and active notifications off, then reads both back. It does not
enable, zero, change current or protection. Partial preparation is reported.
It sends no enable command, but switching control modes can change physical enable
state: enable before/after is reported, not guaranteed unchanged. Explicitly disable
and verify before setting zero if required by the setup. The acceptance script now
does this; exact-zero readback previously failed while enabled and succeeded disabled.
Then `set_zero({device:"left",confirm:true})` sets and verifies logical zero (not
physical homing), and `set_enabled({device:"left",enabled:true})` explicitly enables.
`move_absolute` uses `positionDegrees`; `move_relative` uses `deltaDegrees`; both
require `speedRpm` (integer 1..3000) and `acceleration` (device code 0..255).
Degrees round to encoder coordinates, ties away from zero; signed int32 limits
apply without modulo. Results include requested/encoded angle and quantization.
Absolute moves require a confirmed session zero, invalidated on recovery/restart.
Unnoticed external device resets cannot always be detected.

Default motion result is `accepted`, not arrival. Optional
`wait:{timeoutMs:10000,toleranceDegrees:0.2}` polls position and stopped status.
Only observed arrival is `completed`; rejection, limit and unknown execution are
distinct. Replacement supersedes old observation. Cancellation, timeout and server
exit **do not automatically stop or disable the motor**. Motion can continue.
`stop` takes `mode:"decelerate"` with acceleration 1..255 or `mode:"immediate"`;
it is prioritized behind the active exchange, not a real-time hardware emergency
stop. Immediate stop above 1000 RPM is discouraged by the manufacturer. A failed
bus can make stopping impossible. Existing device heartbeat settings are untouched.

The separate checkout-only `test:hardware:motion` requires explicit port, address,
degrees, speed-rpm, acceleration and `--approve-motion-and-configuration`. Obtain
permission for the exact mechanical setup and mode/response/zero/enable changes
first. Its acceptance limits are 10 degrees/10 RPM, not general driver limits.
One approved +5-degree/5-RPM run on COM11 completed within the requested 0.2-degree
observation tolerance, followed by accepted stop and confirmed disable. This is not
an absolute-accuracy test; after disable the measured position changed. Manual
rotation/direction and a second device remain pending. See the acceptance report.
It prepares, zeros, enables, moves, observes, explicitly stops and disables on the
successful path. Failure does not trigger unrequested motor commands. Manual
rotation and subsequent position reading remain a separate safe operator step.
Encoder resolution and a tolerance setting do not guarantee absolute accuracy.
One 42D has read-only evidence; display v1.0.9 is user-reported, version read times
out, direction and second motor/57D remain unverified.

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
