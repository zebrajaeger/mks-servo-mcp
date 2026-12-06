# Akzeptanz: erweiterte Gerätekontrolle

## Abschluss der ausgewählten Hardwareabnahme

Nach den unten protokollierten Diagnose-, Parameter- und Heartbeatprüfungen
wurde der konkrete Wartungsablauf Adresse **1→2→1** gesondert freigegeben.
Genau ein angeschlossener 42D, COM11/38400/8N1; keine weiteren Busgeräte,
keine Änderung von Baudrate, Enable oder Nullpunkt und keine Fahrt angefordert.

22:21:20.738Z vorher: Adresse 1, Enable 1, logische Position 0.

| Aktion | TX | RX / Verifikation |
| --- | --- | --- |
| Adresse 1→2 | FA 01 8B 02 88 | FB 01 8B 01 88 (bestätigt) |
| neue Adresse 2 lesen | FA 02 3A 36 | FB 02 3A 01 38 |
| Adresse 2→1 zurückstellen | FA 02 8B 01 88 | FB 02 8B 01 89 (bestätigt) |
| ursprüngliche Adresse 1 lesen | FA 01 3A 35 | FB 01 3A 01 37 |
| Position danach | FA 01 31 2C | FB 01 31 00 00 00 00 00 00 2D |

Beide Änderungen melden `state: applied`, `acknowledged: true`; Laufzeitadresse
1→2→1, Alias `m` unverändert, ursprüngliches Konfigurationsobjekt durchgehend
Adresse 1. Keine Konfigurationsdatei geschrieben. `oldResponds: false` im
Treiberergebnis bedeutet bei vorhandener Bestätigung **keine alte Adresse geprüft**,
nicht einen gesonderten negativen Hardwarebeleg. Kein Retry/Recovery erforderlich.
22:21:20.781Z nachher: Adresse 1, Enable weiterhin 1, logische Position 0.
Port anschließend im finally-Block geschlossen.

Damit Aufgabe 8.3 im ausdrücklich ausgewählten Umfang erfüllt: Diagnose,
screen_off-Schreib-/Rücklesezyklus, Heartbeatkonfiguration und Hostperiodik
ohne Bewegung sowie reversible Adresswartung am vorhandenen 42D.
**36/36 Aufgaben erledigt**, nicht gleichbedeutend mit vollständiger
Hardwarevalidierung aller Werkzeuge. Ungeprüft bleiben Schutzstopp unter
Bewegung, Baudwechsel, Kalibrierung, Homing, Stallfreigabe, Neustart/Werksreset,
andere Parameterfamilien, zweiter Motor und 57D. Firmware weiter Displayangabe
v1.0.9, keine erfolgreich gelesenen Versionsbytes. Frühere Abschnitte mit
„8.3 offen“ sind historische Zwischenstände, durch diesen Abschluss ersetzt.

## Freigegebene Parameter-/Heartbeatprüfung am 42D (2026-12-06)

Nutzer erteilt Lese-/Schreibfreigabe und bestätigt: genau ein 42D auf
COM11/Adresse 1/38400 Baud/8N1, Motor befestigt, Welle frei und unbelastet,
Versorgung sicher abschaltbar, **keine Endschalter**. COM10 ausgeschlossen.
Der konkret angekündigte Lauf umfasst Diagnose, reversible Bildschirmabschaltung
und Heartbeat ohne Bewegung. Keine Kalibrierung, Anschlagfahrt oder Werksreset.
Firmware weiterhin nur Displayangabe v1.0.9; keine neuen Versionsbytes.

### Ausgangszustand und lesende Diagnose

22:19:05Z: Enable 1/aktiv, Modus 5/SR_vFOC, logische Position 0.
Alle Prüfsummen vom Treiber akzeptiert; Rohantworten:

