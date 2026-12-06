# Evidenz: MCP-Basissteuerung

## Voraussetzungen

`projektfundament` und `serielle-geraetekommunikation` sind archiviert.
Der serielle Vorgänger wurde ausdrücklich mit offener Hardwareaufgabe archiviert:
ein 42D auf COM11/Adresse 1 antwortet auf Position, Enable, Modus und Zustand;
Displayversion laut Nutzer v1.0.9, Versionsabfrage 0x40 ohne Antwort.
Zweiter Motor nicht angeschlossen; Drehrichtung und absolute Genauigkeit ungeprüft.
Archivierung ist kein Nachweis vollständiger Hardwarevalidierung.

## Rot–Grün–Refactor

- Konfiguration Rot: fehlendes `registry.js` bei gezieltem Testlauf.

- Vorbereitung Rot: `device.prepare is not a function`; Grün: Modus/Antwortstrategie
  und Rücklesen, Teilerfolg ohne Enable/Strom/Nullpunkt/Schutzschreiben.
- Enable/Nullpunkt Rot: fehlende Methoden; Grün: explizite Vorbereitung, Enable-
  Rücklesen, bestätigte Nullsetzung und Generation nach Recovery.
- Umrechnung Rot: fehlendes `motion.js`; Grün: 0,1°, negative Halbwerte,
  mehrere Umdrehungen, int32 und ungültige Zahlen/Geschwindigkeit/Beschleunigung.
- Fahrt Rot: fehlende `move`-Methode; Grün: Annahme/Ablehnung/Grenze/unbekannt,
  F4/F5-Rahmen und kein Wiederholen.
- Beobachtung Rot: accepted statt completed; Grün: Stillstand mit Toleranz,
  Deadline, Abbruch, Ablösung und andere Geräteabfragen zwischen Polls.
- Zusätzlicher Deadline-Rottest: verlorene Pollantwort hielt Beobachtung über ihre
  Deadline; Grün: Beobachtung endet fristgerecht, aktiver Busaustausch wird nicht
  unterbrochen und kann später separat timeouten.
- Stopp Rot: fehlende Methode und FIFO statt Priorität; Grün: F4/F7,
  unverändertes Enable und kein Überlagern des offenen Austauschs.
- Nebenläufigkeit Rot: Enable während Vorbereitung scheiterte; Grün: komplette
  Geräteänderungen geordnet, Beobachtung gibt Änderungssperre frei.
- Gemeinsame Portöffnung Rot: zweimal statt einmal geöffnet; Grün: geteiltes
  Öffnungs-Promise für nebenläufigen Gerätezugriff.
- MCP Rot: tools/list nicht vorhanden; Grün: elf Werkzeuge, Schemas,
  unbekannte Geräte und strukturierte Fehler; Busfehler bleiben isoliert.
- Lifecycle Rot: Port blieb nach Client-Disconnect offen; Grün: Portfreigabe,
  ohne Stopp/Disable/Schutzschreiben. Beobachtungsabbruch sendet keinen Stopp.
- Paket-E2E Rot: unbekanntes Gerät nur mit generischem Fehlercode; Grün nach
  spezifischen Fehlercodes. Testseitiger Node-Loader ersetzt serialport vor Import
  der gepackten CLI; kein öffentlich aktivierbarer Simulationsmodus.
- Refactoring: gemeinsame Peer-Fixture aus Testdatei extrahiert, sodass importierte
  Testdateien keine Tests mehrfach registrieren. Eindeutige Testanzahl folgt im Gate.

## Hardwaregrenzen und offene Abnahme

In diesem Change kein realer Portzugriff und keine Bewegung ausgeführt. Vorhandene
Freigabe für lesende COM11-Diagnose ersetzt keine konkrete Freigabe für Busmodus-,
Antwortstrategie-, Nullpunkt-/Enable-Änderungen und einen bestimmten Fahrwinkel
am geeigneten Aufbau. Der zweite Motor bleibt nach Nutzerwunsch offen.
Separates Skript `scripts/hardware-motion.mjs` erstellt; ohne konkrete Freigabe
nicht aufgerufen. Manuelles Verdrehen erfordert sicheren Bedienerschritt.
Aufgabe 6.4 bleibt offen; Softwaretests sind keine Hardware-/Genauigkeitsevidenz.

