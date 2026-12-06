## Context

Dieser Change setzt die drei Vorgänger voraus und erweitert die Gerätebasis, nicht die Prüfstandslogik. Der langfristige Wunsch lautet vollständige Kontrolle. Statt einen unbeschränkten „Raw command“-Zugang als Vollständigkeit auszugeben, werden dokumentierte Operationen katalogisiert, typisiert und mit überprüfbarem Unterstützungsstand veröffentlicht.

Für die hardwarefreie Umsetzung gilt gemäß Nutzerentscheidung vom 2026-12-06 der archivierte Softwareabschluss als Abhängigkeitsgrenze. Die offenen Zwei-Motor-Hardwareabnahmen der Vorgänger bleiben dokumentierte, nicht blockierende Restpunkte; daraus folgt weder eine Freigabe realer Zugriffe noch zusätzliche Hardwareevidenz.

Primärquelle ist das RS485-Handbuch V1.0.9, insbesondere Abschnitte 5–8. Das Modbus-Handbuch dient dem Abdeckungskatalog und der Abgrenzung, nicht als Spezifikation bereits implementierter Modbus-Funktionen. Firmware und tatsächliche 57D-Verträglichkeit bleiben bis zu Hardwareprüfungen ausdrücklich unbestätigt.

## Goals / Non-Goals

**Ziele:** klar abgegrenzte Parameter-/Diagnoseerweiterung, explizite Wartung, nachvollziehbarer Supportkatalog, optionale Heartbeat-Verwaltung und korrekte Behandlung von Kommunikations- und Referenzverlust.

**Nicht-Ziele:** IAP/Firmwareübertragung, Modbus-Umschaltung, Massenschreiben, I/O-Ausgänge, aktive Telemetriestreams, kontinuierlicher Drehzahlbetrieb, Gruppen-/Synchronbetrieb oder Messabläufe. Keine implizite Sicherheitsrichtlinie für konkrete Mechanik.

## Decisions

### Abdeckungskatalog und typisierte Beschreibungen

Ein versionierter Katalog erfasst jeden dokumentierten Befehl aus beiden PDFs mit Abschnitt/Seite, Protokoll, Opcode oder Register, Datenformat, Einheit, Modell-/Modusgrenzen, Seiteneffekt, Persistenz, Implementierungsstand und Testevidenz. Status unterscheidet `implemented`, `deferred`, `unsupported` und `unknown`; Hardwareevidenz ist eine separate Eigenschaft. Ein Simulatorbeleg ist kein Hardwarebeleg.

Der ausführbare Parameterkatalog ist eine geprüfte Teilmenge. Keine beliebigen Register/Bytes aus Toolargumenten. Einträge enthalten Codec, validierbare Werte, Lese-/Schreibfähigkeit und explizite Dokumentationsquelle. Alle folgenden Gruppen sind Bestandteil dieses Changes:

| Gruppe | Verbindlicher Umfang und Quelle im RS485-Handbuch |
| --- | --- |
| Motorparameter | Arbeitsstrom mit dokumentierter persistenter/nichtpersistenter Variante, Haltestromanteil, Mikroschritte, En-Pegel, Richtung, Interpolation; Abschnitte 5.2.3–5.2.9 |
| Bedienung und Kennung | Bildschirmabschaltung, Tastensperre, Benutzerkennung; Abschnitte 5.1.12 und 5.2 |
| Regelparameter | vFOC- und CLOSE-PID, nur für passenden Betriebsmodus; Abschnitt 5.3 |
| Schutz | Überstrom-/Stall- und Positionsabweichungsschutz, Heartbeat `0x98`, Zielschwelle `0x95`; Abschnitte 5.2.16–17 und 5.4 |
| Diagnose | Geschwindigkeit, empfangene Pulse, rohe kumulative Position, Positionsfehler, Homingzustand, Stallzustand und I/O-Eingangszustand; Abschnitte 5.1, 5.4.3 und 6.1 |
| Referenzparameter | Portzuordnung, Homingrichtung/-geschwindigkeit, Drehmoment/Offset, Einzelrunden-Nullrückkehr und Limitschalterparameter; Abschnitte 7.3 und 8.1 |
| Wartungsaktionen | Adresse/Baudrate ändern, Encoder kalibrieren, Stall freigeben, Homing auslösen, Neustart und Werkseinstellungen; Abschnitte 5.2.10–11, 5.2.1, 5.4.4, 5.5 und 7.3.6 |

Arbeitsmodus und Antwortstrategie verbleiben zunächst unter dem vorhandenen `prepare_device`; Gruppenadresse und Protokollumschaltung werden katalogisiert, aber nicht freigegeben. Das verhindert widersprüchliche Einstellungen zu Basisoperationen. Lesende Komplettabfragen werden ebenfalls katalogisiert, nicht zusätzlich implementiert.

