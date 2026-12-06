export interface Parameter {
  readonly name: string;
  readonly command: number;
  readonly readable: boolean;
  readonly writable: boolean;
  readonly unit: string;
  readonly values: string;
  readonly limits: string;
  readonly sideEffect: string;
  readonly persistence: 'unknown' | 'saved/volatile';
  readonly hardwareValidated: false;
  readonly firmware: 'unknown';
  readonly width: number;
  readonly directRead?: boolean;
  readonly confirm?: boolean;
  readonly modes?: readonly string[];
  readonly source: { manual: 'RS485 V1.0.9'; section: string; page: number };
  encode(value: unknown): Buffer;
}

const screenOff: Parameter = {
  name: 'screen_off', command: 0x87, readable: true, writable: true,
  unit: 'boolean', values: 'true/false', limits: 'Firmware support remains unknown',
  sideEffect: 'Display switches off after about 15 seconds; buttons wake it',
  persistence: 'unknown', hardwareValidated: false, firmware: 'unknown', width: 1,
  source: { manual: 'RS485 V1.0.9', section: '5.2.8', page: 39 },
  encode(value) {
    if (typeof value !== 'boolean') throw new RangeError('Boolean parameter required');
    return Buffer.from([value ? 1 : 0]);
  },
};
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`Integer ${min}..${max} required`);
  }
  return value;
}
function choice(value: unknown, values: readonly string[]): Buffer {
  if (typeof value !== 'string' || !values.includes(value)) throw new RangeError(`Expected ${values.join('/')}`);
  return Buffer.from([values.indexOf(value)]);
}
function fields(value: unknown, names: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).length !== names.length || names.some(name => !Object.hasOwn(value, name))) {
    throw new RangeError(`Exactly these fields required: ${names.join(', ')}`);
  }
  return value as Record<string, unknown>;
}
function boolean(value: unknown): number {
  if (typeof value !== 'boolean') throw new RangeError('Boolean required');
  return value ? 1 : 0;
}
function booleanByte(value: number | undefined): boolean {
  if (value !== 0 && value !== 1) throw new RangeError('Unknown boolean response');
  return value === 1;
}
function pid(value: unknown): Buffer {
  const names = ['kp', 'ki', 'kd', 'kv'];
  const gains = fields(value, names);
  const payload = Buffer.alloc(8);
  names.forEach((name, i) => payload.writeUInt16BE(integer(gains[name], 0, 1024), i * 2));
  return payload;
}
function entry(name: string, command: number, section: string, page: number, unit: string,
  values: string, limits: string, sideEffect: string, encode: Parameter['encode'],
  extra: Partial<Parameter> = {}): Parameter {
  return { ...screenOff, name, command, source: { manual: 'RS485 V1.0.9', section, page },
    unit, values, limits, sideEffect, encode, ...extra };
}
const parameters: readonly Parameter[] = [screenOff,
  entry('homing_port_mapping', 0x9e, '7.3.1', 60, 'boolean', 'true/false',
    'Requires correct En/Dir/Com wiring; model-specific ports', 'Changes future homing/limit port assignment', screenOff.encode,
    { confirm: true }),
  entry('homing_motion', 0x90, '7.3.2', 61, 'RPM and enums',
    'trigger low/high, direction cw/ccw, speedRpm 0..3000, limitEnabled boolean',
    'Limits apply only in bus control; homing required after limit changes', 'Changes future homing and limit behavior', value => {
      const v = fields(value, ['trigger', 'direction', 'speedRpm', 'limitEnabled']); const b = Buffer.alloc(5);
      b[0] = choice(v.trigger, ['low', 'high'])[0]!; b[1] = choice(v.direction, ['cw', 'ccw'])[0]!;
      b.writeUInt16BE(integer(v.speedRpm, 0, 3000), 2); b[4] = boolean(v.limitEnabled); return b;
    }, { width: 5, confirm: true }),
  entry('homing_origin', 0x94, '7.3.3', 62, 'raw encoder offset and mA',
    'offsetRaw uint32, mode endstop/mechanical_limit/single_turn, currentMa model-limited',
    '16384 offset counts/revolution; actual motor and mechanism may require much lower current',
    'Changes future homing torque, origin offset and mechanical method', value => {
      const v = fields(value, ['offsetRaw', 'mode', 'currentMa']); const b = Buffer.alloc(7);
      b.writeUInt32BE(integer(v.offsetRaw, 0, 0xffffffff)); b[4] = choice(v.mode, ['endstop', 'mechanical_limit', 'single_turn'])[0]!;
      b.writeUInt16BE(integer(v.currentMa, 0, 5200), 5); return b;
    }, { width: 7, confirm: true }),
  entry('single_turn_homing', 0x9a, '7.3.4', 63, 'device enums',
    'mode disabled/directional/nearest, zero clear/set/unchanged, speed 0..4, direction cw/ccw',
    'May change reference and move automatically at next power-on', 'Changes power-on homing and stored zero behavior', value => {
      const v = fields(value, ['mode', 'zero', 'speed', 'direction']);
      return Buffer.from([choice(v.mode, ['disabled', 'directional', 'nearest'])[0]!,
        choice(v.zero, ['clear', 'set', 'unchanged'])[0]!, integer(v.speed, 0, 4), choice(v.direction, ['cw', 'ccw'])[0]!]);
    }, { width: 4, confirm: true }),
  entry('vfoc_pid', 0x96, '5.3.1', 46, 'device gains', 'kp/ki/kd/kv integers 0..1024',
    'Only vFOC; manufacturer advises against tuning', 'Regulator changes can damage motor', pid,
    { width: 8, modes: ['CR_vFOC', 'SR_vFOC'] }),
  entry('close_pid', 0x97, '5.3.2', 46, 'device gains', 'kp/ki/kd/kv integers 0..1024',
    'Only CLOSE; manufacturer advises against tuning', 'Regulator changes can damage motor', pid,
    { width: 8, modes: ['CR_CLOSE', 'SR_CLOSE'] }),
  entry('overcurrent_protection', 0x88, '5.4.1', 47, 'boolean', 'true/false', 'Not certified safety',
    'Changes stall/overcurrent protection', screenOff.encode, { confirm: true }),
  entry('position_protection', 0x9d, '5.4.2', 48, 'raw time/error counts',
    'enabled boolean, timeRaw/errorRaw uint16', 'Time approximately 15 ms/count; error 28000/revolution',
    'Changes position deviation protection', value => {
      const v = fields(value, ['enabled', 'timeRaw', 'errorRaw']); const b = Buffer.alloc(5);
      b[0] = boolean(v.enabled); b.writeUInt16BE(integer(v.timeRaw, 0, 65535), 1);
      b.writeUInt16BE(integer(v.errorRaw, 0, 65535), 3); return b;
    }, { width: 5, confirm: true }),
  entry('target_threshold', 0x95, '5.2.17', 45, 'raw uint16', 'enabled boolean, thresholdRaw uint16',
    'Not the 16384/revolution encoder scale; no degree conversion', 'Changes device completion threshold', value => {
      const v = fields(value, ['enabled', 'thresholdRaw']); const b = Buffer.alloc(3);
      b[0] = boolean(v.enabled); b.writeUInt16BE(integer(v.thresholdRaw, 0, 65535), 1); return b;
    }, { width: 3, confirm: true }),
  entry('key_lock', 0x8f, '5.2.14', 43, 'boolean', 'true/false', 'Firmware support remains unknown',
    'Locks or unlocks device buttons', screenOff.encode),
  entry('user_id', 0x42, '5.1.12', 35, 'uint32', 'Integer 0..4294967295', 'User-defined; not proof of device model',
    'Changes user identification', value => { const b = Buffer.alloc(4); b.writeUInt32BE(integer(value, 0, 0xffffffff)); return b; },
    { width: 4, directRead: true }),
  entry('working_current', 0x83, '5.2.3', 37, 'mA', 'Integer 0..model maximum',
    '42D: 3000 mA; 57D: 5200 mA; respect actual motor rating', 'Changes motor current',
    value => { const b = Buffer.alloc(2); b.writeUInt16BE(integer(value, 0, 5200)); return b; }, { persistence: 'saved/volatile', width: 2 }),
  entry('holding_current_percent', 0x9b, '5.2.4', 37, '%', '10..90 in steps of 10',
    'Only OPEN/CLOSE; no effect in vFOC', 'Changes holding current', value => {
      const percent = integer(value, 10, 90);
      if (percent % 10) throw new RangeError('Holding current requires multiples of 10');
      return Buffer.from([percent / 10 - 1]);
    }, { modes: ['CR_OPEN', 'CR_CLOSE', 'SR_OPEN', 'SR_CLOSE'] }),
  entry('microsteps', 0x84, '5.2.5', 38, 'microsteps', 'Integer 1..256; zero byte means 256',
    'Powers of two recommended; 256 read encoding observed on one 42D only', 'Changes pulse resolution',
    value => Buffer.from([integer(value, 1, 256) % 256])),
  entry('en_level', 0x85, '5.2.6', 38, 'enum', 'low/high/always',
    'Firmware support remains unknown', 'Changes physical enable input behavior', value => choice(value, ['low', 'high', 'always'])),
  entry('direction', 0x86, '5.2.7', 39, 'enum', 'cw/ccw', 'Pulse interface only; not serial motion direction',
    'Changes positive pulse direction', value => choice(value, ['cw', 'ccw'])),
  entry('interpolation', 0x89, '5.2.9', 40, 'boolean', 'true/false', 'Firmware support remains unknown',
    'Changes internal 256 subdivision interpolation', screenOff.encode),
];