## Abschließende Gates (2026-12-06)

Lokal Windows/Node 24 erfolgreich: `npm ci` (0 Audit-Funde),
`npm run typecheck`, `npm test` (46 eindeutige Tests in 20 Dateien),
`npm run build`, `npm run test:package` (Produktionsinstallation und gepackte
CLI mit simulierter Geräteantwort), strikte Change-Validierung und
`git diff --check`. Kein Hardwarelauf, keine Veröffentlichung und kein
automatischer Commit/Push. Aufgabe 6.4 bleibt als einzige offen: 28/29 erledigt.

## Erster freigegebener Bewegungs-Akzeptanzversuch (2026-12-06)

Nutzer erteilte Freigabe nach Beschreibung von befestigtem Motor/freier Welle,
sicher abschaltbarer Versorgung, +5 Grad bei 5 RPM, Beschleunigungscode 4,
Busmodus-/Antwortstrategie-/Nullpunkt-/Enable-Änderungen und anschließendem
abbremsenden Stopp/Disable im Erfolgsfall.
Aufruf: `npm run test:hardware:motion -- --port COM11 --address 1 --baud 38400 --degrees 5 --speed-rpm 5 --acceleration 4 --approve-motion-and-configuration`.

Vorher: Position 91 Schritte / 1.99951171875 Grad, Enable 0, Modus 2/CR_vFOC.
Vorbereitung bestätigt: Modus-Schreiben und Antwortstrategie bestätigt; Rücklesen
Modus 5/SR_vFOC und Antwortstrategie [1,0]. Danach bestätigter Nullpunktbefehl,
aber Positionsnachlesen ungleich exakt null: Abbruch mit `Zero readback mismatch`.
Kein expliziter Enable-, Fahr- oder Stoppbefehl im Skript nach diesem Abbruch;
Port im finally-Block geschlossen.

Gesonderte rein lesende Nachprüfung auf COM11/Adresse 1/38400/8N1:
Position -9 Schritte / -0.19775390625 Grad, Enable 1, Modus 5/SR_vFOC,
Empfang 2026-12-06T14:01:03.883Z bis .894Z. Der Enable-Zustand hat sich somit
gegenüber dem Vorherwert geändert, obwohl kein explizites F3-Enable gesendet wurde.
Ursache/zeitlicher Auslöser nicht bewiesen; keine Behauptung, dass Moduswechsel
den physischen Enable-Zustand erhält. Keine Fahrt und keine Genauigkeitsabnahme.
Weitere verändernde Tests pausiert: Annahmen zu Enable beim Moduswechsel und
exaktem Nullpunkt-Nachlesen müssen mit dem Design abgeglichen werden.

## Korrigierter und freigegebener Ein-Motor-Ablauf

Nutzer gab nach konkreter Entscheidungskarte die Designpräzisierung sowie
explizites Disable vor Nullsetzen und Fortsetzung des +5°-/5-RPM-Tests frei.
Rot: Vorbereitungsergebnis ohne Enable-vorher/nachher, gezielter Test fehlgeschlagen.
Grün: beide Werte und Änderung/Warnung ausgegeben, keine F3-Befehle in Vorbereitung.
Design/Delta-Spezifikation präzisiert: keine Enable-Schreibbefehle ist nicht dasselbe
wie garantierter physischer Enable-Erhalt bei Moduswechsel. Keine Nulltoleranz
eingeführt; Fehlermeldung enthält jetzt tatsächlich gelesene Rohposition.

Freigegebener Lauf COM11/Adresse 1/38400/8N1 am 2026-12-06, Empfang ab 14:36:53Z:
- Vorbereitung vollständig bestätigt, Enable vorher/nachher 1/1.
- Explizites Disable bestätigt und mit 0 zurückgelesen.
- Nullsetzen bestätigt, Rohposition exakt 0, gültige Sitzungsreferenz.
- Explizites Enable bestätigt und mit 1 zurückgelesen.
- Fahrt +5°, 5 RPM, Beschleunigungscode 4: Koordinate 228 = 5.009765625°;
  Quantisierung +0.009765625°. Operations-ID 618205ea-8f07-4b52-85f0-d7c240627fde.
