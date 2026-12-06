# Evidenz: serielle Gerätekommunikation

## Voraussetzungen und Quellen

`projektfundament` ist unter `openspec/changes/archive/2026-12-05-projektfundament`
archiviert; dessen Akzeptanzbericht und Konventionen bleiben Grundlage.
Arbeitsbaum zu Beginn sauber. Inventar ausschließlich ungeprüft: zwei 42D,
ZK-U485, separate 12–24-V-Versorgung, Firmware unbekannt; 57D nicht validiert.

Quelle: `doc/MKS SERVO42&57D_RS485 User Manual V1.0.9.pdf`.
Fixtures in `test/fixtures/rs485.ts`: S. 26 FA/FB und additive Prüfsumme,
S. 28 int48-Position, S. 30 Enable, S. 33 Parameterlesen (Antwortcode 82,
Nicht-Unterstützt: FFFF), S. 34 Version (Kalibrierung oberes Nibble,
Hardware unteres Nibble, drei rohe Firmwarebytes), S. 74 Betriebszustand.
S. 36 listet die sechs Modi. S. 87/90 beschreibt aktive F4/F5-Statusmeldungen.
S. 32 zeigt, dass automatisch gesendete Telemetrie dieselben Rahmen wie
angeforderte Antworten verwendet: diese ist ohne Transaktionsnummer nicht
unterscheidbar. Solche Abonnements müssen extern ausgeschaltet sein.

S. 28 widerspricht sich bei CW/CCW zwischen Beschreibung und Beispielen.
Die Software gibt ausschließlich Gerätekoordinaten aus; Drehrichtung ungeprüft.
16384 Schritte/Umdrehung ist Auflösung, kein Nachweis absoluter Genauigkeit.

## TDD und Prüfungen

Die folgenden Ergebnisse werden während der Implementierung ergänzt.
Hardwaretests wurden nicht freigegeben und nicht ausgeführt.

- Transport Rot: fehlendes `memory.js`; Grün: 2 Vertragstests.
- Codec Rot: fehlendes `codec.js`; Grün: 3 Tests inkl. sämtlicher Quellen-Fixtures.
- Parser Rot: fehlendes `parser.js`; Grün: 3 Tests inkl. Fragmentierung und Puffergrenzen.
- Bus Rot: fehlendes `bus.js`; Grün: 3 Tests zu Serialisierung, Konfiguration, Portfehlern.
- Recovery Rot: zwei Tests mit `bus.recover is not a function`; Grün: 6 Bustests,
  darunter Deadline, verspätete Antwort, keine Wiederholung, Ruhephase und
  begrenztes Scheitern bei Dauerrauschen/hängendem Öffnen.
- Position Rot: fehlendes `servo.js`; Grün: negative/mehrfache Umdrehungen,
  int48-Grenzen, JSON, Empfangszeit und ausschließlich 31-Leserahmen.
- Zustände Rot: `device.readEnable is not a function`; Grün: Enable, Zustand,
  Modus einschließlich FFFF und Version mit bekannten/unbekannten Kennungen.
  Nach Vereinheitlichung der Geräteabfragen bleibt die Regression grün.
- Adapterprüfung verwendet ausschließlich einen gemockten `serialport`:
  inerte Konstruktion, 8N1/exklusive Sperre, ein vollständiger Schreibaufruf,
  Empfang/Fehler und Listenerfreigabe. Kein realer Portzugriff.
- Hardware-Skript-Strukturprüfung: ohne Freigabe/Port/Adressen Abbruch vor
  Transportkonstruktion; kein Aufruf durch Standardtests oder CI.
- Paketgrenze explizit um sieben gebaute Treibermodule erweitert; Pakettest
  prüft weiterhin exakte Dateiliste, Produktionsinstallation und stdio-Start.
  Hersteller-PDFs, Quellen, Tests und Hardware-Skript bleiben ausgeschlossen.

`serialport` 13.0.0 benötigt Node >=20 und ist mit dem Projektziel Node >=24
vereinbar. Dokumentierte Baudraten gemäß Handbuch S. 23/40 sind 9600, 19200,
25000, 38400, 57600, 115200 und 256000; OS/Adapter-Unterstützung bleibt ungeprüft.