export interface ParameterContext { model?: string | undefined; mode?: string | undefined; confirm?: boolean | undefined }
export function decodeParameter(name: string, payload: Buffer): unknown {
  const parameter = getParameter(name);
  if (payload.length !== parameter.width) {
    throw new RangeError('Unexpected parameter payload length');
  }
  if (name === 'vfoc_pid' || name === 'close_pid') return {
    kp: payload.readUInt16BE(0), ki: payload.readUInt16BE(2), kd: payload.readUInt16BE(4), kv: payload.readUInt16BE(6),
  };
  if (name === 'homing_motion') return { trigger: ['low', 'high'][payload[0]!], direction: ['cw', 'ccw'][payload[1]!],
    speedRpm: payload.readUInt16BE(2), limitEnabled: booleanByte(payload[4]) };
  if (name === 'homing_origin') return { offsetRaw: payload.readUInt32BE(),
    mode: ['endstop', 'mechanical_limit', 'single_turn'][payload[4]!], currentMa: payload.readUInt16BE(5) };
  if (name === 'single_turn_homing') return { mode: ['disabled', 'directional', 'nearest'][payload[0]!],
    zero: ['clear', 'set', 'unchanged'][payload[1]!], speed: payload[2], direction: ['cw', 'ccw'][payload[3]!] };
  if (name === 'position_protection') return { enabled: booleanByte(payload[0]), timeRaw: payload.readUInt16BE(1), errorRaw: payload.readUInt16BE(3) };
  if (name === 'target_threshold') return { enabled: booleanByte(payload[0]), thresholdRaw: payload.readUInt16BE(1) };
  if (name === 'working_current') return payload.readUInt16BE();
  if (name === 'user_id') return payload.readUInt32BE();
  const raw = payload[0]!;
  if (name === 'microsteps') return raw || 256;
  if (name === 'holding_current_percent') {
    if (raw > 8) throw new RangeError('Invalid holding current response');
    return (raw + 1) * 10;
  }
  const values = name === 'en_level' ? ['low', 'high', 'always'] : name === 'direction' ? ['cw', 'ccw'] : [false, true];
  if (raw >= values.length) throw new RangeError('Unknown parameter response');
  return values[raw];
}
export function encodeParameter(name: string, value: unknown, context: ParameterContext,
  persistence?: 'saved' | 'volatile'): Buffer {
  const parameter = getParameter(name);
  if (parameter.confirm && context.confirm !== true) throw new RangeError('Explicit confirm=true required');
  if (persistence !== undefined && (parameter.persistence !== 'saved/volatile' || !['saved', 'volatile'].includes(persistence))) {
    throw new RangeError('Unsupported persistence request');
  }
  if (parameter.modes && (!context.mode || !parameter.modes.includes(context.mode))) {
    throw new RangeError('Parameter requires a documented effective mode');
  }
  if (name === 'working_current' || name === 'homing_origin') {
    const max = context.model === '42D' ? 3000 : context.model === '57D' ? 5200 : undefined;
    if (max === undefined) throw new RangeError('Known device model required');
    integer(name === 'working_current' ? value : fields(value, ['offsetRaw', 'mode', 'currentMa']).currentMa, 0, max);
  }
  const payload = parameter.encode(value);
  return persistence === 'volatile' ? Buffer.concat([payload, Buffer.from([0])]) : payload;
}

export function listParameters() {
  return parameters.map(({ encode: _encode, ...metadata }) => ({ ...metadata, source: { ...metadata.source } }));
}

export function getParameter(name: string): Parameter {
  const parameter = parameters.find(parameter => parameter.name === name);
  if (!parameter) throw new RangeError(`Unknown parameter: ${name}`);
  return parameter;
}