- Beobachteter Stillstand innerhalb 0.2°: Position 5.11962890625°, Ergebnis completed.
- Expliziter abbremsender Stopp angenommen, danach Disable bestätigt (0).
- Nach Disable Rohposition 217 = 4.76806640625°; dieser spätere Wert ist kein
  Nachweis derselben Zielhaltung. Kein Versprechen 0.1° absoluter Genauigkeit.
- Port geschlossen. Kein Zugriff COM10, kein zweiter Motor, keine Versionsannahme.

Ein-Motor-Bewegung/Stop/Disable damit real belegt, manuelles Verdrehen und
sichtbare Drehrichtung benötigen noch Nutzerbeobachtung. Aufgabe 6.4 bleibt
teilweise offen, insbesondere Zwei-Geräteprüfung ausdrücklich zurückgestellt.

Nach Hardwarekorrektur erneut grün: Typprüfung, 46 Tests/20 Dateien, Build,
Paket-E2E (1 Test), strikte Change-Validierung und Diff-Prüfung.

## Manuelles Verdrehen bei deaktiviertem Motor

Nutzer meldete „verdreht“. Anschließend ausschließlich lesend auf COM11/Adresse 1,
38400/8N1 Position und Enable abgefragt, Port danach geschlossen.
Empfang 2026-12-06T15:12:26.409Z: Rohposition -5167 = -113.53271484375°;
Enable um .415Z: 0/deaktiviert. Gegenüber dem letzten Nach-Disable-Wert 217
eine Änderung um -5384 Schritte = -118.30078125°. Damit Positionslesen nach
manuellem Verdrehen im deaktivierten Zustand real bestätigt. Richtung des
manuellen Verdrehens sowie Blickrichtung nicht angegeben; weiterhin keine
belegte CW-/CCW-Konvention. Keine Enable-, Nullpunkt- oder Bewegungsbefehle.

## Weiteres manuelles Drehen laut Nutzer im Uhrzeigersinn

Nutzer meldete weiteres Drehen „im Uhrzeigersinn“, Blickrichtung noch nicht genannt.
Rein lesende Nachprüfung COM11/Adresse 1/38400/8N1 am
2026-12-06T15:13:56.562Z: Position -50310 Schritte = -1105.4443359375°,
Enable um .568Z weiterhin 0. Gegenüber -5167 Änderung -45143 Schritte
= -991.91162109375°. Damit sinkt der Rohwert bei dem vom Nutzer als Uhrzeigersinn
bezeichneten Drehen; eine allgemeine CW-Konvention erfordert zusätzlich die
Bestätigung der Blickseite. Mehrfachumdrehungen bleiben ohne Modulo erhalten.
Port geschlossen; keine Schreib-/Bewegungsbefehle.

## Bestätigte Blickrichtung

Nutzer bestätigt den Blick auf das herausstehende Wellenende. Für diesen einen
42D-Aufbau gilt damit als beobachtet: im Uhrzeigersinn, von der Wellenendseite
gesehen, sinkt der kumulative Encoderrohwert (Delta -45143 Schritte beim obigen
manuellen Versuch). Dies ist eine Hardwarebeobachtung dieses Geräts, keine
ungeprüfte Garantie für andere Modelle, Firmware oder Konfigurationen. Der Treiber
behält unveränderte Gerätekoordinaten bei. Ein-Motor-Abnahme einschließlich
manuellem Verdrehen und Drehrichtungsnachweis damit dokumentiert; Zwei-Motor-Test
bleibt nach Nutzerwunsch offen. Kein weiterer Portzugriff zur Bestätigung nötig.

Nutzer bestätigt anschließend ausdrücklich: Test mit dem zweiten Motor wird
verschoben. Der Ein-Motor-Nachweis bleibt gültig; Aufgabe 6.4 ist wegen des
verschobenen Zwei-Motor-Anteils weiterhin nur teilweise abgeschlossen.
