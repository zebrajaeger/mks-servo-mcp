# direkte-kommandozeile Specification

## Purpose
TBD - created by archiving change skriptfaehige-cli. Update Purpose after archive.
## Requirements
### Requirement: Direkte Operationen mit gemeinsamem Vertrag
Die neue CLI SHALL alle 24 bestehenden Operationen über `mks-servo --config <datei> call <operation> --args <json-objekt>` mit demselben Anwendungskern, denselben Eingabeschemas und fachlichen Vorbedingungen wie MCP aufrufen. Ohne `--args` SHALL `{}` gelten. Freie Opcodes, implizite Vorbereitung und automatische Recovery SHALL nicht angeboten werden. Voraussetzung SHALL der Softwareabschluss von `erweiterte-geraetekontrolle` einschließlich seiner Vorgänger sein.

#### Scenario: Identische Parametergrenze
- **WHEN** CLI und MCP mit simulierter 42D-Konfiguration einen Arbeitsstrom von 4000 mA anfordern
- **THEN** lehnen beide den Wert mit derselben fachlichen Ursache ab, bevor ein Telegramm gesendet wird.

#### Scenario: Fehlende sitzungsgebundene Vorbereitung
- **WHEN** eine neue CLI-Sitzung eine Fahrt ohne nachgewiesene Vorbereitung anfordert
- **THEN** wird kein Fahrtelegramm gesendet und das Ergebnis erklärt die Vorbedingung statt das Gerät automatisch vorzubereiten.

### Requirement: Strikte Eingaben und hardwarefreie Auskunft
Die CLI SHALL Hilfe, `operations`, `validate`, `run` und `call` strikt parsen und unbekannte Optionen, zusätzliche Positionsargumente, ungültiges JSON, unbekannte Operationen und unbekannte Geräte-/Busreferenzen vor Portöffnung ablehnen. `operations` SHALL Namen, Beschreibungen und JSON-Eingabeschemas aller vorhandenen Operationen hardwarefrei liefern. `--config` SHALL die bestehende JSON-Konfiguration explizit laden; ohne Angabe SHALL eine leere Konfiguration gelten. Es SHALL keine interaktiven Prompts geben.

#### Scenario: Auskunft ohne Adapter
- **WHEN** Hilfe oder `operations` ohne angeschlossene Geräte ausgeführt wird
- **THEN** endet der Aufruf erfolgreich ohne Transportkonstruktion oder Portöffnung.

#### Scenario: Unbekanntes Argument
- **WHEN** ein Einzelaufruf ein unbekanntes Flag oder kein JSON-Objekt als Argumentwert enthält
- **THEN** liefert er einen maschinenlesbaren Eingabefehler mit Exitcode 2 und öffnet keinen Port.

### Requirement: Versionierte Ergebnisse und stabile Exitcodes
Die direkte CLI SHALL außer Hilfe genau ein UTF-8-JSON-Dokument mit `schemaVersion: 1`, Befehl, Erfolgskennung und Ergebnis oder Fehler auf stdout schreiben; Diagnose SHALL ausschließlich stderr verwenden. Exitcodes SHALL 0 für Erfolg, 2 für Eingabe-/statisch feststellbare Vorbedingungsfehler vor Ausführung, 3 für fachliche Laufzeitfehler/Teilergebnisse, 4 für Kommunikations-/Port-/Lifecyclefehler, 130 für SIGINT und 143 für SIGTERM sein. Annahme und Abschluss SHALL getrennt bleiben. Nicht verifiziertes Schreiben, Diagnoseteilfehler, `limit_reached` und `not_applied` SHALL nicht als vollständiger Erfolg gelten. Fehlerursachen und Ausführungszustand SHALL erhalten bleiben.

#### Scenario: Bestätigtes Schreiben ohne Rückleseevidenz
- **WHEN** die simulierte Operation Schreiben bestätigt, aber Rücklesen nicht unterstützt
- **THEN** enthält das CLI-Ergebnis acknowledged=true und verified=false und der Exitcode ist 3 statt 0.

#### Scenario: Transportfehler nach Senden
- **WHEN** eine gesendete Operation in einen Antworttimeout läuft
- **THEN** endet der Aufruf mit Exitcode 4, bewahrt den unbekannten Ausführungszustand und sendet weder Retry noch Rollback.

### Requirement: Endliche Einzelaufrufsitzung
Ein Einzelaufruf SHALL seine Registry und Ports am Ende schließen und keine vorbereiteten Zustände zwischen Prozessen behaupten. `call configure_heartbeat` im Modus `managed` SHALL vor Portöffnung abgelehnt und auf `run` verwiesen werden. CLI und MCP SHALL keinen Port voneinander übernehmen, keinen Listener öffnen und beim Beenden weder Stopp, Disable noch Schutzänderung implizit auslösen.

#### Scenario: Verwalteter Heartbeat als Einzelaufruf
- **WHEN** `call configure_heartbeat` den Modus managed verlangt
- **THEN** wird er mit Exitcode 2 ohne Telegramm und mit Hinweis auf einen Ablaufprozess abgewiesen.

#### Scenario: Port bereits exklusiv belegt
- **WHEN** ein simulierter CLI-Port wegen eines anderen Besitzers nicht geöffnet werden kann
- **THEN** erscheint ein Portfehler mit Exitcode 4 und es erfolgt kein Übernahme-/Reconnectversuch.

### Requirement: Getrennte Hardwarefreigabe
CLI-Dokumentation und Beispiele SHALL tatsächlichen Softwareumfang von Hardwareevidenz unterscheiden. Standardtests und CI SHALL hardwarefrei bleiben. Eine Planbestätigung oder CLI-Option SHALL nicht als unabhängige menschliche Freigabe realer Bewegung oder Geräteänderung dargestellt werden; konkrete Hardwareversuche SHALL separat freigegeben werden.

#### Scenario: Paketprozessprüfung ohne Geräte
- **WHEN** beide CLI-Einstiege im Standardtest mit simuliertem Transport ausgeführt werden
- **THEN** werden keine realen Ports angesprochen und daraus keine neue Firmware-/57D-Validierung abgeleitet.
