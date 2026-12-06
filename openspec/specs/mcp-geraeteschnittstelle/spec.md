# mcp-geraeteschnittstelle Specification

## Purpose
TBD - created by archiving change mcp-basissteuerung. Update Purpose after archive.
## Requirements
### Requirement: Konfigurierte Geräte statt Bus-Scan

Der MCP-Server SHALL eine über `--config` geladene JSON-Konfiguration mit benannten Bussen und eindeutigen Gerätealiasen prüfen. `list_devices` SHALL ausschließlich konfigurierte Geräte liefern und keine Ports öffnen oder Adressen scannen. Ohne Konfiguration SHALL der Server mit leerer Geräteliste starten können.

#### Scenario: Auflisten ohne angeschlossene Hardware
- **WHEN** ein Client `list_devices` mit gültiger Konfiguration aufruft
- **THEN** erhält er die konfigurierten Aliase und Buszuordnungen ohne seriellen Zugriff.

#### Scenario: Ungültige Konfiguration
- **WHEN** eine Konfiguration doppelte Aliase oder doppelte Port-/Adresspaare enthält
- **THEN** endet der Start mit Diagnose und Fehlercode, bevor Hardware geöffnet wird.

### Requirement: Explizite Basiswerkzeuge

Der Server SHALL `list_devices`, `get_device_info`, `get_status`, `get_position`, `prepare_device`, `set_enabled`, `set_zero`, `move_absolute`, `move_relative`, `stop` und `reconnect_bus` mit geprüften Eingabeschemas anbieten. Geräteoperationen SHALL einen konfigurierten Alias verlangen; Bus-Recovery SHALL eine konfigurierte Bus-ID verlangen.

#### Scenario: Unbekanntes Gerät
- **WHEN** ein Tool mit einem nicht konfigurierten Alias aufgerufen wird
- **THEN** erhält der Client einen strukturierten Eingabefehler und kein Telegramm wird gesendet.

### Requirement: Maschinenlesbare und ehrliche Ergebnisse

Werkzeugergebnisse SHALL Geräteidentität, Operation und vorhandene Werte strukturiert ausgeben. Aktionen SHALL Annahme, beobachteten Abschluss, Ablehnung, Grenzstopp und unbekanntes Ergebnis unterscheiden. Fehler SHALL über MCP als Fehler markiert werden und Ursache sowie Ausführungszustand enthalten.

#### Scenario: Antwortverlust nach dem Senden
- **WHEN** die Antwort auf eine bereits gesendete Fahrt ausbleibt
- **THEN** meldet das Tool `unknown`, behauptet keinen Stillstand und wiederholt den Befehl nicht.

### Requirement: Paketierter stdio-Betrieb

Alle Werkzeuge SHALL über den gepackten CLI-Einstieg mit einem MCP-Client nutzbar sein. Der laufende Server SHALL weder HTTP-/HTTPS-Listener noch Diagnose auf `stdout` erzeugen. Ein nicht erreichbares Gerät SHALL nicht den gesamten MCP-Server beenden.

#### Scenario: Ein defekter Bus und ein erreichbares Gerät
- **WHEN** eine Geräteoperation fehlschlägt und danach ein Tool für einen anderen funktionierenden Bus aufgerufen wird
- **THEN** bleibt der Server initialisiert und bearbeitet den zweiten Aufruf unabhängig.

### Requirement: Keine unbeauftragten Geräteänderungen

Serverstart, Geräteauflistung, lesende Werkzeuge und Serverende SHALL keine automatischen Modus-, Nullpunkt-, Enable-, Schutz- oder Bewegungsbefehle auslösen. Abbruch einer Zielbeobachtung SHALL ohne gesonderten Stoppauftrag keine Stopps oder Freigabeänderungen senden.

#### Scenario: Client bricht eine Warteoperation ab
- **WHEN** ein Client das Warten auf eine schon angenommene Fahrt abbricht
- **THEN** endet die Beobachtung und die Dokumentation macht klar, dass die Fahrt weiterlaufen kann; kein impliziter Disable- oder Stoppbefehl wird gesendet.