## Abschließende hardwarefreie Gates

Lokal unter Windows mit Node.js 24.13.0 erfolgreich:
`npm ci` (0 Audit-Funde), `npm run typecheck`, `npm test` (24 Tests in 10 Dateien),
`npm run build`, `npm run test:package` (exakte Paketgrenze/Produktionsinstallation),
`openspec validate serielle-geraetekommunikation --strict`.
Die lokale npm-Konfiguration meldet eine unbekannte Option `allow-scripts`;
alle Gates enden trotzdem mit Exitcode 0. Andere Betriebssysteme wurden hier
nicht ausgeführt. Aufgabe 5.3 bleibt ausdrücklich offen: weder ein noch zwei
42D wurden real gelesen, Firmware und Drehrichtung wurden nicht beobachtet,
57D-Unterstützung ist nicht hardwarevalidiert. Keine Veröffentlichung.

## Erster freigegebener Hardwareversuch (2026-12-06)

Nutzerangabe: ein MKS angeschlossen; COM10 ausdrücklich ausgeschlossen.
Nach Freigabe ausschließlich Portinformationen aufgelistet, ohne Ports zu öffnen.
COM11 meldet sich als USB-SERIAL CH340, Hersteller wch.cn, VID 1A86/PID 7523.
Diese USB-Kennung identifiziert den Adapter, nicht sicher den Motor.

Anschließend ausdrückliche Nutzerfreigabe für COM11, Adresse 1, 38400 Baud/8N1,
einmalig ausschließlich Version, Enable, Betriebszustand, Modus und Position lesen;
kein Scanning, keine Wiederholung, keine Konfigurationsänderung/Bewegung.
Aufruf: `npm run test:hardware:read -- --port COM11 --addresses 1 --baud 38400 --approve-read-only`.
Der Port ließ sich öffnen, aber bereits die erste Versionsabfrage (`0x40`)
endete nach 1000 ms ohne akzeptierte Antwort mit `CommunicationError`, Code
`timeout`. Das Skript brach ab und schloss den Port im finally-Block.
Die folgenden vier Abfragen wurden nicht gesendet, kein Retry/Recovery ausgeführt.
COM10 wurde nicht geöffnet. Kein Firmware-, Positions- oder Drehrichtungsnachweis;
Versorgung, Adresse, Modus, Baudrate und Verdrahtung bleiben ungeprüft.
Aufgabe 5.3 bleibt offen. Der frühere Abschnitt dokumentiert den Stand vor diesem
ersten Hardwareversuch; es liegt weiterhin keine erfolgreiche Hardwarevalidierung vor.

## Zweiter freigegebener Hardwareversuch (2026-12-06)

Nutzer meldete Gerätemenü: CR_vFOC, 38400 Baud, Adresse 01, Mb_RTU enabled.
Der aktivierte Modbus-Modus passt nicht zum implementierten FA/FB-Protokoll.
Nach Bitte, ausschließlich Mb_RTU im Menü zu deaktivieren, bestätigte der Nutzer
mit „ok“; Deaktivierung damit nutzerseitig angenommen, nicht per Gerät verifiziert.
Erneute ausdrückliche Freigabe für genau einen lesenden Lauf auf COM11/Adresse 1,
38400/8N1, ohne Änderung von CR_vFOC und ohne Zugriff auf COM10.
Gleicher Aufruf wie oben: bereits `0x40` erneut Timeout nach 1000 ms ohne akzeptierte
Antwort. Abbruch und Schließen im finally-Block; keine weiteren Abfragen, kein
Retry und keine Motor-/Konfigurationsbefehle. Ursache weiterhin ungeklärt;
der zweite Versuch bestätigt keine erfolgreiche Protokollkommunikation.

## Dritter freigegebener Hardwareversuch (2026-12-06)

