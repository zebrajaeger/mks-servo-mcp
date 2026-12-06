# Paket und Laufzeit

## Purpose

Eine reproduzierbar paketierte TypeScript-Laufzeit mit lokalem stdio-MCP-Einstieg ohne implizite Hardwarezugriffe bereitstellen.
## Requirements
### Requirement: Öffentlich paketierbarer TypeScript-Einstieg
Das Projekt SHALL als ESM-TypeScript-Paket mit Node.js ab Version 24 gebaut werden und die npm-bin-Einstiege `mks-servo-mcp` für stdio-MCP und `mks-servo` für direkte CLI-/Ablaufaufrufe enthalten. Der bisherige Aufruf `mks-servo-mcp [--config <datei>]` SHALL kompatibel bleiben. Das gepackte Paket SHALL ohne TypeScript-Quellen und Entwicklungsabhängigkeiten starten können. Es SHALL kein zusätzlicher Netzwerktransport eingeführt werden.

#### Scenario: Start aus einem gepackten Artefakt
- **WHEN** das Paket mit `npm pack` erstellt, isoliert installiert und sein MCP-bin-Einstieg gestartet wird
- **THEN** startet der gebaute MCP-Prozess ohne Zugriff auf den Quellbaum und ohne Build beim Benutzer.

#### Scenario: Direkte CLI aus dem Tarball
- **WHEN** das isoliert mit Produktionsabhängigkeiten installierte Paket über `mks-servo operations` oder eine simulierte CLI-Operation gestartet wird
- **THEN** liefert es das direkte CLI-Ergebnis ohne MCP-Handshake, Entwicklungsabhängigkeiten, Zugriff auf den Quellbaum oder reale Ports im Test.

### Requirement: Ausschließlich lokaler MCP-Transport

Der Server SHALL MCP über stdio bereitstellen und SHALL keinen HTTP-/HTTPS-Listener öffnen. Im ersten Change SHALL er Initialisierung und sauberes Beenden unterstützen, ohne Motorwerkzeuge zu behaupten.

#### Scenario: Hardwarefreie Initialisierung
- **WHEN** ein MCP-Testclient den Paketprozess ohne Hardwarekonfiguration initialisiert
- **THEN** erhält er einen gültigen Initialisierungsaustausch und keine angebotenen Motoraktionen.

### Requirement: Trennung von Protokoll und Diagnose
Der laufende stdio-Server SHALL stdout ausschließlich für MCP-Nachrichten verwenden. Der separate direkte CLI-Modus SHALL stdout ausschließlich für sein JSON-Ergebnis oder ausdrücklich angeforderte Hilfe verwenden. Beide Modi SHALL Diagnoseausgaben nach stderr schreiben. Bibliotheksimporte einschließlich Anwendungs-, Plan- und CLI-Logikmodule SHALL keinen Server und keinen seriellen Zugriff starten; nur die dünnen ausführbaren Einstiege SHALL ihre jeweilige main-Funktion aufrufen.

#### Scenario: Diagnose während einer MCP-Verbindung
- **WHEN** während einer aktiven Verbindung eine Diagnose geschrieben wird
- **THEN** bleibt der komplette stdout-Datenstrom mit einem MCP-Client lesbar und die Diagnose erscheint nur auf stderr.

#### Scenario: Seiteneffektfreier Import
- **WHEN** ein Test ein Server-, Geräte-, Anwendungskern-, Plan- oder CLI-Logikmodul importiert
- **THEN** werden weder Listener noch Ports geöffnet und kein Prozessstart ausgelöst.

#### Scenario: Maschinenlesbare direkte Ausgabe
- **WHEN** ein direkter CLI-Aufruf ein Ergebnis und eine Diagnose erzeugt
- **THEN** ist stdout genau als ein JSON-Dokument parsebar und nur stderr enthält die Diagnose.

### Requirement: Reproduzierbare Paketgrenze

Das Paket SHALL Laufzeitdateien, benötigte Metadaten und beide READMEs enthalten und SHALL Hersteller-PDFs, lokale Agentenkonfigurationen, Tests und temporäre Dateien ausschließen. Veröffentlichung SHALL nicht automatisch durch Build, Test oder Paketprüfung erfolgen.

#### Scenario: Prüfung des npm-Tarballs
- **WHEN** der Paket-Smoke-Test die Dateiliste untersucht
- **THEN** sind der ausführbare Einstieg und beide READMEs vorhanden, ausgeschlossene Dateien fehlen und kein Publish wurde ausgeführt.