| Abfrage | TX | RX | Ergebnis |
| --- | --- | --- | --- |
| Enable | FA 01 3A 35 | FB 01 3A 01 37 | aktiviert |
| Modus | FA 01 00 82 7D | FB 01 82 05 83 | SR_vFOC |
| Position | FA 01 31 2C | FB 01 31 00 00 00 00 00 00 2D | logisch 0 |
| Geschwindigkeit | FA 01 32 2D | FB 01 32 00 00 2E | 0 RPM |
| Pulse | FA 01 33 2E | FB 01 33 00 00 00 00 2F | 0 |
| rohe Position | FA 01 35 30 | FB 01 35 00 00 00 00 34 D2 37 | 13522, getrennt von logischer Null |
| Positionsfehler | FA 01 39 34 | FB 01 39 00 00 00 00 35 | 0 |
| Homing | FA 01 3B 36 | FB 01 3B 02 02 3B | beide Status 2, kein erfolgreicher Homingnachweis |
| Stall | FA 01 3E 39 | FB 01 3E 00 3A | kein Stall |
| Eingänge | FA 01 34 2F | FB 01 34 01 31 | Bit0=1, Bit1=0; keine Endschalter angeschlossen |
| Bildschirm | FA 01 00 87 82 | FB 01 87 00 83 | false |
| Mikroschritte | FA 01 00 84 7F | FB 01 84 00 80 | 256, erneut nur lesend bestätigt |
| Benutzerkennung | FA 01 42 3D | FB 01 42 FF FF FF FF 3A | uint32 4294967295, kein Nichtlesbar-Sentinel |

### Reversibler Parameter

22:19:20.917Z Ausgangswert screen_off=false gelesen. Dann TX
`FA 01 87 01 83`, Bestätigung `FB 01 87 01 84`, Rücklesen über 0x00
ebenfalls `FB 01 87 01 84`: acknowledged=true, verified=true, Wert true.
Explizite Wiederherstellung TX `FA 01 87 00 82`, Bestätigung
`FB 01 87 01 84`, Rücklesen `FB 01 87 00 83` um 22:19:20.959Z:
acknowledged=true, verified=true, ursprüngliches false wiederhergestellt.
Keine Persistenz über Stromausfall oder tatsächliche OLED-Abschaltzeit geprüft.

### Heartbeat ohne Bewegung

Vorwert 22:19:31Z: TX `FA 01 00 98 93`, RX
`FB 01 98 00 00 00 00 94`: Gerätezeit 0/deaktiviert.

22:19:52.188Z managed 2000 ms / Intervall 200 ms, Busdeadline 800 ms,
rechnerische Reserve 1000 ms: TX `FA 01 98 00 00 07 D0 6A`,
Bestätigung `FB 01 98 01 95`. Fünf geplante reine Enableabfragen
`FA 01 3A 35` jeweils mit `FB 01 3A 01 37` beantwortet (22:19:52.404Z,
.621Z, .838Z, 22:19:53.056Z, .273Z); Hoststatus active.
Explizit deaktiviert, danach device_only 2000 ms konfiguriert und als
`FB 01 98 00 00 07 D0 6B` rückgelesen.

Nach letzter Antwort um 22:19:53.334Z bis 22:19:55.742Z keine Anfrage
(ca. 2408 ms). Danach Enable weiterhin 1, Zustand stopped, logische Position 0.
Der Motor stand bereits vorher: **kein Nachweis eines Schutzstopps unter Bewegung**
und keine Aussage zur Sicherheitswirkung. Kein Fahrt-/Enable-/Nullpunktbefehl.

Explizite Wiederherstellung der ursprünglichen Gerätezeit 0 mit
`FA 01 98 00 00 00 00 93`, Bestätigung `FB 01 98 01 95`, Rücklesen
`FB 01 98 00 00 00 00 94` um 22:19:55.775Z. Hosttimer beendet,
Port im finally-Block geschlossen; keine automatische Recovery oder Wiederholung.