Nutzer bestätigt COM11 als korrekten Port, meldet A/B getauscht und fordert
ausdrücklich einen weiteren Versuch an. Identischer einmaliger lesender Aufruf
auf COM11, Adresse 1, 38400/8N1. Wieder Timeout nach 1000 ms bereits bei der
Versionsabfrage `0x40`, keine akzeptierte Antwort. Anschließend Port im
finally-Block geschlossen; folgende Abfragen nicht gesendet, kein Retry,
keine Konfigurations- oder Bewegungsbefehle, COM10 unberührt.
Der A/B-Tausch allein hat keine erfolgreiche Kommunikation hergestellt.

## Einzelne Positionsabfrage mit Rohbyte-Protokoll (2026-12-06)

Nutzer gibt die vorgeschlagene einmalige Positionsabfrage frei und erlaubt weitere
Portzugriffe auf COM11 ohne erneute Einzelfrage. Diese Freigabe wird im Kontext
der lesenden Diagnose verstanden, nicht als Freigabe für Bewegung oder
Gerätekonfigurationsänderungen. COM10 bleibt ausgeschlossen.
Direkter serialport-Aufruf auf COM11/38400/8N1 mit exklusiver Sperre,
einmalig TX `FA 01 31 2C` (Adresse 1, kumulative Position).
Während 1500 ms Empfangsfenster wurde kein einziges RX-Datenereignis gemeldet;
danach Port geschlossen. Somit nicht nur fehlende akzeptierte Versionsantwort,
sondern auch bei dieser Positionsabfrage keine empfangenen Rohbytes.
Keine Wiederholung, keine anderen Befehle und keine Gerätezustandsänderung.

## Erste gültige Positionsantwort (2026-12-06)

Nach Nutzerhinweis, die Kommunikation solle nun funktionieren, im Rahmen der
bestehenden Lesefreigabe COM11/Adresse 1/38400/8N1 erneut geprüft.
Das unveränderte Hardware-Skript scheiterte weiterhin an seiner ersten
Versionsabfrage (`0x40`, 1000-ms-Timeout) und schloss den Port.
Danach separate einmalige Positionsabfrage mit Rohbyte-Protokollierung:
TX `FA 01 31 2C`, RX `FB 01 31 FF FF FF FF FE 69 90` (10 Bytes).
Additive Prüfsumme geprüft und gültig. int48-Rohwert `-407`, entsprechend
`-8.94287109375` Grad im Gerätekoordinatensystem, ohne Modulo-Normalisierung.
Port nach 1500-ms-Empfangsfenster geschlossen. Keine Schreib-/Bewegungsbefehle.
Damit erste reale Evidenz für funktionierende FA/FB-Positionskommunikation mit
einem Gerät; Firmware/Version, weitere Abfragen, Drehrichtung und Zwei-Gerätebetrieb
bleiben ungeprüft. Insbesondere beweist die ausbleibende Versionsantwort nicht
eine bestimmte Firmware oder fehlende Unterstützung. Aufgabe 5.3 weiterhin offen.

## Weitere lesende Einzelabfragen (2026-12-06)

Nutzer bot zusätzlich Bewegungserlaubnis an, wählte bei der anschließenden
Umfangsklärung jedoch ausdrücklich „Aktuellen Change lesend weiterprüfen“.
Daher keine Bewegung, kein Enable-Schreiben und kein Moduswechsel.
COM11/Adresse 1/38400/8N1 jeweils explizit geöffnet, genau eine Anfrage geschrieben,
Antwort mit dem implementierten FrameParser geprüft und Port geschlossen.
Keine automatische Wiederholung; getrennte Verbindungen isolieren frühere Fehler.

| Abfrage | TX | RX | Interpretation |
| --- | --- | --- | --- |
| Enable | `FA 01 3A 35` | `FB 01 3A 00 36` | Rohwert 0: deaktiviert |
| Modus | `FA 01 00 82 7D` | `FB 01 82 02 80` | Rohwert 2: CR_vFOC |
| Betriebszustand | `FA 01 F1 EC` | `FB 01 F1 01 EE` | Rohwert 1: stopped; in CR_vFOC nur eingeschränkt aussagekräftig |