Mikroschritte 1–256 werden fachlich angeboten; die Ein-Byte-Kodierung verwendet
0 für 256. Die Lesekodierung ist am 2026-12-06 bei nutzerseitig am Display
eingestellten 256 Mikroschritten durch `FB 01 84 00 80` am vorhandenen 42D
beobachtet (siehe Akzeptanzbericht). Die Schreibkodierung folgt dem dokumentierten
gleichen Parameterformat beim Lesen/Schreiben (5.1.10), bleibt aber ausdrücklich
nicht hardwarevalidiert; ebenso liegt kein 57D-Beleg vor.

### MCP-Erweiterung

`list_capabilities(device)` und `list_parameters(device)` veröffentlichen Fähigkeiten/Parameter einschließlich unbekannter Firmwareeinschränkungen. `read_parameter(device, name)`, `write_parameter(device, name, value, persistence?, confirm?)` und `get_diagnostics(device)` bilden reguläre Zugriffe ab. Lesbare Konfiguration verwendet den dokumentierten Parameterlesebefehl `0x00`; die spezielle `0xFFFF`-Antwort bedeutet „nicht lesbar“, nicht Maximalwert.

Wartung verwendet eigene Werkzeuge: `change_address`, `change_baud_rate`, `calibrate_encoder`, `clear_stall`, `home`, `restart_device` und `factory_reset`. Schutz-Heartbeat nutzt `configure_heartbeat`. Verändernde Eingriffe mit Bewegung, Reset, Buswechsel oder Schutzänderung verlangen `confirm: true`; dies ist eine ausdrückliche API-Intention, kein behaupteter unabhängiger menschlicher Sicherheitsnachweis. Parameter mit Wartungswirkung sind nicht gleichzeitig ungesichert über `write_parameter` erreichbar.

### Werte, Persistenz und Rücklesen

Gemäß Nutzerentscheidung werden mehrdeutige Parameterantworten sicher abgelehnt:
Ist bei einer erwarteten Antwort mit mehr als zwei Nutzdatenbytes bereits das
Präfix eine prüfsummengültige kurze `0xFFFF`-Antwort, kann auch ein fragmentierter
regulärer Wert vorliegen. Der Bus meldet `ambiguous`, entwertet die Verbindung
und verlangt ausdrückliche Recovery; weder Wiederholung noch Verifikation
werden behauptet. Bei bereits bestätigtem Schreiben bleibt das Ergebnis
„bestätigt, nicht verifiziert“. Das gilt auch für eine tatsächlich kurze
Nichtlesbarantwort solcher Parameter, weil sie nicht sicher unterscheidbar ist.

Einheiten sind explizit: Strom in mA, Heartbeat in ms, PID als dokumentierte Gerätewerte. 42D-Stromwerte über 3000 mA und 57D über 5200 mA werden abgewiesen; diese Geräte-Maxima ersetzen nicht die Nennwerte des tatsächlich montierten Motors. Ohne ausreichend bekannte Modellgrenze wird ein grenzabhängiger Schreibzugriff abgelehnt statt eine 57D-Grenze zu unterstellen. Haltestromanteil ist laut S. 37 in vFOC nicht wirksam und wird dort nicht als gültige Steuerwirkung bestätigt.

Persistenz wird nicht erfunden: Arbeitsstrom besitzt dokumentierte Varianten; andere Parameter erhalten ihren dokumentierten oder unbekannten Persistenzstatus. Ein angefordertes nicht unterstütztes Speicherverhalten wird abgelehnt. Erfolgreicher Schreibstatus und tatsächlich rückgelesener Wert werden getrennt ausgegeben. Kein stilles Backup/Restore oder Schreiben zur „Verifikation“. Ein Rücklesefehler nach bestätigtem Schreiben ergibt „angewendet, nicht verifiziert“, keinen vollständigen Rollback.

Die Zielschwelle `0x95` ist laut Handbuch anders skaliert als die 16384er Encoderkoordinate. Deshalb wird sie zunächst als ausdrücklich benannter roher uint16-Gerätewert angeboten, nicht mit einer ungeprüften Gradumrechnung. Das optionale Warten auf Zielposition verwendet weiterhin die unabhängig gelesene Encoderposition.

### Geräteadresse und Busbaudrate

Adressänderungen lehnen bereits konfigurierte Zieladressen ab. Unbekannte externe Geräte bleiben eine dokumentierte Grenze. Der Vorgang hält eine Wartungssperre am Bus, sendet genau einen Änderungsbefehl und prüft am neuen Ziel. Gerätealias bleibt stabil; die Laufzeitzuordnung wird nur mit klar erkennbarem Ergebnis aktualisiert. Die Konfigurationsdatei wird nicht still überschrieben. Bei Antwortverlust werden alte und neue Adresse lesend geprüft; ohne Eindeutigkeit lautet das Ergebnis unbekannt.

