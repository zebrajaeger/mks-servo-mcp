# Hardwarefreie Abnahme des Projektfundaments

## Ausgangslage und Umfang

Vor Umsetzung vorhanden: Hersteller-PDFs in `doc/`, lokale `.opencode/`-Dateien
und OpenSpec-Planung. Kein Anwendungscode und keine bestehenden Projektregeln.
Herstellerunterlagen und lokale Agentenkonfiguration bleiben unverändert.
Folgechanges für Gerätekommunikation und Motorwerkzeuge werden nicht umgesetzt.

## Akzeptanzablauf

Unter Node.js 24: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`
und `npm run test:package`. Die Tests initialisieren einen SDK-MCP-Client über
stdio, prüfen die leere Werkzeugmenge, Diagnose auf stderr, Prozessende,
seiteneffektfreie Importe und eindeutige CLI-Fehler. Keine Netzwerklistener,
seriellen Ports oder Motoren sind erforderlich oder erlaubt.

Der Pakettest erstellt einen Tarball außerhalb des Quellbaums, prüft seine
Dateiliste und installiert ihn isoliert mit `--omit=dev --ignore-scripts`.
Der enthaltene bin-Einstieg muss ohne TypeScript-Quellen und Entwicklungswerkzeuge
initialisierbar sein. Temporäre Installationen werden auch bei Fehlern aufgeräumt.

Statische Akzeptanz: beide READMEs fachlich vergleichen, AGENTS.md und
OpenSpec-Regeln gegen die Specs prüfen, `openspec instructions` und
`openspec validate projektfundament --strict` ausführen. Die CI bildet dieselben
Software-Gates unter Windows, Linux und macOS ab; lokale Ergebnisse belegen nur
die tatsächlich ausgeführte Plattform. Keine Veröffentlichung auslösen.

## TDD-Nachweise

- Server-Rot: `npm test` scheiterte mit `Cannot find module '../src/mcp/server.js'`.
  Grün nach Serverfabrik: zwei Tests bestanden (Import und MCP-Initialisierung).
- CLI-Rot: vier erwartete Fehler für fehlende stderr-Diagnose, fehlende Hilfe
  und Exitcode 0 bei unbekanntem Argument. Grün: sechs Tests bestanden;
  CLI/Server getrennt, Typprüfung und Build erfolgreich.
- Paket-Rot: exakter Dateilistenvergleich scheiterte mit 54 statt 5 Dateien;
  Hersteller-PDFs und `.opencode/` enthalten, dist und READMEs fehlten.
  Grün nach `files`/`bin`, Build und READMEs: isolierter Pakettest bestanden,
  ausschließlich Laufzeitabhängigkeiten installiert, MCP-Initialisierung erfolgreich.
- Verwendete Versionen bei Umsetzung: Node.js 24.13.0, npm 11.6.2,
  MCP-SDK 1.32.2, Zod 4.6.7, TypeScript 7.0.2 und Vitest 5.1.2;
  Installation auf dieser Laufzeit erfolgreich, konkrete Auflösung in Lockdatei.

## Abschlussabnahme

- Unter Windows mit Node.js 24.13.0 aus `npm ci`: Typprüfung, sechs Standardtests,
  Build und ein isolierter Pakettest erfolgreich; Installation meldet keine
  bekannten Schwachstellen. Kein Hardwarezugriff und keine Veröffentlichung.
- Paketinhalt exakt: `package.json`, `README.md`, `README_de.md`, `dist/cli.js`
  und `dist/mcp/server.js`. PDFs, `.opencode/`, AGENTS.md, Tests und temporäre
  Dateien ausgeschlossen. Produktionsinstallation ohne TypeScript/Vitest geprüft.
- Beide READMEs abschnittsweise fachlich verglichen; Befehlsblöcke und MCP-JSON
  zusätzlich maschinell auf Gleichheit geprüft. Projektstatus, Gegenlinks,
  separate 12–24-V-Versorgung, ungeprüfte Firmware und Veröffentlichungssperre stimmen überein.
- AGENTS.md gegen `entwicklungsvertrag` geprüft: Deutsch/Englisch-Konvention,
  Rot–Grün–Refactoring, Dokumentationsabnahme und konkrete Hardwarefreigabe vorhanden.
- `openspec instructions` für proposal, design, specs und tasks des Folgechanges
  liefert jeweils deutschen Kontext und artefaktspezifische Regeln.
- `openspec validate projektfundament --strict` erfolgreich. Beide Fähigkeiten
  abgedeckt: `paket-laufzeit` durch Import-/MCP-/CLI-/Pakettests,
  `entwicklungsvertrag` durch Regeln, parallele Dokumentation und CI-Konfiguration.
- CI ist für Windows, Linux und macOS eingerichtet, aber hier nicht auf einem
  CI-Dienst ausgeführt. Lokale Erfolge belegen nur Windows, keine Hardwarefunktion.
- Paketname und Lizenz bleiben bewusst offen; `private: true` und `UNLICENSED`
  dokumentieren die Veröffentlichungssperre. Folgechanges unverändert gelassen.