Alle drei Antworten mit gültiger additiver Prüfsumme, Adresse 1 und passendem
Antwortcode. Lokale Empfangszeitpunkte laut Lauf: 2026-12-06T13:02:58.427Z,
13:02:58.460Z und 13:02:58.492Z. Diese Hardwareantworten bestätigen die
entsprechenden dokumentierten Formate, nicht Firmwareversion, absolute Genauigkeit
oder Drehrichtung. Zwei-Geräteprüfung mangels zweitem angeschlossenen Gerät offen.

## Firmwareangabe vom Display (Nutzerbeobachtung, 2026-12-06)

Nutzer liest am Display `v1.0.9` ab. Damit liegt eine nutzerseitig beobachtete
Versionsangabe vor, die zur Versionsnummer des verwendeten Handbuchs passt.
Die Software hat diese Angabe nicht über RS485 verifiziert: `0x40` blieb in den
bisherigen Versuchen ohne akzeptierte Antwort, Firmware-Rohbytes liegen nicht vor.
Aus der Displayangabe wird keine erfolgreiche Versionsabfrage und keine Erklärung
für deren Timeout abgeleitet. Die Hardwarekennung bleibt ebenfalls unbekannt.

## Fehlertolerante Diagnose und erneuter Hardwarelauf (2026-12-06)

Nutzerauftrag: Probleme beheben, restliche Software implementieren, zweiten Motor
offen lassen. Rot: neuer Diagnosetest scheitert an fehlendem `diagnostics.js`.
Grün: zwei hardwarefreie Tests belegen Erhalt von Teilergebnissen, explizite Recovery
vor einer anderen Abfrage nach Timeout, keine Wiederholung und Sperre nach
Recoveryfehler. Gerätebibliothek behält ihren strikten Timeout-Vertrag bei.
Das separate Hardware-Skript liest Position zuerst und Version zuletzt, protokolliert
jedes Ergebnis strukturiert, schließt den Port und meldet Teilfehler mit Exitcode 1.

Realer Lauf COM11/Adresse 1/38400/8N1 nach Build:
- Position: Rohwert `-406`, Grad `-8.9208984375`, Empfang 2026-12-06T13:09:04.391Z.
- Enable: 0/deaktiviert; Modus: 2/CR_vFOC; Zustand: 1/stopped (eingeschränkte Aussage).
- Version: Timeout nach 1000 ms, keine Versionsdaten erfunden.
- Kein Bewegungskommando, keine Konfigurationsänderung, COM10 unberührt.

Die dokumentierte Versionsanfrage ist `FA 01 40 3B`, Antwort laut Handbuch S. 34
acht Bytes mit Code 40. Kein belegter abweichender Befehl wird versuchsweise
gesendet. Die Ursache des ausbleibenden Versionsrahmens bleibt offen; ohne
neue Geräteevidenz wäre eine alternative Dekodierung oder Firmwarebehauptung
unbegründet. Zweiter Motor nach Nutzerauftrag explizit zurückgestellt;
Drehrichtungsnachweis bleibt ebenfalls offen, statt Bewegung aus Folgechanges
vorwegzunehmen. Aufgabe 5.3 wird nicht pauschal abgehakt.

Nach der Nachbesserung erneut erfolgreich: `npm ci` (0 Audit-Funde),
`npm run typecheck`, `npm test` (26 Tests/11 Dateien), `npm run build`,
`npm run test:package` (1 Pakettest, nun zusätzlich `dist/device/diagnostics.js`),
strikte OpenSpec-Validierung und `git diff --check`. Lokale Windows-Evidenz,
keine behaupteten Läufe auf anderen Betriebssystemen.

Nach Timeout ist der Bus gesperrt. Recovery schließt und öffnet ausdrücklich neu,
verwirft Daten während einer begrenzten Ruhephase und setzt den Parser zurück.
Extrem verspätete identische Antworten nach Recovery sind mangels Transaktions-ID
nicht zweifelsfrei zuordenbar. Auch aktive Telemetrie mit identischem Antwortcode
ist nicht unterscheidbar; diese darf für verlässliche Abfragen nicht aktiviert sein.
