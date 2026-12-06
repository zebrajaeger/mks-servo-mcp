# wartung-und-referenzierung Specification

## Purpose
TBD - created by archiving change erweiterte-geraetekontrolle. Update Purpose after archive.
## Requirements
### Requirement: Explizite Wartung ohne Hintertür

Der Server SHALL Geräteadresse, Baudrate, Kalibrierung, Stallfreigabe, Homing, Neustart und Werkseinstellungen als eigene dokumentierte Wartungsoperationen anbieten. Operationen mit Bewegung, Reset, Buswechsel oder Schutzänderung SHALL `confirm: true` verlangen und SHALL nicht unbestätigt über generisches Parameterschreiben erreichbar sein.

#### Scenario: Werkseinstellungen ohne Bestätigung
- **WHEN** `factory_reset` ohne explizite Bestätigung aufgerufen wird
- **THEN** wird kein Telegramm gesendet und das Ergebnis beschreibt den fehlenden Wartungsauftrag.

### Requirement: Nachvollziehbare Adressänderung

`change_address` SHALL konfigurierte Adresskollisionen vorab ablehnen, die Operation am Bus exklusiv ausführen und die neue Adresse lesend prüfen. Ein Alias SHALL stabil bleiben; eine Konfigurationsdatei SHALL nicht still geändert werden. Unklare Änderungen SHALL weder als Erfolg noch als sicher zurückgerollt gemeldet werden.

#### Scenario: Zieladresse bereits konfiguriert
- **WHEN** die gewünschte Adresse bereits einem anderen Gerät am selben Bus zugeordnet ist
- **THEN** wird vor dem Schreiben ein Konflikt gemeldet.

#### Scenario: Bestätigung der Adressänderung geht verloren
- **WHEN** nach einem gesendeten Adresswechsel keine eindeutige Bestätigung vorliegt
- **THEN** werden alte und neue Adresse nur lesend geprüft und bei fehlender Eindeutigkeit ein unbekanntes Ergebnis statt eines wiederholten Schreibbefehls ausgegeben.

### Requirement: Baudratenänderung als Buswartung

`change_baud_rate` SHALL in dieser Erweiterungsstufe genau ein konfiguriertes Gerät am Bus und bestätigte physische Isolation verlangen. Der Hostport SHALL nach der Änderung angepasst und das Gerät lesend geprüft werden. Der Vorgang SHALL keine atomare Mehrgeräteumstellung behaupten.

#### Scenario: Zwei Motoren auf einem Bus
- **WHEN** bei zwei konfigurierten Geräten eine Baudratenänderung angefordert wird
- **THEN** wird die Operation ohne Schreibzugriff abgelehnt und auf die notwendige isolierte Inbetriebnahme verwiesen.

### Requirement: Optionaler geräteseitiger und verwalteter Heartbeat

`configure_heartbeat` SHALL die dokumentierte Schutzzeit `0x98` in ms explizit als `device_only`, `managed` oder `disabled` konfigurieren. Verwalteter Betrieb SHALL eine kleinere positive Sendeperiode und ausreichendes rechnerisches Deadlinebudget verlangen und lesende Heartbeats über die normale Buswarteschlange senden. Start oder Ende des Servers SHALL eine bestehende Geräteschutzzeit nicht ungefragt verändern.

#### Scenario: Verwaltete Sitzung endet
- **WHEN** der Server nach ausdrücklich aktiviertem verwaltetem Heartbeat endet
- **THEN** endet der Hosttimer, während die Geräteschutzzeit unangetastet bleibt und der dokumentierte Geräteschutz bei ausbleibenden Befehlen wirken kann.

#### Scenario: Unmögliche Heartbeat-Zeitplanung
- **WHEN** Sendeintervall und Antwortdeadline die gewünschte Geräteschutzzeit bereits aufbrauchen
- **THEN** wird die Konfiguration abgelehnt, bevor Schutzparameter geändert werden.

#### Scenario: Kommunikationsverlust bei verwaltetem Heartbeat
- **WHEN** ein Heartbeat nicht beantwortet wird und der Bus desynchronisiert wird
- **THEN** wird der Schutzbetrieb als gestört gemeldet und es erfolgen weder automatische Wiederverbindung noch Wiederaufnahme einer Bewegung.

### Requirement: Referenzierung und Kalibrierung mit Vorbedingungen

`home` SHALL den gewählten Homingmodus und bewusst vorbereitete Referenzparameter verlangen; `calibrate_encoder` SHALL die bestätigte unbelastete Welle verlangen. Homing SHALL Start und beobachteten Abschluss unterscheiden. Beobachtungsfristen SHALL endlich sein und bei Ablauf keinen mechanischen Stillstand vortäuschen.

#### Scenario: Kalibrierung unter unbekannter Last
- **WHEN** die unbelastete Welle nicht ausdrücklich bestätigt ist
- **THEN** wird die Kalibrierung ohne Telegramm abgelehnt und die Herstelleranforderung genannt.

#### Scenario: Homing-Beobachtung läuft ab
- **WHEN** Homing angenommen wurde, aber bis zur Deadline kein Abschluss beobachtet wird
- **THEN** lautet das Ergebnis nicht erfolgreich abgeschlossen und weist darauf hin, dass ohne gesonderten Stoppauftrag weiter Bewegung möglich ist.

### Requirement: Zustandsentwertung nach resetartigen Aktionen

Kalibrierung, Neustart, Werkseinstellungen und unklare resetartige Ergebnisse SHALL vorbereiteten Zustand und Nullpunktbezug entwerten. Der Server SHALL danach weder automatisch aktivieren noch referenzieren oder eine frühere Fahrt wiederholen. Hardwareevidenz SHALL Firmware und geprüften Aufbau nennen.

#### Scenario: Kalibrierung führt zu Geräteneustart
- **WHEN** das Gerät nach Kalibrierung neu startet
- **THEN** sind Vorbereitung und Referenz ungültig und weitere absolute Fahrten benötigen erneut explizite Vorbereitung und Referenzierung.

