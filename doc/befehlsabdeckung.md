# Befehlsabdeckung V1.0.9

## Aktueller Implementierungsstand nach der Erweiterung

Hardwarefortschreibung: am 2026-12-06 sind zusätzlich sieben Diagnoseabfragen,
screen_off false→true→false, Heartbeatkonfiguration/Hostperiodik ohne Bewegung
und Adresswartung 1→2→1 an einem 42D belegt. Ausgangswerte wiederhergestellt.
Kein Schutzstopp unter Bewegung, keine weiteren Wartungsfamilien und kein
57D-Nachweis. Diese konkrete Evidenz im Akzeptanzbericht ersetzt die früheren
pauschalen Nichtvalidiert-Aussagen nur für genau diese ausgewählten Prüfungen.

Die folgenden Tabellen bewahren die **Ausgangsstände vor der Erweiterung** als
Abdeckungsaudit. Für die neu umgesetzte Software gilt folgende explizite
Statusfortschreibung; dadurch sind Tabellenwerte `unknown` für diese Befehle
nicht als aktuelles Implementierungsdefizit zu lesen:

- `implemented`: Parameter 0x83, 0x9B, 0x84, 0x85, 0x86, 0x87, 0x89, 0x8F,
  0x42, 0x96, 0x97, 0x88, 0x9D, 0x95, 0x9E, 0x90, 0x94, 0x9A und deren
  dokumentierte Einzelabfragen über 0x00 (Benutzerkennung direkt über 0x42).
- `implemented`: Diagnose 0x32, 0x33, 0x35, 0x39, 0x3B, 0x3E und 0x34.
- `implemented`: exklusive Wartung 0x8B/0x8A, expliziter Heartbeat 0x98,
  Kalibrierung 0x80, Stallfreigabe 0x3D, Homing 0x91, Reset 0x41/0x3F.
- Teststand: hardwarefreie Codec-, Grenzwert-, Telegramm-, Lifecycle- und
  MCP-Vertragstests unter `test/`; genaue Rot-/Grün-Nachweise und Gateergebnisse
  im Akzeptanzbericht. Hardwarestand dieser neuen Schreib-/Wartungsfunktionen
  **nicht validiert**, 57D und Modbus weiterhin ungeprüft. Einzige neue lesende
  Beobachtung: 0x84 liefert 00 bei Displayeinstellung 256 am vorhandenen 42D.
- Alle `deferred`-Einträge bleiben zurückgestellt. Keine neue Funktion wird
  allein wegen ihres Handbucheintrags als firmwarevalidiert ausgegeben.

## Quellen, Status und Evidenz

RS bezeichnet `MKS SERVO42&57D_RS485 User Manual V1.0.9.pdf` (108 Seiten),
MB bezeichnet `MKS SERVO42&57D_Modbus RTU User Manual V1.0.9.pdf` (68 Seiten),
jeweils im Verzeichnis `doc/`. Seitenangaben sind die gedruckten PDF-Seiten.
Der Katalog ist eine Dokumentation, keine Freigabe beliebiger Telegramme.

Jede Zeile nennt Abschnitt/Seite, Opcode bzw. Register, Datenformat und Einheit,
Seiteneffekt, Persistenz und Support. Numerische Mehrbytefelder sind big-endian;
RS-Rahmen haben FA/FB und additive Prüfsumme, MB CRC16. MB-Zahlen in der
Spalte Funktion sind hexadezimal, Register sind Startadressen, nicht eine
Zusicherung einzeln adressierbarer Teilparameter.

Support `implemented` bedeutet vorhandene Software, `deferred` bewusst später,
`unknown` noch nicht implementierter Umfang dieses Changes. Die nachfolgenden
Tabellen sind der Ausgangsstand vor der Parametererweiterung. Hardwarevalidierung
ist davon unabhängig: nur RS 0x31, 0x3A, Moduslesen über 0x00/0x82, 0xF1 und
die im Basisakzeptanzbericht dokumentierten Vorbereitungs-/Bewegungsoperationen
sind an **einem** 42D beobachtet. Keine Zeile ist für 57D oder Modbus
hardwarevalidiert. Simulatorbelege stehen in `test/`, reale Evidenz in
`akzeptanz-serielle-geraetekommunikation.md` und
`akzeptanz-mcp-basissteuerung.md`. Displayangabe v1.0.9 ist keine erfolgreiche
RS-Versionsabfrage; 0x40 läuft am geprüften Aufbau in Timeout.

