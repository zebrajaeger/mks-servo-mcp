import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listParameters } from '../src/device/parameters.js';

it('documents every executable parameter and all hardware approval profiles', () => {
  const reference = readFileSync('doc/parameterreferenz.md', 'utf8');
  for (const parameter of listParameters()) expect(reference).toContain(`\`${parameter.name}\``);
  const profiles = readFileSync('doc/hardwaretestprofile.md', 'utf8');
  for (const profile of ['Profil A', 'Profil B', 'Profil C', 'Profil D', '8.3 ist im ausgewählten Umfang abgeschlossen']) expect(profiles).toContain(profile);
  for (const file of ['README.md', 'README_de.md']) {
    const text = readFileSync(file, 'utf8');
    for (const tool of ['change_address', 'change_baud_rate', 'configure_heartbeat', 'calibrate_encoder', 'clear_stall', 'home', 'restart_device', 'factory_reset']) {
      expect(text).toContain(`\`${tool}\``);
    }
    expect(text).toContain('doc/parameterreferenz.md');
    expect(text).toContain('doc/hardwaretestprofile.md');
  }
});
