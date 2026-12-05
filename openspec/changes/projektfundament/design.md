## Context

Das Repository enthält zwei Herstellerhandbücher in `doc/`, lokale OpenSpec-Strukturen und eine noch nicht projektspezifische `openspec/config.yaml`. Anwendungscode existiert noch nicht. Ziel ist eine öffentliche, lokal per `npx` startbare MCP-Gerätebasis für zunächst zwei MKS Servo 42D am ZK-U485. Die Projektsprache ist Deutsch; Geräte-Firmware und npm-Paketname sind noch unbekannt.

## Goals / Non-Goals

**Ziele:** reproduzierbares TypeScript-Paket, stdio-MCP-Grundgerüst, hardwarefreie Testumgebung, verbindliches TDD und deutschsprachige Planungsregeln, parallele englische/deutsche Dokumentation.

**Nicht-Ziele:** Motorbefehle, serielle Kommunikation, Netzwerktransport, Paketveröffentlichung, fertige Prüfabläufe oder eine installierte Geräteumgebung beim Benutzer.

## Decisions

### Laufzeit und Paket

- ESM mit TypeScript im strikten Modus; Node.js 24 LTS als Mindestversion. Unterstützte Softwareplattformen: Windows, Linux und macOS. Hardwarevalidierung erfolgt zunächst unter Windows; die anderen Plattformen werden nicht als hardwaregeprüft bezeichnet.
- npm mit committed Lockdatei und reproduzierbarem `npm ci`; Vitest für Unit-/Integrationstests, `tsc` für Typprüfung. SDK-Version und weitere Abhängigkeiten werden bei Umsetzung auf kompatible aktuelle Versionen geprüft und über Lockdatei fixiert.
- Das offizielle TypeScript-MCP-SDK verwaltet Protokoll und stdio-Transport. Ein eigener JSON-RPC-Stack wäre unnötiges Risiko. Ein Server ohne Motorwerkzeuge lässt sich bereits initialisieren und sauber schließen.
- `package.json` erhält einen ausführbaren `bin`-Einstieg mit Shebang auf das gebaute JavaScript. Der endgültige npm-Name wird vor Veröffentlichung auf Verfügbarkeit geprüft; bis dahin muss die lokale Paketierung funktionieren.
- `npm pack` wird in ein temporäres Verzeichnis außerhalb des Quellbaums entpackt und der enthaltene Einstieg gestartet. Der Test darf nicht von TypeScript-Quelldateien oder lokal verfügbaren Entwicklungsabhängigkeiten abhängen.
- `stdout` enthält ausschließlich MCP-Verkehr. Hilfeausgabe bei ausdrücklich aufgerufenem `--help` ist davon ausgenommen; laufende Diagnose geht nach `stderr`. Importieren von Bibliotheksmodulen startet keinen Prozess.

### Geplante Struktur

`src/cli.ts` übernimmt Prozessargumente; `src/mcp/` Server und später Werkzeuge. `src/transport/`, `src/protocol/` und `src/device/` entstehen erst im zweiten Change. `test/` enthält Unit-/Integrationstests und spätere simulierte Gegenstellen; reale Gerätetests liegen separat und sind standardmäßig deaktiviert.

### Sprache und Zusammenarbeit

`AGENTS.md` wird im Repository-Stamm mit der üblichen Großschreibung angelegt. Sie verlangt deutsche OpenSpec-Inhalte, englische Codebezeichner/Toolnamen, Red–Green–Refactor, kleine Änderungen und keine unangekündigten Hardwareaktionen. OpenSpec-Strukturmarker wie `Requirement`, `Scenario`, `SHALL`, `WHEN` und `THEN` bleiben für CLI-Kompatibilität erhalten; Titel und fachliche Inhalte sind Deutsch.

`README.md` ist Englisch, `README_de.md` Deutsch. Beide verlinken einander und enthalten dieselben fachlichen Abschnitte: Projektstatus, Installation/Paketstart, MCP-Konfiguration, unterstützte Hardware, Versorgung, Entwicklung/Tests und Grenzen. Geplante Befehle werden klar als geplant markiert, nicht als bereits verfügbar.

`openspec/config.yaml` behält `schema: spec-driven` und erhält deutschen Kontext und Regeln. Diese verlangen pro Change explizite Abhängigkeiten, testbare Szenarien und eine Aufgabenfolge aus fehlgeschlagenem Test, Implementierung und Refactoring. Die Konfiguration wird erst beim Anwenden dieses Changes geändert.

### Qualitätsgates

CI führt unter Node.js 24 auf Windows, Linux und macOS Lockdateiinstallation, Typprüfung, Tests, Build und Paket-Smoke-Test aus. `npm test` öffnet niemals reale Ports. Maschinenprüfbare Gates ersetzen nicht den TDD-Prozess: Für jede Verhaltensänderung wird der vorangehende erwartete Testfehler im Umsetzungskontext nachvollziehbar festgehalten. Für statische Dokumentations-/Konfigurationsänderungen sind Struktur- und Akzeptanzprüfungen statt künstlicher Motor-Unit-Tests vorgesehen.

## Risks / Trade-offs

- Ein verfügbarer npm-Name und die Lizenz sind noch nicht festgelegt. Kein Publish erfolgt als Teil dieses Changes; die Freigabe erfordert Name, Lizenz und Prüfung der Paketdateien.
- Hersteller-PDFs werden ohne geklärte Weiterverbreitungsrechte nicht in das npm-Paket aufgenommen. `files` begrenzt das Paket auf Laufzeitdateien und benötigte Dokumentation.
- CI über drei Plattformen belegt Portabilität des Programms, nicht die tatsächliche ZK-U485-Treiberinstallation.
- Die Planung erfolgt vor der ersten Inbetriebnahme. Hardwareannahmen werden ausdrücklich als solche dokumentiert.

## Einführung und Rücknahme

Neue Projektdateien additiv einführen, vorhandene `.opencode/`-Inhalte nicht überschreiben. Nach grünen Gates ist das Fundament nutzbar; eine Veröffentlichung bleibt ein separater expliziter Vorgang. Eine Rücknahme betrifft nur neu eingeführte Laufzeit-/Builddateien, niemals die Herstellerunterlagen oder fremde Änderungen.

## Offene Punkte

Endgültiger Paketname, Lizenzentscheidung und erste verifizierte Geräte-Firmware. Diese Punkte blockieren die lokale Implementierung nicht, die ersten beiden jedoch die öffentliche Veröffentlichung.