Persistenz `—` bedeutet nicht anwendbar (Abfrage/Einmalaktion), `unknown` keine
hier ausreichend explizit belegte Speichergarantie. Ein Bildschirmparameter
allein ist kein Nachweis einer Flash-Speicherung. Aktions- und Steuerwerte
werden nicht als dauerhaft gespeichert zugesichert. `saved/volatile` ist nur
für die ausdrücklich dokumentierten RS-Arbeitsstromvarianten belegt.

Modell-/Modusgrenzen gelten zeilenübergreifend: 42D-Arbeitsstrom höchstens
3000 mA, 57D höchstens 5200 mA, tatsächlicher Motornennstrom kann niedriger
sein. Haltestrom wirkt nur OPEN/CLOSE, nicht vFOC. PID verlangt passenden
vFOC-/CLOSE-Modus; Busbewegung SR-Modus, explizite Vorbereitung und Enable;
absolute Bewegung zusätzlich gültige Referenz. Unbekannte Firmware bleibt
unbekannt. Zusätzliche Einschränkungen stehen bei der jeweiligen Funktion.

## RS: Parameter, Diagnose und Wartung

| Abschnitt / Seite | Opcode | Datenformat / Einheit | Seiteneffekt / Grenze | Persistenz | Support |
| --- | --- | --- | --- | --- | --- |
| 5.1.1 / 27 | 0x30 | int32 Überläufe + uint16 Encoder, 16384/U | lesen | — | deferred |
| 5.1.2 / 28 | 0x31 | int48, 16384/U | logische kumulative Position lesen | — | implemented |
| 5.1.3 / 28 | 0x32 | int16 RPM | lesen | — | unknown |
| 5.1.4 / 29 | 0x33 | uint32 Pulse | lesen | — | unknown |
| 5.1.5 / 29 | 0x35 | int48, 16384/U | rohe kumulative Position lesen | — | unknown |
| 5.1.6 / 30 | 0x39 | int32, 51200/U | Positionsfehler lesen | — | unknown |
| 5.1.7 / 30 | 0x3A | uint8 0/1 | Enable lesen | — | implemented |
| 5.1.8 / 31 | 0x3B | zwei uint8 Zustände | Ursprung-/Koordinaten-Homing lesen | — | unknown |
| 5.1.9 / 32 | 0x01 | Code + uint16 Intervall ms | automatische Telemetrie aktivieren/deaktivieren | unknown | deferred |
| 5.1.10 / 33 | 0x00 | uint8 Parametercode; variable Antwort unter Parametercode | lesen; 0xFFFF heißt nicht lesbar | — | implemented (nur Modus/Antwortstrategie) |
| 5.1.11 / 34 | 0x40 | uint8 Kalibrierung/Modell + 3 Versionsbytes | lesen, reale Antwort fehlt | — | implemented |
| 5.1.12 / 35 | 0x42 | uint32 Benutzerkennung; ohne Nutzdaten lesen | Kennung lesen/schreiben | unknown | unknown |
| 5.2.1 / 36 | 0x80 | keine Nutzdaten, Status uint8 | Encoderkalibrierung; unbelastete Welle, anschließender Neustart | — | unknown |
| 5.2.2 / 36 | 0x82 | uint8 Modus 0..5 | Modus/physisches Enable kann sich ändern; nur prepare_device | unknown | implemented |
| 5.2.3 / 37 | 0x83 | uint16 mA; optional 0x00 | Arbeitsstrom, Modellgrenze | saved/volatile | unknown |
| 5.2.4 / 37 | 0x9B | uint8 0..8 = 10..90 % | Haltestrom, nur OPEN/CLOSE | unknown | unknown |
| 5.2.5 / 38 | 0x84 | uint8 MS, 0 = 256; Zweierpotenzen empfohlen | Lesekodierung 0=256 an einem 42D belegt, Schreiben ungeprüft | unknown | unknown |
| 5.2.6 / 38 | 0x85 | uint8 0/1/2 | En-Pegel low/high/immer aktiv | unknown | unknown |
| 5.2.7 / 39 | 0x86 | uint8 0/1 CW/CCW | positive Pulsrichtung ändern | unknown | unknown |
| 5.2.8 / 39 | 0x87 | uint8 0/1 | automatische Bildschirmabschaltung | unknown | unknown |
| 5.2.9 / 40 | 0x89 | uint8 0/1 | interne 256er Interpolation | unknown | unknown |
| 5.2.10 / 40 | 0x8A | uint8 Baudcode 1..7 | Buskommunikation ändern, Isolation nötig | unknown | unknown |
| 5.2.11 / 41 | 0x8B | uint8 Adresse | Busidentität ändern; 0 Broadcast nicht als Einzelgerät zulässig | unknown | unknown |
| 5.2.12 / 42 | 0x8C | zwei uint8 Antwort/aktive Meldung | nur prepare_device, Antwortstrategie ändern | unknown | implemented |
| 5.2.13 / 43 | 0x8E | uint8 Protokollwahl | Kommunikationsprotokoll wechseln | unknown | deferred |
| 5.2.14 / 43 | 0x8F | uint8 0/1 | Tastensperre | unknown | unknown |
| 5.2.15 / 44 | 0x8D | uint8 Gruppenadresse | mehrere Motoren adressieren | unknown | deferred |
| 5.2.16 / 45 | 0x98 | uint32 ms, 0 aus | Kommunikationsschutz mit Notstoppwirkung | unknown | unknown |
| 5.2.17 / 45 | 0x95 | uint8 Enable + uint16 Rohschwelle | Abschlussmeldung beeinflussen; keine Encoder-Gradumrechnung | unknown | unknown |
| 5.3.1 / 46 | 0x96 | vier uint16 0..1024 Kp/Ki/Kd/Kv | Regleränderung nur vFOC, Schadensrisiko | unknown | unknown |
| 5.3.2 / 46 | 0x97 | vier uint16 0..1024 Kp/Ki/Kd/Kv | Regleränderung nur CLOSE, Schadensrisiko | unknown | unknown |
| 5.4.1 / 47 | 0x88 | uint8 0/1 | Überstrom-/Stallschutz ändern | unknown | unknown |
| 5.4.2 / 48 | 0x9D | uint8 Enable + uint16 Zeit + uint16 Fehler | Positionsabweichungsschutz; Zeit ca. 15 ms/Einheit, Fehler 28000/U | unknown | unknown |
| 5.4.3 / 49 | 0x3E | uint8 0/1 | Stall lesen | — | unknown |
| 5.4.4 / 49 | 0x3D | keine Nutzdaten, uint8 Ergebnis | Stall freigeben, kein garantierter Schutz vor erneutem Stall | — | unknown |
| 5.5.1 / 50 | 0x3F | keine Nutzdaten, uint8 Ergebnis | Werkseinstellungen, Referenz/Kommunikation gefährdet | — | unknown |
| 5.5.2 / 50 | 0x41 | keine Nutzdaten, uint8 Ergebnis | Neustart, Vorbereitung/Referenz ungültig | — | unknown |
| 5.6 / 51–52 | 0x50 | uint8 IAP-Modus 0/1, anschließender Dateiablauf | Firmwareupdate, Neustart/Bootloader | unknown | deferred |
| 5.7.1 / 53–54 | 0x46 | 34 Parameterbytes | Massenschreiben, viele Seiteneffekte | unknown | deferred |
| 5.7.2 / 53–54 | 0x47 | 34 Parameterbytes zurück | Komplettkonfiguration lesen | — | deferred |
| 5.7.3 / 55 | 0x48 | 30 Zustandsbytes zurück | Gesamtzustand lesen | — | deferred |
| 6.1 / 56 | 0x34 | uint8 Bitmaske | I/O-Eingänge lesen, 42D/57D-Portunterschiede | — | unknown |
| 6.2 / 56 | 0x9F | uint8 Portmodus | I/O-Richtung ändern, modellabhängig | unknown | deferred |
| 6.3 / 57 | 0x36 | ein uint8 mit Masken und Ausgangsbits | I/O-Ausgänge schreiben, modellabhängig | unknown | deferred |
| 6.4 / 58 | 0x99 | uint8 Startpegel + uint32 Teiler | Pulsfrequenzausgabe, nur 57D; Tabellenfehler „99F“ vs. 99H | unknown | deferred |
| 7.3.1 / 60 | 0x9E | uint8 0/1 | Limits auf En/Dir umlegen; Verdrahtung beachten | unknown | unknown |
| 7.3.2 / 61; 8.1 / 69 | 0x90 | uint8 Trigger + uint8 Richtung + uint16 RPM + uint8 Limit | Homing/Limitverhalten ändern, 0..3000 RPM, nur Buslimits | unknown | unknown |
| 7.3.3 / 62 | 0x94 | uint32 Offset + uint8 Modus + uint16 mA | Offset 16384/U, Homingmodus 0..2; mechanischer Anschlag belastet Mechanik | unknown | unknown |
| 7.3.4 / 63 | 0x9A | vier uint8 Modus/Nullpunkt/Speed/Dir | automatisches Einschalt-Homing, Nullpunkt setzen/löschen; Speedcode 0..4 | unknown | unknown |
| 7.3.5 / 63 | 0x92 | keine Nutzdaten, uint8 Ergebnis | aktuellen logischen Nullpunkt setzen, keine mechanische Suche | — | implemented |
| 7.3.6 / 64 | 0x91 | uint8 Ursprung/Koordinate; Status 0/1/2 | Homingbewegung, Annahme ist nicht Abschluss | — | unknown |
| 9.2.1 / 74 | 0xF1 | uint8 Zustand | lesen, kein zertifizierter Stillstandsnachweis | — | implemented |
| 9.2.2 / 75 | 0xF3 | uint8 0/1 | Motor freigeben/sperren | — | implemented |
| 9.2.3 / 75 | 0xF7 | keine Nutzdaten | sofortiger Busstopp, kein Hardware-Not-Aus | — | implemented |

