## 1. Voraussetzungen und Abdeckungskatalog

- [x] 1.1 Softwareabschluss der drei archivierten Vorgänger und tatsächliche Firmware-/Hardwareevidenz prüfen; offene Zwei-Motor-Abnahmen gemäß Nutzerentscheidung vom 2026-12-06 als nicht blockierende Restpunkte führen (siehe proposal.md und design.md).
- [x] 1.2 Alle Befehle beider Handbücher mit Quelle, Protokoll, Datenformat, Persistenz, Seiteneffekt und Unterstützungs-/Teststand katalogisieren; Abdeckung gegen die Inhaltsverzeichnisse prüfen.
- [x] 1.3 Firmwareupdate, Modbus, Gruppen-/Synchronbetrieb, Drehzahlbetrieb, automatische Telemetrie, I/O-Schreiben und Massenschreiben als ausdrücklich zurückgestellte Funktionen dokumentieren.
- [x] 1.4 Rot: Strukturtests für ausführbaren Parameterkatalog, vollständige Metadaten und Ablehnung unbekannter Parameter schreiben; dann minimale Katalogstruktur grün implementieren.

## 2. Motor-, Bedienungs- und Kennungsparameter nach TDD

- [x] 2.1 Rot: Telegramm- und Grenzwerttests für Arbeitsstrom, persistente/flüchtige Variante, Haltestromanteil, Mikroschritte, En-Pegel, Richtung und Interpolation schreiben.
- [x] 2.2 Grün: diese Motorparameter mit dokumentierten Modell-/Modusgrenzen implementieren; 42D/57D-Stromgrenzen und fehlende Haltestromwirkung in vFOC beachten.
- [x] 2.3 Rot: Tests für Bildschirmabschaltung, Tastensperre und Benutzerkennung schreiben, einschließlich nicht lesbarer Parameter und unbekannter Kennungen.
- [x] 2.4 Grün: Bedienungs-/Kennungsparameter und separates Schreibbestätigungs-/Rückleseergebnis implementieren; bei grünen Tests refaktorieren.

## 3. PID, Schutz- und Referenzparameter nach TDD

- [x] 3.1 Rot: Tests für vFOC-/CLOSE-PID mit dokumentierten Werteformaten und Modusvorbedingungen schreiben.
- [x] 3.2 Grün: PID-Parameterfamilien implementieren und anschließend bei grünen Tests aufräumen.
- [x] 3.3 Rot: Tests für Überstrom-/Stall- und Positionsabweichungsschutz sowie rohen Zielschwellenwert 0x95 und ausdrückliche Bestätigung schreiben.
- [x] 3.4 Grün: Schutzparameter mit Metadaten und ohne ungeprüfte Gradumrechnung implementieren.
- [x] 3.5 Rot: Tests für Homing-Portzuordnung, Richtung/Geschwindigkeit, Drehmoment/Offset, Einzelrundenrückkehr und Limitschalterparameter schreiben.
- [x] 3.6 Grün: Referenzparameter implementieren; Auswirkungen auf künftiges Einschalt-/Homingverhalten sichtbar machen und bei grünen Tests refaktorieren.

## 4. Diagnose und öffentliche Parameterwerkzeuge nach TDD

- [x] 4.1 Rot: Tests für Geschwindigkeit, empfangene Pulse, rohe kumulative Position, Positionsfehler, Homing, Stall und I/O-Eingangszustand einschließlich Teilfehlern schreiben.
- [x] 4.2 Grün: Diagnoseabfragen ohne Schreibseiteneffekte implementieren; danach gemeinsame Decoder bei grünen Tests vereinheitlichen.
- [x] 4.3 Rot: MCP-Vertragstests für list_capabilities, list_parameters, read_parameter, write_parameter und get_diagnostics einschließlich Persistenzfehlern schreiben.
- [x] 4.4 Grün: Werkzeuge registrieren; Unterschiede zwischen dokumentiert, implementiert und hardwarevalidiert sichtbar machen; Wartungsparameter nicht unbestätigt freigeben.

## 5. Buswartung nach TDD

- [x] 5.1 Rot: Tests für Adresskonflikt, exklusive Wartung, verlorene Bestätigung, lesende Prüfung an alter/neuer Adresse und stabile Aliase schreiben.
- [x] 5.2 Grün: change_address mit ehrlichen Teilergebnissen und ohne stilles Ändern der Konfigurationsdatei implementieren.
- [x] 5.3 Rot: Tests für verweigerte Mehrgeräte-Baudänderung, bestätigte Isolation, Hostportwechsel und begrenzte lesende Recovery schreiben.
- [x] 5.4 Grün: change_baud_rate für den isolierten Einzelgerätebus implementieren; danach Wartungssperre bei grünen Tests refaktorieren.

## 6. Heartbeat nach TDD

- [x] 6.1 Rot: Tests für device_only/managed/disabled, 0x98-Kodierung, Zeitbudget und ausbleibende implizite Startkonfiguration mit simulierter Zeit schreiben.
- [x] 6.2 Grün: ausdrückliche configure_heartbeat-Operation und lesende Heartbeats über die normale Warteschlange implementieren.
- [x] 6.3 Rot: Tests für zwei Geräte, Kommunikationsfehler, Timerfreigabe, unveränderte Gerätezeit beim Prozessende und fehlende automatische Bewegungswiederaufnahme schreiben.
- [x] 6.4 Grün/Refactoring: Heartbeat-Lifecycle und Störungsmeldungen vervollständigen; keine harte Echtzeit- oder zertifizierte Sicherheitsgarantie behaupten.

## 7. Bewegende und resetartige Wartung nach TDD

- [x] 7.1 Rot: Tests für Kalibrierung nur bei bestätigt unbelasteter Welle, Stallfreigabe und deren dokumentierte Antwortzustände schreiben.
- [x] 7.2 Grün: calibrate_encoder und clear_stall implementieren; Geräte-Neustart nach Kalibrierung berücksichtigen.
- [x] 7.3 Rot: Tests für expliziten Homingmodus, vorbereitete Referenzparameter, Annahme/Abschluss und Beobachtungstimeout ohne falschen Stillstand schreiben.
- [x] 7.4 Grün: home mit endlicher Beobachtung implementieren; kein automatisches mechanisches Verfahren auswählen.
- [x] 7.5 Rot: Tests für bestätigten Neustart/Werksreset, entwertete Vorbereitung/Referenz und keine automatische Freigabe oder Wiederholungsfahrt schreiben.
- [x] 7.6 Grün: restart_device und factory_reset implementieren; anschließend resetartige Wartung bei grünen Tests vereinheitlichen.

## 8. Dokumentation und Hardwareevidenz

- [x] 8.1 Beide READMEs und ausführliche Parameterreferenz um implementierte Familien, Einheiten, Persistenz, Risiken, Heartbeat und gezielt zurückgestellte Funktionen ergänzen.
- [x] 8.2 Getrennte Hardwaretestprofile für lesende Diagnose, reversible Parameter, isolierte Buswartung und bewegende/resetartige Wartung mit eigenen ausdrücklichen Freigaben erstellen.
- [x] 8.3 Mit Nutzerfreigabe ausgewählte 42D-Parameter, Heartbeat-Verhalten und Wartungsoperationen am geeigneten Aufbau prüfen; vorher/nachher Werte sowie Firmware dokumentieren. Ohne Freigabe bleiben diese Prüfaufgaben offen.
- [x] 8.4 Gesamte hardwarefreie Suite, Paketprüfung, Katalogabdeckung und OpenSpec-Validierung ausführen; keine ungetestete Firmware-/57D-Funktion als hardwarevalidiert ausweisen.