Baudrate ist eine Eigenschaft des ganzen Busses. `change_baud_rate` ist in dieser Stufe nur für einen isolierten Bus mit genau einem konfigurierten und tatsächlich allein angeschlossenen Gerät zulässig; die Isolation wird ausdrücklich bestätigt. Mehrgeräteumstellung kann teilweise gelingen und wird daher nicht als atomare Einzelgeräteaktion angeboten. Nach der Änderung wird der Hostport neu geöffnet und lesend geprüft. Bei Scheitern begrenzt auf alte/neue Baudrate prüfen, keine automatische wiederholte Konfiguration.

### Heartbeat: Gerätefunktion versus verwaltete Sitzung

Das Handbuch beschreibt auf S. 45 mit `0x98` eine geräteseitige Schutzzeit in ms; null deaktiviert sie. Der Motor soll bei ausbleibenden Hostbefehlen dringend stoppen. Das ist kein zertifizierter Not-Aus und sein Verhalten muss pro Firmware geprüft werden.

`configure_heartbeat` unterscheidet `device_only`, `managed` und `disabled`. Jeder Moduswechsel ist explizit bestätigt. `device_only` setzt nur die Zeit und erklärt, dass ohne weitere Befehle der Schutz auslösen kann. `managed` verlangt eine positive Gerätezeit und ein kleineres positives Sendeintervall. Die Sitzung sendet nicht verändernde Zustandsabfragen an genau dieses Gerät über dieselbe Buswarteschlange; keine Timer umgehen Buskoordination. Konfigurationen, bei denen Deadline und Intervall die Schutzzeit schon rechnerisch aufbrauchen, werden abgelehnt; verbleibende Zeitreserve wird angezeigt, keine harte Timinggarantie versprochen.

Nach einem Kommunikationsfehler wird nicht automatisch neu verbunden oder Bewegung wiederaufgenommen. Der verwaltete Heartbeat wird als gestört gemeldet; der Geräteschutz soll ohne ankommende Befehle wirken. Beim Serverende stoppt der Hosttimer; die Gerätezeit wird nicht still deaktiviert. `disabled` setzt explizit null und beendet den Timer. Bestehende externe Heartbeat-Einstellungen bleiben ohne entsprechenden Toolaufruf unverändert.

### Bewegende und resetartige Wartung

Kalibrierung verlangt eine bestätigte unbelastete Welle; laut S. 36 startet das Gerät danach neu. Homing verlangt den ausdrücklichen Modus und zuvor bewusst gesetzte/gelesene Referenzparameter; mechanischer Anschlag oder Endschalter werden nicht automatisch gewählt. Für Homing existiert eine endliche Beobachtungsfrist, deren Ablauf nicht automatisch mechanisch stoppt. Neustart, Kalibrierung und Werkseinstellungen entwerten vorbereiteten Zustand und Nullpunktbezug. Nach Reset keine automatische Freigabe, Wiederholung einer Fahrt oder unbemerkte Neueinrichtung.

## Risks / Trade-offs

- Mehr Parameter bedeuten mehr Modell-/Firmwarevarianten. Der Katalog hält Unsicherheit sichtbar und Tests trennen Codec, Verhalten und Hardwareevidenz.
- Manche Einstellungen verändern zukünftiges Einschaltverhalten. Dokumentation und Toolbeschreibungen nennen Persistenz und möglichen automatischen Nullrücklauf.
- Ein bestätigter Parameterwert bedeutet keine für die angeschlossene Mechanik geeignete Einstellung. Diese Entscheidung bleibt beim aufrufenden Projekt.
- Heartbeat-Fortschritt über normale Befehle ist firmwareabhängig. Nur eine real geprüfte Kombination darf als hardwarevalidiert bezeichnet werden.
- Wartung ist oft nicht rückrollbar. Teilergebnisse sind wichtiger als ein irreführendes Alles-oder-nichts-Versprechen.

## Einführung und Prüfungen

Zuerst den vollständigen Handbuchkatalog erstellen und die abgegrenzten Operationen gegen ihn prüfen; danach pro Parameterfamilie goldenes Telegramm und Fehlerfall als rote Tests, Implementierung, Refactoring. Busänderungen und bewegende Wartung ausschließlich in isolierten, bewusst freigegebenen Hardwaretests. Vorher/nachher Werte sowie Firmware dokumentieren. Jede zurückgestellte Befehlsfamilie erhält einen konkreten Grund und eine spätere Change-Grenze; dieser Change ist nach den hier festgelegten Familien abgeschlossen, nicht erst nach unbegrenzt vielen Erweiterungen.
