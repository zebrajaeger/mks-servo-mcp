# Paket und Laufzeit

## Purpose

Eine reproduzierbar paketierte TypeScript-Laufzeit mit lokalem stdio-MCP-Einstieg ohne implizite Hardwarezugriffe bereitstellen.

## Requirements

### Requirement: Öffentlich paketierbarer TypeScript-Einstieg

Das Projekt SHALL als ESM-TypeScript-Paket mit Node.js ab Version 24 gebaut werden und einen npm-`bin`-Einstieg für den späteren Aufruf per `npx` enthalten. Das gepackte Paket SHALL ohne TypeScript-Quellen und Entwicklungsabhängigkeiten starten können.

#### Scenario: Start aus einem gepackten Artefakt
- **WHEN** das Paket mit `npm pack` erstellt, isoliert installiert und sein `bin`-Einstieg gestartet wird
- **THEN** startet der gebaute MCP-Prozess ohne Zugriff auf den Quellbaum und ohne Build beim Benutzer.

### Requirement: Ausschließlich lokaler MCP-Transport

Der Server SHALL MCP über stdio bereitstellen und SHALL keinen HTTP-/HTTPS-Listener öffnen. Im ersten Change SHALL er Initialisierung und sauberes Beenden unterstützen, ohne Motorwerkzeuge zu behaupten.

#### Scenario: Hardwarefreie Initialisierung
- **WHEN** ein MCP-Testclient den Paketprozess ohne Hardwarekonfiguration initialisiert
- **THEN** erhält er einen gültigen Initialisierungsaustausch und keine angebotenen Motoraktionen.

### Requirement: Trennung von Protokoll und Diagnose

Der laufende stdio-Server SHALL `stdout` ausschließlich für MCP-Nachrichten verwenden und Diagnoseausgaben nach `stderr` schreiben. Bibliotheksimporte SHALL keinen Server und keinen seriellen Zugriff starten.

#### Scenario: Diagnose während einer MCP-Verbindung
- **WHEN** während einer aktiven Verbindung eine Diagnose geschrieben wird
- **THEN** bleibt der komplette `stdout`-Datenstrom mit einem MCP-Client lesbar und die Diagnose erscheint nur auf `stderr`.

#### Scenario: Seiteneffektfreier Import
- **WHEN** ein Test ein Server- oder späteres Gerätemodul importiert
- **THEN** werden weder Listener noch Ports geöffnet und kein Prozessstart ausgelöst.

### Requirement: Reproduzierbare Paketgrenze

Das Paket SHALL Laufzeitdateien, benötigte Metadaten und beide READMEs enthalten und SHALL Hersteller-PDFs, lokale Agentenkonfigurationen, Tests und temporäre Dateien ausschließen. Veröffentlichung SHALL nicht automatisch durch Build, Test oder Paketprüfung erfolgen.

#### Scenario: Prüfung des npm-Tarballs
- **WHEN** der Paket-Smoke-Test die Dateiliste untersucht
- **THEN** sind der ausführbare Einstieg und beide READMEs vorhanden, ausgeschlossene Dateien fehlen und kein Publish wurde ausgeführt.
