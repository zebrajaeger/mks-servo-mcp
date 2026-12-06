# Getrennte Hardwaretestprofile

Dies sind manuelle Prüfprofile, keine automatisch gestartete Suite. Standardtests
und CI bleiben hardwarefrei. Kein Profil enthält eine pauschale Freigabe. Vor
jedem schreibenden/bewegenden Profil konkrete Aktion, Parameterwerte, Port,
Adresse, Baudrate und Aufbau ausdrücklich freigeben lassen. `confirm: true`
im MCP-Aufruf ersetzt diese Freigabe nicht. Nicht veröffentlichen.

## Gemeinsames Protokoll

Vorher: Datum, Port/Adapter, Modell, angeschlossene Geräte, separate 12–24-V-
Versorgung, Verkabelung, Firmwarequelle (Display vs. tatsächlich gelesene Bytes),
vorbereiteter Modus, Enable, Rohposition und relevante Parameter notieren.
Nachher: gesendete Telegramme und Rohantworten, Schreibbestätigung getrennt vom
Rücklesen, beobachtete Mechanik, Kommunikationsfehler und letzte sichere
Kenntnis protokollieren. Kein automatischer Retry oder Rückschreiben bei Fehler.
Nach unbekanntem Ergebnis stoppen und Aufbau prüfen; Kommunikationsstopp ist
kein zertifizierter Not-Aus. Strom abschaltbar halten, mechanische Risiken vorher prüfen.

## Profil A: Nur lesende Diagnose

Freigabe: konkreter Port/Adresse/Baudrate und erlaubte Abfragen, kein Scan.
Prüfen: Geschwindigkeit, Pulse, Rohposition, Fehler, Homing, Stall, Eingänge,
einzelne Parameter. Teilergebnisse behalten, unbekannte Firmware nicht erfinden.
Mikroschritte 256 wurden bereits einzeln an COM11/1/38400 als Rohbyte 00 gelesen;
das ist kein vollständiger Profildurchlauf oder Schreibnachweis. Kein Setzen von
Enable/Nullpunkt/Modus, kein Motorverfahren. Zweites Gerät nur eindeutig adressiert.

## Profil B: Reversible Einzelparameter

Eigene Freigabe pro Name und konkretem Vorher-/Nachherwert, einschließlich
Persistenzwahl. Zunächst unbelasteten geeigneten Aufbau und niedrigen
Motornennstrom prüfen. Vorwert lesen; nur bei bekanntem Vorwert und ausdrücklich
freigegebenem Rückweg ändern. Schreibbestätigung/Rücklesen getrennt erfassen;
Rücksetzen ist eine zweite ausdrücklich erlaubte Aktion, kein stilles Rollback.
PID, Schutz, Enable-Pegel und Einschalt-Homing sind nicht allein wegen ihrer
Lesbarkeit harmlose reversible Einstellungen. Keine pauschale Massenänderung.

## Profil C: Isolierte Buswartung

Eigene Freigabe für konkrete neue Adresse bzw. alte/neue Baudrate. Nur ein
physisch angeschlossenes Gerät, bei Baudänderung genau ein konfiguriertes Gerät.
Keine laufende Bewegung, keine weiteren Busnutzer. Konflikte und Verdrahtung
prüfen. Genau einen Schreibversuch protokollieren; begrenzte lesende Prüfung
von alter/neuer Identität. Alias muss stabil bleiben, Datei darf sich nicht
ändern. Bei Unklarheit keine weiteren Konfigurationsversuche; Laufzeitabbildung
und tatsächlich antwortende Adresse/Baudrate unabhängig klären.

## Profil D: Bewegende/resetartige Wartung und Schutz-Heartbeat

Jede Operation einzeln freigeben: Kalibrierung mit ausdrücklich unbelasteter
Welle; Homing mit ausgewähltem Verfahren, sicherer Richtung/Geschwindigkeit,
Limitverdrahtung, Strom und maximal vertretbarem Weg; Stallfreigabe bei sicherem
Lastzustand; Neustart/Werksreset mit erwarteten Folgen für Enable, Adresse,
Baudrate und Einschalt-Homing. Motor befestigen, Gefahrenbereich räumen,
Versorgung unabhängig abschaltbar halten. Keine unbeaufsichtigte Anschlagfahrt.

Heartbeat ebenfalls eigene Freigabe mit Gerätezeit, Modus und Intervall.
Zunächst ohne Bewegung konfigurieren; Vor-/Nachwert und Wirkung fehlender
Befehle beobachten. Eine Prüfung des Schutzstopps unter Bewegung braucht eine
zusätzliche konkrete Bewegungsfreigabe. Prozessende darf keine Schutzzeit
deaktivieren; keine automatische Wiederaufnahme nach Kommunikationverlust.
Homingdeadline bedeutet nur Beobachtungsende, nicht mechanischen Stillstand.

## Offen

Aufgabe 8.3 ist im ausgewählten Umfang abgeschlossen: screen_off reversibel,
Heartbeat managed/device_only mit Wiederherstellung auf 0 ms ohne Fahrt und
gesondert freigegebene Adresswartung 1→2→1 am vorhandenen 42D. Rohdaten und
Freigaben in `doc/akzeptanz-erweiterte-geraetekontrolle.md`. Kein Nachweis eines
Schutzstopps unter Bewegung. Andere Parameter-/Wartungsfamilien sowie
Zwei-Motor- und 57D-Abnahmen bleiben ungeprüft; Ergebnisse nicht aus Simulation ableiten.
