## Why

Die Basisoperationen decken noch nicht die Konfiguration, Diagnose und Wartung der Geräte ab. Ein dokumentierter Befehls- und Fähigkeitskatalog ermöglicht einen überprüfbaren Ausbau in Richtung vollständiger Kontrolle, ohne nicht getestete Firmwarefunktionen oder gefährliche Konfigurationsänderungen als gewöhnliche Positionsbefehle zu behandeln.

## What Changes

- Einen vollständigen Abdeckungskatalog der beiden mitgelieferten Handbücher erstellen; pro Funktion Quelle, Protokoll, Unterstützung, Teststand und bewusste Zurückstellung dokumentieren.
- Eine abgegrenzte erste Erweiterungsstufe implementieren: Arbeits-/Haltestrom, Mikroschritte und Interpolation, Richtung/En-Pegel, Anzeigefunktionen, Gerätekennung, PID, Schutzparameter, Heartbeat und Zielschwelle; zusätzlich Drehzahl-, Positionsfehler-, Homing-, Stall- und I/O-Diagnose.
- Explizite Wartungswerkzeuge für Geräteadresse, Baudrate, Referenzierung, Encoderkalibrierung, Stallfreigabe, Geräteneustart und Werkseinstellungen bereitstellen.
- Parameterwerte, Einheiten, Modellgrenzen, Firmwareunsicherheit, Persistenz und mögliche Kommunikationsverluste sichtbar machen; Rücklesen nur dort versprechen, wo dokumentiert und unterstützt.
- Busweite Konfigurationsänderungen und Schutz-Heartbeat als bewusste, überprüfbare Operationen gestalten, nicht als Startautomatismus.

## Capabilities

### New Capabilities

- `parameter-und-diagnose`: Typisierter Parameterkatalog, Zustandsdiagnose und nachvollziehbare Fähigkeitsabdeckung.
- `wartung-und-referenzierung`: Explizite Wartung, Schutz-Heartbeat, Referenzierung und Änderungen der Busidentität mit ehrlicher Fehlersemantik.

### Modified Capabilities

Keine. Bestehende Basiswerkzeuge bleiben in ihrer Bedeutung unverändert; weitere Operationen kommen hinzu.

## Impact

Voraussetzung ist `mcp-basissteuerung` einschließlich seiner Vorgänger. Betroffen sind Protokollbeschreibungen, Parametertypen, MCP-Werkzeuge, Busverwaltung, Prüfungen und beide READMEs. Die erste Erweiterungsstufe ist vollständig spezifiziert, nicht als beliebige Restaufgabe formuliert.

Abhängigkeitsentscheidung vom 2026-12-06: Die archivierten Softwarestände der drei Vorgänger reichen für die hardwarefreie Umsetzung aus. Deren ausdrücklich verschobene Zwei-Motor-Hardwareabnahmen (serielle Kommunikation 5.3, Basissteuerung 6.4) bleiben offen und blockieren diese Umsetzung nicht. Das ersetzt keine Hardwarefreigabe oder Validierung; Hardwareprüfungen dieses Changes bleiben separat freigabepflichtig.

Nicht enthalten sind Firmwareübertragung/IAP, Wechsel zu Modbus, Gruppensynchronisation, kontinuierlicher Drehzahlbetrieb, automatische Telemetrie, I/O-Schreibbetrieb, Massenschreiben aller Parameter und Prüfabläufe. Diese Funktionen erscheinen mit Begründung im Abdeckungskatalog und benötigen eigene spätere Changes. Der Katalog ist das Vollständigkeitsziel; dieser Change ist kein Versprechen, sämtliche Herstellerbefehle bereits auszuführen.