Teilabnahme erfolgreich: Diagnose, screen_off-Schreib-/Rücklesezyklus und
Heartbeatkonfiguration/Hostperiodik am vorhandenen 42D. Aufgabe 8.3 bleibt
bis zu einer konkret gewählten Wartungsprüfung offen; Busidentitätswechsel,
resetartige Aktionen, Bewegungsschutz, zweiter Motor und 57D nicht geprüft.

## Abschließende hardwarefreie Gates

Nach Umsetzung aller Softwareaufgaben erfolgreich unter Windows:
`npm ci` (0 Schwachstellen), `npm run typecheck`, `npm test` (90 Tests in
33 Dateien), Build und `npm run test:package` (1 Paket-/Produktionsinstallations-
MCP-Test mit 24 Werkzeugen), strikte OpenSpec-Validierung und `git diff --check`.
Die Paketgrenze enthält weiterhin keine Hersteller-PDFs, Quellen, Tests oder
Agentenkonfiguration. Kein Publish, Commit oder Push. 35/36 Aufgaben erledigt;
allein Hardwareaufgabe 8.3 bleibt offen. Frühere Gateabschnitte dokumentieren
Zwischenstände, nicht den abschließenden Umfang.

## Buswartung, Heartbeat und Aktionen

- 5.1 Rot: vier Tests wegen fehlender Adresswartung/Buslease fehlgeschlagen.
  Grün: Konflikt/Bestätigung vor Ports, ein Schreibversuch, alte/neue Adresse
  nur lesend klären, stabile Aliase und unveränderte Konfiguration. Zusatz Rot:
  Recovery umging Wartungslease; Grün: Recovery benötigt dieselbe Lease.
  Zusatz Rot: unbekannte Identität erlaubte Folgezugriff; Grün: Bus sperren und
  schließen, neue unabhängig geprüfte Konfiguration nötig.
- 5.3 Rot: zwei Tests wegen fehlendem changeBaudRate. Grün: Einzelgerätebus,
  bestätigte Isolation, genau ein Baudschreiben, Hosttransport ersetzen und
  begrenzt nur neue/alte Rate prüfen. Keine Dateien ändern oder Schreibwiederholung.
- 6.1/6.3 Rot: drei Tests wegen fehlender Heartbeatverwaltung. Grün: device_only,
  managed/disabled mit uint32-ms-Payload, simulierte Zeit, zwei Geräte, Budget,
  Timerfreigabe und Fehler ohne Reconnect/Bewegungswiederaufnahme. Gerätezeit
  beim Schließen unverändert. Kein Echtzeit-/Sicherheitszertifikat.
- 7.1/7.3/7.5 Rot: fünf Tests wegen fehlender Serviceaktionen. Grün: unbelastete
  Kalibrierung, Stallfreigabe, bestätigte Resets und bewusste Homingparameter.
  Vorbereitungs-/Referenzentwertung auch bei unklarem Reset; keine Fahrtwiederholung.
  Annahme/Abschluss und Beobachtungsdeadline getrennt, kein impliziter Stopp.
  Testfixture korrigiert: zweiter Spy darf nicht rekursiv seinen eigenen Mock
  aufrufen. Handbuch S.31: Homingbytes sind Einzelrunden-/Nicht-Einzelrundenstatus.
- Zusatz Rot: unbekannte boolesche Antwortbytes wurden zu true konvertiert.
  Grün: nur 0/1 akzeptieren, andere Werte ablehnen.
- 8.1/8.2: ausführliche Parameterreferenz und vier getrennte manuelle
  Hardwareprofile ergänzt; Strukturtest prüft alle Parameternamen, Tools,
  Profilgrenzen und Links beider READMEs. Keine neuen Hardwarezugriffe.

Aufgabe 8.3 bleibt ausdrücklich offen: lesende COM11-Freigabe ersetzt keine
Freigabe für konkrete Parameter-, Heartbeat-, Buswartungs- oder Bewegungsversuche.

## Sichere Ablehnung mehrdeutiger Antworten