## RS: Bewegung und Synchronisation

| Abschnitt / Seite | Opcode | Datenformat / Einheit | Seiteneffekt / Grenze | Persistenz | Support |
| --- | --- | --- | --- | --- | --- |
| 10.1 / 76 | 0xF6 | Richtung/12-Bit RPM, uint8 acc; optional uint32 Laufzeit in 10 ms | kontinuierliche/zeitbegrenzte Drehzahlbewegung | — | deferred |
| 10.2 / 77 | 0xF6 | Geschwindigkeit 0 + uint8 acc | Drehzahlstopp | — | deferred |
| 10.3 / 78 | 0xFF | uint8 Flag 0xC8/0xCA | Drehzahlfahrt automatisch beim Einschalten | unknown | deferred |
| 11.1.1 / 81; 11.1.2 / 82 | 0xFD | Richtung/RPM + uint8 acc + uint32 Pulse; Nullziel für Stopp | relative Pulsfahrt/Stopp | — | deferred |
| 11.2.1 / 84; 11.2.2 / 85 | 0xFE | uint16 RPM + uint8 acc + int32 Pulse; Nullgeschwindigkeit für Stopp | absolute Pulsfahrt/Stopp | — | deferred |
| 11.3.1 / 87; 11.3.2 / 88 | 0xF4 | uint16 RPM + uint8 acc + int32 Koordinate 16384/U | relative Koordinatenfahrt/Stopp | — | implemented |
| 11.4.1 / 90–91; 11.4.2 / 92 | 0xF5 | uint16 RPM + uint8 acc + int32 Koordinate 16384/U | absolute Koordinatenfahrt/Stopp, Referenz nötig | — | implemented |
| 12.1 / 96 | Adresse 0 | Bewegungsrahmen ohne Einzelantwort | Broadcast-Synchronisation | — | deferred |
| 12.2 / 97 | Gruppenadresse | Bewegungsrahmen | Gruppenbewegung; Einstellung 0x8D | — | deferred |
| 12.3 / 97–98 | Header 0xFC | Mehrbefehlsrahmen | mehrere Motorbewegungen | — | deferred |
| 12.4.1 / 99 | 0x4A | uint8 Synchronflag | Bewegung bis Freigabe zurückhalten | unknown | deferred |
| 12.4.2 / 99 | 0x4B | keine Nutzdaten, Broadcast | gespeicherte Bewegungen synchron auslösen | — | deferred |

