## 1. Voraussetzungen und Abdeckungskatalog

- [ ] 1.1 Abschluss der drei Vorgänger und tatsächliche Firmware-/Hardwareevidenz prüfen.
- [ ] 1.2 Alle Befehle beider Handbücher mit Quelle, Protokoll, Datenformat, Persistenz, Seiteneffekt und Unterstützungs-/Teststand katalogisieren; Abdeckung gegen die Inhaltsverzeichnisse prüfen.
- [ ] 1.3 Firmwareupdate, Modbus, Gruppen-/Synchronbetrieb, Drehzahlbetrieb, automatische Telemetrie, I/O-Schreiben und Massenschreiben als ausdrücklich zurückgestellte Funktionen dokumentieren.
- [ ] 1.4 Rot: Strukturtests für ausführbaren Parameterkatalog, vollständige Metadaten und Ablehnung unbekannter Parameter schreiben; dann minimale Katalogstruktur grün implementieren.

## 2. Motor-, Bedienungs- und Kennungsparameter nach TDD

- [ ] 2.1 Rot: Telegramm- und Grenzwerttests für Arbeitsstrom, persistente/flüchtige Variante, Haltestromanteil, Mikroschritte, En-Pegel, Richtung und Interpolation schreiben.
- [ ] 2.2 Grün: diese Motorparameter mit dokumentierten Modell-/Modusgrenzen implementieren; 42D/57D-Stromgrenzen und fehlende Haltestromwirkung in vFOC beachten.
- [ ] 2.3 Rot: Tests für Bildschirmabschaltung, Tastensperre und Benutzerkennung schreiben, einschließlich nicht lesbarer Parameter und unbekannter Kennungen.
- [ ] 2.4 Grün: Bedienungs-/Kennungsparameter und separates Schreibbestätigungs-/Rückleseergebnis implementieren; bei grünen Tests refaktorieren.

## 3. PID, Schutz- und Referenzparameter nach TDD

- [ ] 3.1 Rot: Tests für vFOC-/CLOSE-PID mit dokumentierten Werteformaten und Modusvorbedingungen schreiben.
- [ ] 3.2 Grün: PID-Parameterfamilien implementieren und anschließend bei grünen Tests aufräumen.
- [ ] 3.3 Rot: Tests für Überstrom-/Stall- und Positionsabweichungsschutz sowie rohen Zielschwellenwert 0x95 und ausdrückliche Bestätigung schreiben.
- [ ] 3.4 Grün: Schutzparameter mit Metadaten und ohne ungeprüfte Gradumrechnung implementieren.
- [ ] 3.5 Rot: Tests für Homing-Portzuordnung, Richtung/Geschwindigkeit, Drehmoment/Offset, Einzelrundenrückkehr und Limitschalterparameter schreiben.
- [ ] 3.6 Grün: Referenzparameter implementieren; Auswirkungen auf künftiges Einschalt-/Homingverhalten sichtbar machen und bei grünen Tests refaktorieren.

## 4. Diagnose und öffentliche Parameterwerkzeuge nach TDD

- [ ] 4.1 Rot: Tests für Geschwindigkeit, empfangene Pulse, rohe kumulative Position, Positionsfehler, Homing, Stall und I/O-Eingangszustand einschließlich Teilfehlern schreiben.
- [ ] 4.2 Grün: Diagnoseabfragen ohne Schreibseiteneffekte implementieren; danach gemeinsame Decoder bei grünen Tests vereinheitlichen.
- [ ] 4.3 Rot: MCP-Vertragstests für list_capabilities, list_parameters, read_parameter, write_parameter und get_diagnostics einschließlich Persistenzfehlern schreiben.
- [ ] 4.4 Grün: Werkzeuge registrieren; Unterschiede zwischen dokumentiert, implementiert und hardwarevalidiert sichtbar machen; Wartungsparameter nicht unbestätigt freigeben.

## 5. Buswartung nach TDD

- [ ] 5.1 Rot: Tests für Adresskonflikt, exklusive Wartung, verlorene Bestätigung, lesende Prüfung an alter/neuer Adresse und stabile Aliase schreiben.
- [ ] 5.2 Grün: change_address mit ehrlichen Teilergebnissen und ohne stilles Ändern der Konfigurationsdatei implementieren.
- [ ] 5.3 Rot: Tests für verweigerte Mehrgeräte-Baudänderung, bestätigte Isolation, Hostportwechsel und begrenzte lesende Recovery schreiben.
- [ ] 5.4 Grün: change_baud_rate für den isolierten Einzelgerätebus implementieren; danach Wartungssperre bei grünen Tests refaktorieren.

## 6. Heartbeat nach TDD

- [ ] 6.1 Rot: Tests für device_only/managed/disabled, 0x98-Kodierung, Zeitbudget und ausbleibende implizite Startkonfiguration mit simulierter Zeit schreiben.
- [ ] 6.2 Grün: ausdrückliche configure_heartbeat-Operation und lesende Heartbeats über die normale Warteschlange implementieren.
- [ ] 6.3 Rot: Tests für zwei Geräte, Kommunikationsfehler, Timerfreigabe, unveränderte Gerätezeit beim Prozessende und fehlende automatische Bewegungswiederaufnahme schreiben.
- [ ] 6.4 Grün/Refactoring: Heartbeat-Lifecycle und Störungsmeldungen vervollständigen; keine harte Echtzeit- oder zertifizierte Sicherheitsgarantie behaupten.

## 7. Bewegende und resetartige Wartung nach TDD

- [ ] 7.1 Rot: Tests für Kalibrierung nur bei bestätigt unbelasteter Welle, Stallfreigabe und deren dokumentierte Antwortzustände schreiben.
- [ ] 7.2 Grün: calibrate_encoder und clear_stall implementieren; Geräte-Neustart nach Kalibrierung berücksichtigen.
- [ ] 7.3 Rot: Tests für expliziten Homingmodus, vorbereitete Referenzparameter, Annahme/Abschluss und Beobachtungstimeout ohne falschen Stillstand schreiben.
- [ ] 7.4 Grün: home mit endlicher Beobachtung implementieren; kein automatisches mechanisches Verfahren auswählen.
- [ ] 7.5 Rot: Tests für bestätigten Neustart/Werksreset, entwertete Vorbereitung/Referenz und keine automatische Freigabe oder Wiederholungsfahrt schreiben.
- [ ] 7.6 Grün: restart_device und factory_reset implementieren; anschließend resetartige Wartung bei grünen Tests vereinheitlichen.

## 8. Dokumentation und Hardwareevidenz

- [ ] 8.1 Beide READMEs und ausführliche Parameterreferenz um implementierte Familien, Einheiten, Persistenz, Risiken, Heartbeat und gezielt zurückgestellte Funktionen ergänzen.
- [ ] 8.2 Getrennte Hardwaretestprofile für lesende Diagnose, reversible Parameter, isolierte Buswartung und bewegende/resetartige Wartung mit eigenen ausdrücklichen Freigaben erstellen.
- [ ] 8.3 Mit Nutzerfreigabe ausgewählte 42D-Parameter, Heartbeat-Verhalten und Wartungsoperationen am geeigneten Aufbau prüfen; vorher/nachher Werte sowie Firmware dokumentieren. Ohne Freigabe bleiben diese Prüfaufgaben offen.
- [ ] 8.4 Gesamte hardwarefreie Suite, Paketprüfung, Katalogabdeckung und OpenSpec-Validierung ausführen; keine ungetestete Firmware-/57D-Funktion als hardwarevalidiert ausweisen.