Nutzerentscheidung: mehrdeutige Antworten sicher ablehnen und danach nur
ausdrückliche Recovery erlauben. Rot: zwei Parserprüfungen und ein Bustest
fehlgeschlagen, weil ein gültiges Sentinelpräfix als Erfolg angenommen wurde.
Grün: `AmbiguousFrameError` wird vom Bus als `CommunicationError` mit Code
`ambiguous` behandelt. Verbindungsgeneration wird entwertet, wartende Anfragen
werden ohne Senden abgewiesen. Keine automatische Recovery/Wiederholung.
Fragmentierung wird an jeder Byteposition geprüft, ebenso bestätigtes Schreiben
mit unverifiziertem Rücklesen. Keine realen Ports für diese Tests geöffnet.

## Abhängigkeiten und reale Evidenz (2026-12-06)

Alle drei Vorgänger sind archiviert. Projektfundament ist vollständig erledigt;
serieller Vorgänger 25/26 und Basissteuerung 28/29, jeweils mit bewusst offenen
Zwei-Motor-Hardwareabnahmen. Nutzerentscheidung in dieser Sitzung: hardwarefreie
Umsetzung fortsetzen, offene Hardwareanteile nicht als erledigt behandeln.

Ein 42D auf COM11/Adresse 1 ist lesend und für die dokumentierte Basisbewegung
geprüft, einschließlich manuellem Verdrehen und Drehrichtung von der Motorwelle
gesehen. Versionsabfrage 0x40 hat keine akzeptierte Antwort geliefert;
Displayversion v1.0.9 ist Nutzerbeobachtung. Zweiter Motor, 57D und alle neuen
Parameter-/Wartungsfunktionen sind nicht hardwarevalidiert. Frühere Freigaben
sind keine neue Freigabe für diese Operationen. Bis zum folgenden gesondert
freigegebenen Mikroschritt-Leseversuch wurden keine realen Ports geöffnet.

## Strukturprüfungen und Rot–Grün–Refactor

- 1.2/1.3: beide PDFs lokal mit pypdf ausgewertet, Inhaltsverzeichnisse und
  befehlsdefinierende Tabellen abgeglichen. `doc/befehlsabdeckung.md` enthält
  Quellen, Formate, Persistenzunsicherheit, Risiken und separate Test-/Supportstände.
  Drei hardwarefreie Strukturtests in `test/coverage-catalog.test.ts` grün.
- 1.4 Rot: `test/parameter-catalog.test.ts` vor Implementierung ausgeführt:
  Suite konnte das fehlende Modul `src/device/parameters.js` nicht importieren,
  eine fehlgeschlagene Testdatei, keine ausgeführten Tests.
  Grün: minimale, seiteneffektfreie Katalogstruktur mit Bildschirmparameter;
  drei Katalogtests und drei Abdeckungstests erfolgreich. Unbekannte Namen und
  Wartungsnamen sind nicht ausführbar. Noch keine MCP-Registrierung/Portzugriffe.

## Mikroschritt-Leseversuch (2026-12-06)

Handbuch 3.5/S. 22 nennt 1–256 Mikroschritte, 5.2.5/S. 38 ein Byte MS ohne
explizite Kodierung für 256. Nutzer hat am Gerät 256 eingestellt und fordert
Auslesen. Konkrete Freigabe für COM11/Adresse 1/38400 Baud/8N1 erteilt;
zusätzlich weitere gezielte rein lesende Diagnose auf diesem Port ohne erneute
Einzelfrage gestattet. Das erlaubt keine Schreibbefehle, Konfigurationsänderung
oder Bewegung. COM10 bleibt ausgeschlossen.