## MB: alle dokumentierten Befehle (zurückgestellt)

Alle folgenden Einträge haben Support `deferred`, keine Software-/Hardwaretests
und keinen implementierten MB-Transport. Datenformate sind bewusst separat
aufgeführt; RS-Layouts dürfen nicht als MB-Layouts verwendet werden.

| Abschnitt / Seite | Funktion / Register | Datenformat / Einheit | Seiteneffekt / Grenze | Persistenz |
| --- | --- | --- | --- | --- |
| 3.1.1 / 10 | 04 / 0x0030 | 3 Register: int32 + uint16 Encoder | lesen | — |
| 3.1.2 / 11 | 04 / 0x0031 | 3 Register: int48, 16384/U | lesen | — |
| 3.1.3 / 11 | 04 / 0x0032 | int16 RPM | lesen | — |
| 3.1.4 / 12 | 04 / 0x0033 | uint32 Pulse | lesen | — |
| 3.1.5 / 12 | 04 / 0x0039 | int32 Fehler, 51200/U | lesen | — |
| 3.1.6 / 13 | 04 / 0x003A | 00 + uint8 Enable | lesen | — |
| 3.1.7 / 13 | 04 / 0x003B | zwei uint8 Homingzustände | lesen | — |
| 3.1.8 / 14 | 04 / 0x0040 | uint32 Version/Hardware | lesen | — |
| 3.2.1 / 15 | 06 / 0x0080 | uint16 1 | Kalibrierung/Neustart, unbelastete Welle | — |
| 3.2.2 / 15 | 06 / 0x0082 | 00 + uint8 Modus | Betriebsmodus ändern | unknown |
| 3.2.3 / 16 | 06 / 0x0083 | uint16 mA | Arbeitsstrom, Modellgrenzen | unknown |
| 3.2.4 / 16 | 06 / 0x009B | 00 + uint8 0..8 | Haltestromanteil, nicht vFOC | unknown |
| 3.2.5 / 17 | 06 / 0x0084 | 00 + uint8 Mikroschritte | Pulsauflösung | unknown |
| 3.2.6 / 17 | 06 / 0x0085 | 00 + uint8 En-Pegel | Enablewirkung | unknown |
| 3.2.7 / 18 | 06 / 0x0086 | 00 + uint8 Richtung | Pulsrichtung ändern | unknown |
| 3.2.8 / 18 | 06 / 0x0087 | 00 + uint8 Enable | Bildschirmabschaltung | unknown |
| 3.2.9 / 19 | 06 / 0x0089 | 00 + uint8 Enable | Interpolation | unknown |
| 3.2.10 / 19 | 06 / 0x008A | 00 + uint8 Baudcode | Busbaudrate ändern | unknown |
| 3.2.11 / 20 | 06 / 0x008B | 00 + uint8 Adresse | Busidentität ändern | unknown |
| 3.2.12 / 20 | RS 0x8E | RS-Rahmen, kein MB-Schreibregister angegeben | Protokollumschaltung; kein erfundener MB-Codec | unknown |
| 3.2.13 / 21 | 06 / 0x008F | 00 + uint8 Enable | Tastensperre | unknown |
| 3.2.14 / 21 | 10 / 0x0098 | uint32 ms | Heartbeat-Geräteschutz | unknown |
| 3.3.1 / 22 | 10 / 0x0096 | vier uint16 PID 0..1024 | nur vFOC; Regler-/Schadensrisiko | unknown |
| 3.3.2 / 22 | 10 / 0x0097 | vier uint16 PID 0..1024 | nur CLOSE; Regler-/Schadensrisiko | unknown |
| 3.4.1 / 23 | 06 / 0x0088 | 00 + uint8 Enable | Überstrom-/Stallschutz | unknown |
| 3.4.2 / 24 | 10 / 0x009D | 00 + uint8 Enable + uint16 Zeit + uint16 Fehler | Schutzzeit ca. 15 ms/Einheit, Fehler 28000/U | unknown |
| 3.4.3 / 24 | 04 / 0x003E | 00 + uint8 Stall | lesen | — |
| 3.4.4 / 25 | 06 / 0x003D | uint16 1 | Stall freigeben | — |
| 3.5.1 / 25 | 06 / 0x003F | uint16 1 | Werkseinstellungen | — |
| 3.5.2 / 26 | 06 / 0x0041 | uint16 1 | Neustart | — |
| 3.6 / 27–28 | 06 / 0x0050 | 00 + uint8 IAP-Modus, Dateiablauf | Bootloader/Firmwareupdate | unknown |
| 4.1 / 29 | 04 / 0x0034 | 00 + uint8 I/O-Bitmaske | lesen, modellabhängig | — |
| 4.2 / 29 | 10 / 0x0036 | vier uint8 OUT2-Maske/Wert + OUT1-Maske/Wert | I/O-Ausgänge ändern | unknown |
| 4.3 / 30 | 10 / 0x0099 | uint16 Startpegel + uint32 Teiler | Frequenzausgabe, nur 57D | unknown |
| 5.3.1 / 32 | 06 / 0x009E | 00 + uint8 Enable | Limit-Portmapping | unknown |
| 5.3.2 / 33; 6.1 / 41 | 10 / 0x0090 | uint8 Trigger/Richtung + uint16 RPM + uint8 Limit | Homing/Limits; Handbuch nennt 3 Register aber 5 Datenbytes | unknown |
| 5.3.3 / 34 | 10 / 0x0094 | uint32 Offset + uint16 Modus + uint16 mA | Homingkonfiguration; Offset 16384/U | unknown |
| 5.3.4 / 35 | 10 / 0x009A | vier uint8 Modus/Nullpunkt/Speed/Dir | Einschalt-Homing/Referenz | unknown |
| 5.3.5 / 36 | 06 / 0x0092 | uint16 1 | logischen Nullpunkt setzen | — |
| 5.3.6 / 36 | 06 / 0x0091 | uint16 Ursprung/Koordinate | Homingbewegung | — |
| 7.2.1 / 46 | 04 / 0x00F1 | 00 + uint8 Zustand | lesen | — |
| 7.2.2 / 47 | 06 / 0x00F3 | 00 + uint8 Enable | Motor freigeben/sperren | — |
| 7.2.3 / 47 | 06 / 0x00F7 | uint16 1 | sofortiger Busstopp | — |
| 8.1 / 48 | 10 / 0x00F6 | uint8 Richtung/acc + uint16 RPM; optional uint32 Laufzeit 10 ms | Drehzahlbewegung | — |
| 8.2 / 49 | 10 / 0x00F6 | Nullgeschwindigkeit, Beschleunigung | Drehzahlstopp | — |
| 8.3 / 50 | 06 / 0x00FF | 00 + uint8 Flag | automatische Einschaltbewegung | unknown |
| 9.1.1 / 53; 9.1.2 / 54 | 10 / 0x00FD | uint8 Richtung/acc + uint16 RPM + uint32 Pulse | relative Pulsfahrt/Stopp | — |
| 9.2.1 / 56; 9.2.2 / 57 | 10 / 0x00FE | uint16 acc/RPM + int32 Pulse | absolute Pulsfahrt/Stopp | — |
| 9.3.1 / 59; 9.3.2 / 60 | 10 / 0x00F4 | uint16 acc/RPM + int32 Koordinate | relative Koordinatenfahrt/Stopp | — |
| 9.4.1 / 62; 9.4.2 / 63 | 10 / 0x00F5 | uint16 acc/RPM + int32 Koordinate | absolute Koordinatenfahrt/Stopp | — |

