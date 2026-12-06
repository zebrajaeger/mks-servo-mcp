import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('manual coverage documentation', () => {
  const text = readFileSync('doc/befehlsabdeckung.md', 'utf8');
  it('covers every command-defining RS485 contents entry', () => {
    const sections = [
      ...Array.from({ length: 12 }, (_, i) => `5.1.${i + 1}`),
      ...Array.from({ length: 17 }, (_, i) => `5.2.${i + 1}`),
      '5.3.1', '5.3.2', '5.4.1', '5.4.2', '5.4.3', '5.4.4', '5.5.1', '5.5.2', '5.6',
      '5.7.1', '5.7.2', '5.7.3', '6.1', '6.2', '6.3', '6.4',
      ...Array.from({ length: 6 }, (_, i) => `7.3.${i + 1}`), '8.1',
      '9.2.1', '9.2.2', '9.2.3', '10.1', '10.2', '10.3',
      '11.1.1', '11.1.2', '11.2.1', '11.2.2', '11.3.1', '11.3.2', '11.4.1', '11.4.2',
      '12.1', '12.2', '12.3', '12.4.1', '12.4.2',
    ];
    const rs = text.split('## MB:')[0]!;
    for (const section of sections) expect(rs, section).toMatch(new RegExp(`${section.replaceAll('.', '\\.')} / \\d+`));
  });
  it('covers every Modbus command including separately documented stop variants', () => {
    const mb = text.split('## MB:')[1]!.split('## Zurückstellungen')[0]!;
    const sections = [
      ...Array.from({ length: 8 }, (_, i) => `3.1.${i + 1}`),
      ...Array.from({ length: 14 }, (_, i) => `3.2.${i + 1}`),
      '3.3.1', '3.3.2', '3.4.1', '3.4.2', '3.4.3', '3.4.4', '3.5.1', '3.5.2', '3.6',
      '4.1', '4.2', '4.3', ...Array.from({ length: 6 }, (_, i) => `5.3.${i + 1}`),
      '6.1', '7.2.1', '7.2.2', '7.2.3', '8.1', '8.2', '8.3',
      '9.1.1', '9.1.2', '9.2.1', '9.2.2', '9.3.1', '9.3.2', '9.4.1', '9.4.2',
    ];
    for (const section of sections) expect(mb, section).toMatch(new RegExp(`${section.replaceAll('.', '\\.')} / \\d+`));
  });
  it('keeps implementation status separate from hardware evidence and explicit deferrals', () => {
    for (const term of ['implemented', 'deferred', 'unknown', 'Firmware/IAP', 'Modbus',
      'Gruppen/Synchronisation/Broadcast', 'Drehzahlbetrieb', 'Automatische Telemetrie', 'I/O-Schreiben', 'Massenschreiben',
      'keine Zeile', '57D']) expect(text.toLowerCase()).toContain(term.toLowerCase());
    for (const line of text.split('\n').filter(line => /^\| \d/.test(line))) {
      expect(line.split('|').length).toBeGreaterThanOrEqual(7);
    }
  });
});