Einmalige Anfrage TX `FA 01 00 84 7F` um 2026-12-06T21:38:14.533Z.
RX `FB 01 84 00 80`, nach 1500 ms ausgewertet um 21:38:16.039Z;
Header/Adresse/Opcode und additive Prüfsumme gültig. Nutzdaten genau ein Byte
`00`. Port anschließend geschlossen, kein Retry, kein Schreib-/Bewegungsbefehl.
Damit ist am vorhandenen 42D bei nutzerseitig eingestellten 256 Mikroschritten
die **Lesekodierung 0 = 256** beobachtet. Schreibkodierung ist weiterhin nicht
hardwaregeprüft, Firmware nur Displayangabe v1.0.9, kein 57D-Nachweis.

Zusätzlich hardwarefrei grün: `npm run typecheck`, sechs gezielte Tests,
`openspec validate erweiterte-geraetekontrolle --strict`, `git diff --check`.
Die Gesamtsuite und Paketgates sind für diesen Change noch nicht ausgeführt.

## Parameter- und Diagnosestufe (2026-12-06)

- 2.1 Rot: vier Motorcodec-/Grenzwerttests fehlgeschlagen (encodeParameter fehlt),
  zusätzlich drei Telegramm-/Zugriffstests wegen fehlendem writeParameter rot.
  Grün: Modellgrenzen 42D/57D, unbekanntes Modell ablehnen, Haltestrom nur
  OPEN/CLOSE, Strom saved/volatile, Mikroschritte einschließlich 256 und strikte
  En-/Richtungs-/Interpolationswerte. Keine realen Schreibzugriffe.
- 2.3 Rot: zusätzlicher Bedienungs-/Kennungstest wegen fehlendem key_lock rot.
  Grün: Bildschirm, Tastensperre, uint32 Benutzerkennung mit eigenem 0x42-Lesen;
  Schreibbestätigung getrennt von Rücklesen. Refactoring: explizite Codecbreite
  statt Ableitung durch künstliche Beispielwerte.
- 3.1/3.3 Rot: beide PID-/Schutztests wegen fehlender Familien fehlgeschlagen.
  Grün: vier uint16-Gains, passende Modi, Schutzbestätigung und getrennte rohe
  Zielschwelle/Positionsschutzskalierung. Objektvergleich über Codecbytes.
- 3.5 Rot: drei Referenzparametertests wegen fehlender Familien fehlgeschlagen.
  Grün: Portmapping, Trigger/Richtung/RPM/Limits, Offset/Modus/Strom und
  Einzelrunden-Einschaltverhalten mit expliziter Bestätigung und Metadaten.
- 4.1 Rot: fehlendes getDiagnostics. Grün: sieben rein lesende Diagnosefamilien,
  signierte Werte und Teilfehler erhalten; keine automatische Recovery.
- 4.3 Rot: zwei MCP-Vertragstests wegen fehlender Werkzeuge fehlgeschlagen.
  Grün: fünf neue Werkzeuge, unbekannte/ungültige Parameter, Persistenzfehler
  und unbestätigte Schutz-/Wartungsnamen ohne Portöffnung ablehnen.
- Parserkorrektur Rot: FF-FF-Präfix längerer Parameterantwort wurde verkürzt.
  Grün: kurze Nichtlesbarantwort nur bei passender Prüfsumme erkennen.
  Verbleibende Mehrdeutigkeit eines längeren, fragmentierten Werts mit einem
  ebenfalls gültigen kurzen Sentinelpräfix benötigt eine ausdrückliche
  Protokoll-/Unterstützungsentscheidung; kein Transaktionsmerkmal vorhanden.

Letzter Prüfstand: `npm ci` (0 Schwachstellen), `npm run typecheck`,
`npm test` (68 Tests in 28 Dateien), Build und `npm run test:package`
(1 Test), strikte OpenSpec-Validierung und `git diff --check` erfolgreich.
Paketgrenze um genau `dist/device/parameters.js` ergänzt. Beide READMEs führen
die teilweise implementierte Erweiterung und noch fehlende Wartung getrennt.
Aufgabe 8.4 ist damit nicht erledigt: der übrige Change fehlt weiterhin.
