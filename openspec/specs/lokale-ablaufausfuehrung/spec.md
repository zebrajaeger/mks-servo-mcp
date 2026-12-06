# lokale-ablaufausfuehrung Specification

## Purpose
TBD - created by archiving change skriptfaehige-cli. Update Purpose after archive.
## Requirements
### Requirement: Vollständige begrenzte Vorabvalidierung
`validate <datei>` und `run <datei>` SHALL dasselbe strikte Planformat Version 1 prüfen: verpflichtende positive ganzzahlige `timeoutMs` höchstens 86400000, maximal 1000 Schritte, eindeutige IDs mit höchstens 64 Zeichen und maximal 1 MiB UTF-8-Dateigröße. Ein Schritt SHALL entweder `operation`/`args` oder `delayMs` enthalten. Alle Operationsschemas, Bestätigungen, bekannte Alias-/Busreferenzen, unbekannte Felder und Zeitgrenzen SHALL vor erstem Portzugriff geprüft werden. `validate` SHALL niemals Ports öffnen und SHALL Gerätevorbedingungen nicht als hardwareverifiziert behaupten. Die Fähigkeit SHALL auf `direkte-kommandozeile` und den bestehenden Geräteverträgen aufbauen.

#### Scenario: Ungültiger später Schritt
- **WHEN** Schritt 1 gültig ist, aber Schritt 20 eine unbekannte Operation enthält
- **THEN** wird der ganze Plan mit Exitcode 2 abgelehnt und auch Schritt 1 wird nicht gesendet.

#### Scenario: Überschrittene Plangrenze
- **WHEN** eine Datei mehr als 1000 Schritte, doppelte IDs oder mehr als 1 MiB enthält
- **THEN** scheitert die Vorprüfung ohne Portzugriff und ohne Teilablauf.

### Requirement: Gemeinsame Sitzung mit sequenzieller Ausführung
`run` SHALL alle Schritte in einem Prozess mit genau einer Registry sequenziell ausführen, Ports pro Bus teilen und vorhandene Warteschlangen, Wartungsleases und Alias-Laufzeitzuordnungen verwenden. Sitzungsgebundene Vorbereitung, Referenz und managed-Heartbeat SHALL für nachfolgende Schritte erhalten bleiben, soweit nicht bestehende Invalidierungsregeln greifen. Der Runner SHALL keine impliziten Modus-/Enable-/Nullpunktbefehle senden und keine parallelen Zweige, freien Skripte oder automatischen Wiederholungen ausführen.

#### Scenario: Vorbereitung und anschließende Fahrt
- **WHEN** ein hardwarefreier Plan explizit Vorbereitung, Enable, Nullpunkt und danach eine absolute Fahrt ausführt
- **THEN** sieht die Fahrt dieselbe bestätigte Sitzung, jeder Mutationsbefehl wird höchstens einmal gesendet und der Port wird nicht zwischen Schritten geschlossen.

#### Scenario: Adressänderung innerhalb des Plans
- **WHEN** eine simulierte Adresswartung die Laufzeitadresse erfolgreich ändert und eine spätere Abfrage folgt
- **THEN** verwendet die Abfrage den stabilen Alias mit neuer Laufzeitadresse und die Konfigurationsdatei bleibt unverändert.

### Requirement: Monotone Zeitplanung ohne Echtzeitversprechen
Der Runner SHALL `atMs` als frühesten Startoffset zur monotonen Planstartzeit und `delayMs` als relative Verzögerung behandeln. Zeiten SHALL nichtnegative ganze Millisekunden innerhalb der Planfrist sein; angegebene `atMs` SHALL in Schrittfolge nicht fallen. `maxLatenessMs` SHALL nur zusammen mit `atMs` erlaubt sein. Nach Ablauf des erlaubten Startverzugs SHALL ein Schritt nicht gesendet und der Plan mit Zeitbudgetfehler beendet werden. Tatsächlicher Start, Ende und Startverzug SHALL protokolliert werden; harte Echtzeit und physisch gleichzeitige Bewegung SHALL nicht behauptet werden.

#### Scenario: Überzogener Startzeitpunkt
- **WHEN** eine simulierte vorherige Operation bis 500 ms läuft und der nächste Schritt atMs=100 und maxLatenessMs=50 hat
- **THEN** wird der nächste Schritt ohne Telegramm als verspätet abgebrochen und kein Aufholkommando gesendet.

#### Scenario: Änderung der Wanduhr
- **WHEN** sich während einer simulierten 100-ms-Verzögerung die Systemuhr sprunghaft ändert
- **THEN** richten sich Planung und gemessene Dauer weiterhin nach der monotonen Uhr.

### Requirement: Endliches Ergebnisjournal und Fail-fast
`run` SHALL ein versioniertes JSON-Endergebnis mit jedem Schritt, relativen Zeitpunkten, Originalergebnis/Fehler und Ausführungszustand liefern. Nicht gestartete Folgeschritte SHALL als skipped erscheinen. Der erste Fehler, Diagnose-Teilfehler, unzureichende Rückleseverifikation oder Zeitbudgetfehler SHALL weitere Schritte stoppen. Bereits ausgeführte Mutationen SHALL nicht als zurückgenommen gelten; continue-on-error, Rollback und Resume SHALL nicht angeboten werden.

#### Scenario: Teilfehler beendet Folgeausführung
- **WHEN** Schritt 2 Schreiben bestätigt, aber nicht verifiziert, und Schritt 3 ein Fahrbefehl wäre
- **THEN** bleibt Schritt 2 bestätigt/unverifiziert, Schritt 3 ist skipped, kein Fahrtelegramm wird gesendet und der Endcode ist nicht 0.

### Requirement: Globale Deadline und Signale ohne versteckte Motoraktionen
Der Runner SHALL nach globaler Planfrist, SIGINT oder SIGTERM keine neuen Schritte starten, Verzögerungen/Beobachtung abbrechen und vor jedem weiteren Telegramm eines noch laufenden Handlers den Abbruch berücksichtigen. Ein bereits gesendeter Austausch SHALL seinen tatsächlichen Ausführungszustand behalten; dessen Abschluss SHALL höchstens seine verbleibende konfigurierte Antwortdeadline plus 2000 ms Schließfrist über das Ablaufbudget hinaus benötigen. Timer und Ports SHALL freigegeben werden. Es SHALL kein impliziter Stopp, Disable, Restore, Schutzdeaktivieren oder automatischer Wiederanlauf erfolgen.

#### Scenario: Signal während einer Verzögerung
- **WHEN** im hardwarefreien Prozessintegrationstest während delayMs ein SIGINT eintrifft
- **THEN** endet das Warten zeitnah, Folgeaktionen bleiben skipped, Hosttimer/Ports werden freigegeben und der Exitcode ist 130.

#### Scenario: Frist nach begonnenem Schreiben
- **WHEN** die globale Frist nach gesendetem Schreibtelegramm vor dessen Antwort erreicht wird
- **THEN** wird kein weiterer Verifikations-/Mutationsschritt begonnen, das Ergebnis bleibt ehrlich teilweise/ungewiss und keine automatische Rücknahme wird gesendet.

#### Scenario: Verwalteter Heartbeat beim Ablaufende
- **WHEN** ein Plan nach expliziter managed-Konfiguration endet oder abgebrochen wird
- **THEN** endet der Hosttimer, während die Gerätezeit unverändert bleibt und weder Reconnect noch Bewegung ausgelöst werden.
