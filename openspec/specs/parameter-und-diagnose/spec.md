# parameter-und-diagnose Specification

## Purpose
TBD - created by archiving change erweiterte-geraetekontrolle. Update Purpose after archive.
## Requirements
### Requirement: Vollständiger Abdeckungskatalog

Das Projekt SHALL alle Befehle beider mitgelieferten V1.0.9-Handbücher mit Quelle, Protokoll, Datenformat, Seiteneffekten, Unterstützungsstatus und separatem Teststand katalogisieren. Zurückgestellte Funktionen SHALL ausdrücklich als nicht implementiert erscheinen; Modbus-Dokumentation SHALL nicht Modbus-Unterstützung behaupten.

#### Scenario: Katalogeintrag zum Firmwareupdate
- **WHEN** ein Benutzer die Firmwareupdate-Fähigkeit nachschlägt
- **THEN** findet er die Herstellerquelle und den Status zurückgestellt mit dem Hinweis auf einen gesonderten Change, nicht ein ausführbares Update-Tool.

### Requirement: Typisierte Parameterfamilien

Der Server SHALL die im Design abgegrenzten Motor-, Bedienungs-, Kennungs-, PID-, Schutz- und Referenzparameter über einen typisierten Katalog mit `list_parameters`, `read_parameter` und `write_parameter` zugänglich machen. Jeder Eintrag SHALL erlaubte Werte, Einheit, Modus-/Modellgrenzen, Lese-/Schreibfähigkeit und Persistenz ausweisen. Beliebige Opcode- oder Registereingaben SHALL nicht unterstützt werden.

#### Scenario: Unbekannter Parametername
- **WHEN** ein nicht katalogisierter Parameter geschrieben werden soll
- **THEN** erfolgt kein Telegramm und die Schnittstelle meldet einen unbekannten Parameter.

### Requirement: Modell- und modusabhängige Grenzen

Schreibzugriffe SHALL dokumentierte Grenzen berücksichtigen: Arbeitsstrom maximal 3000 mA beim 42D und 5200 mA beim 57D. Eine unbekannte notwendige Modellgrenze SHALL nicht durch die großzügigste Grenze ersetzt werden. Modusabhängig unwirksame Einstellungen SHALL nicht als wirksame Steueränderung bestätigt werden.

#### Scenario: Zu hoher Arbeitsstrom für 42D
- **WHEN** für ein identifiziertes 42D ein Arbeitsstrom von 4000 mA angefordert wird
- **THEN** lehnt das Werkzeug den Wert vor dem Senden ab.

#### Scenario: Haltestrom im vFOC-Modus
- **WHEN** eine wirksame Änderung des Haltestromanteils im vFOC-Modus angefordert wird
- **THEN** meldet die Schnittstelle die dokumentierte fehlende Wirksamkeit statt normalen Steuererfolg zu behaupten.

### Requirement: Persistenz und Rückleseevidenz

Parameteränderungen SHALL dokumentierte Speicheroptionen explizit behandeln und nicht unterstützte Persistenzanforderungen ablehnen. Ergebnis SHALL Schreibbestätigung von erfolgreichem Rücklesen trennen. Die dokumentierte Antwort `0xFFFF` auf eine nicht unterstützte Parameterabfrage SHALL als fehlende Lesefähigkeit behandelt werden.

#### Scenario: Schreiben bestätigt, Rücklesen nicht unterstützt
- **WHEN** das Gerät eine Parameteränderung bestätigt, aber ihren Wert nicht lesen lässt
- **THEN** zeigt das Ergebnis die Änderung als bestätigt und nicht rückverifiziert, ohne einen erfundenen Istwert auszugeben.

#### Scenario: Nicht unterstützte nichtpersistente Variante
- **WHEN** eine flüchtige Änderung für einen nur persistent dokumentierten Parameter verlangt wird
- **THEN** wird der Aufruf vor dem Senden abgelehnt und nicht still persistent ausgeführt.

### Requirement: Schutzschwelle mit korrektem Koordinatenbezug

Die Zielschwelle von `0x95` SHALL zunächst als roher uint16-Gerätewert ausgewiesen werden. Sie SHALL nicht ungeprüft mit der 16384-Schritte-Encoderauflösung in Grad umgerechnet werden. Zielbeobachtung SHALL weiterhin aus gelesener Encoderposition und gewünschter Winkeltoleranz entscheiden.

#### Scenario: Änderung der Geräteschwelle
- **WHEN** eine Zielschwelle gesetzt wird
- **THEN** benennt das Ergebnis deren Rohwert und Geräteskalierung getrennt von Encoderposition und Anwendungs-Winkeltoleranz.

### Requirement: Erweiterte Diagnose und Fähigkeitsangaben

`get_diagnostics` SHALL Geschwindigkeit, empfangene Pulse, rohe kumulative Position, Positionsfehler, Homing-, Stall- und I/O-Eingangszustand soweit unterstützt lesend bereitstellen. `list_capabilities` SHALL dokumentierte Unterstützung von tatsächlich auf Modell/Firmware geprüfter Unterstützung unterscheiden. Nicht unterstützte Teilabfragen SHALL andere verfügbare Diagnosewerte nicht verwerfen.

#### Scenario: Teilweise unterstützte Diagnose
- **WHEN** ein Gerät Positionsfehler liefert, aber eine weitere Diagnoseabfrage nicht unterstützt
- **THEN** enthält das Ergebnis den Positionsfehler und den gesonderten Unterstützungsfehler der anderen Abfrage, ohne Konfiguration zu ändern.