## Zurückstellungen und spätere Change-Grenzen

- **Firmware/IAP:** eigener Update-Change mit verifiziertem Bootloader-, Datei-,
  Fehler- und Recoveryverfahren; keine Firmwaredateien oder Flashbefehle hier.
- **Modbus und Protokollwechsel:** eigener Transport-/Protokollchange, einschließlich
  Klärung widersprüchlicher MB-Bytezahlen. RS-Tests belegen keine MB-Funktion.
- **Gruppen/Synchronisation/Broadcast:** eigener Mehrgerätechange mit Kollisions-,
  Antwort- und Teilfehlersemantik; kein Broadcast über reguläre Einzelgerätetools.
- **Drehzahlbetrieb und automatischer Start:** eigener Bewegungschange mit
  Lebenszyklus-/Stoppsemantik, insbesondere Risiko beim Einschalten.
- **Automatische Telemetrie:** eigener Demultiplexing-Change; gleiche Antwortcodes
  sind ohne Transaktions-ID nicht zuverlässig von Abfrageantworten unterscheidbar.
- **I/O-Schreiben, Portmodus und Teiler:** eigener modellabhängiger I/O-Change;
  Diagnoseeingänge sind davon getrennt. Portmapping für Homing bleibt hier enthalten.
- **Massenschreiben/Komplettabfragen:** eigener Snapshot-/Konfigurationschange;
  keine implizite Sicherung, Wiederherstellung oder Massenänderung.
- **Alternative Encoder- und Pulsfahrten:** eigener Koordinaten-/Pulschange;
  vorhandene Koordinatenfahrten nicht mit Pulsfahrten gleichsetzen.

## Abgleich mit den Inhaltsverzeichnissen

Alle befehlsdefinierenden Unterabschnitte sind oben enthalten. Reine Sammelkapitel
5.1–5.5, 5.7, 7.3, 9.2 (RS) bzw. 3.1–3.5, 5.3, 7.2 (MB) werden durch ihre
Unterabschnitte abgedeckt. 8.1 (RS) bzw. 6.1 (MB) sind Querverweise auf 0x9E
und 0x90, keine zusätzlichen Befehle. Stopps sind jeweils zusammen mit dem
zugehörigen Fahrbefehl erfasst, außer Drehzahlstopp mit eigener Zeile.

RS 7.1/7.2 und MB 5.1/5.2 erklären Verfahren; RS 9.1 und MB 7.1 erklären
Geschwindigkeit/Beschleunigung. Die Beispiele RS 7.4–7.7, 8.2–8.4, 10.4–10.5,
11.1.3, 11.2.3, 11.3.3, 11.4.3–11.4.4, 12.4.3 sowie MB 5.4–5.7, 6.2–6.4,
8.4–8.5, 9.1.3, 9.2.3, 9.3.3, 9.4.3–9.4.4 kombinieren bereits erfasste
Befehle. RS 12.1–12.3 sind gesondert erfasste Rahmen-/Adressierungsvarianten.
RS 13.1–13.2 sind Terminalbeispiele für bestehende Encoderabfragen.

RS Kapitel 1–4 und 14–16 bzw. MB Kapitel 1–2 und 10–12 beschreiben Produkt,
Verdrahtung, Bildschirmmenü, Protokollgrundlagen, Hinweise, Schaltplan und Kontakt,
keine zusätzlichen Hostbefehle. Bildschirmmenüs sind kein zusätzlicher MCP-Umfang.
Dieser Abgleich erfolgt gegen RS Inhaltsverzeichnis S. 3–6 und MB S. 2–4;
Standardtests benötigen und verteilen die Hersteller-PDFs nicht.
