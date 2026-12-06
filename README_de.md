# MKS Servo MCP

## Direkte CLI und lokale Abläufe

`mks-servo-mcp [--config devices.json]` bleibt der stdio-MCP-Server. Zusätzlich
führt `mks-servo` dieselben 24 Operationen direkt aus: ein JSON-Ergebnis auf stdout,
Diagnose auf stderr. Kein Netzwerkdienst und keine interaktiven Rückfragen.

```sh
mks-servo operations
mks-servo --config devices.json call get_position --args '{"device":"axis"}'
mks-servo --config devices.json validate examples/read-sequence.json
mks-servo --config devices.json run examples/read-sequence.json
```

Im Checkout zuerst bauen und stattdessen `node dist/direct-cli.js` verwenden.
JSON-Quoting hängt von der Shell ab. Konfigurationsformat unverändert. operations
listet Eingabeschemas ohne Hardware; validate prüft den gesamten Plan vor Ports,
aber keine Gerätevorbedingungen. Beispiele und [CLI-Referenz](doc/cli-und-ablaeufe.md)
sind Checkout-Dokumentation und nicht im Tarball enthalten.

Einzelne call-Prozesse teilen keine Vorbereitung/Referenz. Explizite Folgen aus
Vorbereitung/Enable/Nullpunkt/Fahrt deshalb in einem run ausführen. managed-
Heartbeat wird als Einzelaufruf abgelehnt und lebt im Plan nur während dieses
Prozesses. MCP und CLI nicht gleichzeitig am selben exklusiv besessenen Port
betreiben. Keine implizite Vorbereitung oder Recovery.

Planversion 1: schemaVersion:1, verpflichtende positive ganzzahlige timeoutMs bis
86400000, maximal 1000 eindeutig benannte Schritte, Datei höchstens 1 MiB. Schritt
entweder operation/args oder delayMs, optional nicht fallende atMs als frühester
monotoner Offset und maxLatenessMs. Überschrittenes Startbudget bricht ohne Senden
ab. Endjournal enthält tatsächliche Zeiten, Originalergebnisse und skipped-Schritte.
Weniger Agenten-Roundtrips, aber **keine harte Echtzeitgarantie**.

Exitcodes: 0 Erfolg, 2 Eingabe-/statische Vorbedingung, 3 Laufzeitablehnung,
Teil-/unverifiziertes Ergebnis oder Zeitfehler, 4 Kommunikation/Lifecycle,
130 SIGINT, 143 SIGTERM. Angenommen ist nicht abgeschlossen. Erster Fehler beendet
Folgeschritte. **Kein automatischer Stopp, Disable, Restore, Rollback oder Resume**;
ein expliziter Stoppschritt am Ende läuft nach früherem Fehler nicht. Abbruch stoppt
keine Mechanik. Serverende entfernt Hosttimer, deaktiviert keinen Geräteschutz.

`examples/motion-sequence.json` ist **BEWEGEND UND KONFIGURIEREND**, verlangt
konkrete separate Hardwarefreigabe. Beispiele werden im Standardtest validiert,
nicht real ausgeführt. Dieser CLI-Change ergänzt keine Hardwareevidenz.

## Erweiterte Kontrolle

Die OpenSpec-Implementierung ist abgeschlossen. Ausgewählte Hardwareabnahme an
einem 42D: lesende Diagnose, reversibler Bildschirmparameter, managed/device_only-
Heartbeatkonfiguration ohne Bewegung und Adresswartung 1→2→1. Alle Änderungen
wurden zurückgestellt, COM11 geschlossen. Das validiert weder Schutzstopp unter
Bewegung noch sämtliche Wartungswerkzeuge oder 57D. Die genauen Grenzen im
Akzeptanzbericht gehen früheren Zwischenstandsaussagen unten vor. Firmware
weiterhin nur Displayangabe v1.0.9.

Fünf zusätzliche MCP-Werkzeuge stehen bereit: `list_capabilities`,
`list_parameters`, `read_parameter`, `write_parameter` und `get_diagnostics`.
Der Parameterkatalog umfasst Arbeits-/Haltestrom, Mikroschritte, En-Pegel,
Pulsrichtung, Interpolation, Anzeige/Tastensperre, Benutzerkennung, PID, Schutz
und Homingkonfiguration. Eigene Adress-/Baudwartung, verwalteter Heartbeat und
Homing-/Resetaktionen sind softwareseitig implementiert; Hardwareevidenz besteht
nur für die oben genannten ausgewählten Operationen. Auflisten öffnet keine Ports.

Schreibbestätigung und Rückleseverifikation werden getrennt ausgegeben. Schutz-
und Referenzkonfiguration verlangen ausdrücklich `confirm: true`. Modellabhängige
Stromgrenzen verlangen konfiguriertes `expectedModel: "42D"` oder `"57D"`;
das ist eine Betreiberannahme, keine automatische Hardwareidentifikation.
Arbeitsstrom unterstützt `saved`/`volatile`; andere Persistenz ist unbekannt,
explizite Speicheranforderungen werden dort abgewiesen. Hardwareevidenz bleibt
getrennt: eine rein lesende Beobachtung belegt Byte 0 für 256 Mikroschritte an
einem 42D, nicht Schreibverhalten oder 57D-Unterstützung. Siehe
[Abdeckungskatalog](doc/befehlsabdeckung.md) und
[Akzeptanznachweise](doc/akzeptanz-erweiterte-geraetekontrolle.md).

Mehrdeutige Mehrbyte-Parameterantworten führen zum Kommunikationsfehler
`ambiguous` und verlangen ausdrückliche Bus-Recovery. Ein prüfsummengültiges
kurzes `FFFF`-Telegramm kann zugleich Präfix eines längeren Werts sein und wird
dann nicht als verifiziertes Rücklesen akzeptiert. Ein bereits bestätigter
Schreibvorgang bleibt bestätigt, aber unverifiziert. Keine Wiederholung,
automatische Recovery oder Rücknahme.

Wartungswerkzeuge: `change_address`, `change_baud_rate`, `configure_heartbeat`,
`calibrate_encoder`, `clear_stall`, `home`, `restart_device`, `factory_reset`.
Alle verlangen `confirm: true`, Kalibrierung zusätzlich `unloaded: true`.
Baudänderungen verlangen genau ein konfiguriertes Gerät und `isolated: true`
als Bestätigung physischer Isolation. Laufzeitänderungen von Adresse/Baudrate
ändern keine Konfigurationsdateien. Bei ungeklärter Identität ist ein Neustart
mit unabhängig geprüfter Konfiguration erforderlich.

Heartbeat-Modi: `device_only`, `managed`, `disabled`; `timeoutMs` ist eine rohe
uint32-Schutzzeit in Millisekunden. Bei `managed` müssen `intervalMs` und das
konfigurierte Bus-Deadlinebudget zusammen kleiner als die Gerätezeit sein.
Heartbeats verwenden normale eingereihte Leseabfragen; Fehler beenden die
Hostplanung ohne Wiederverbinden oder Bewegungswiederaufnahme. Beim Serverende
stoppen Timer, nicht die Geräteprotektion. Keine harte Echtzeit und kein
zertifizierter Not-Aus.

Vor `home` ausdrücklich vorbereiten/freigeben und alle vier Referenzparametergruppen
bewusst lesen. `origin` oder `coordinate` und endliche `timeoutMs` wählen;
Koordinaten-Homing verlangt zusätzlich gültige Referenz. Timeout/Abbruch stoppt
keine mechanische Bewegung. Resetartige Aktionen entwerten Vorbereitung/Referenz
und aktivieren oder wiederholen keine Fahrt automatisch. Siehe
[Parameterreferenz](doc/parameterreferenz.md) und
[getrennte Hardwareprofile](doc/hardwaretestprofile.md). Standardtests bleiben hardwarefrei.


## MCP-Basissteuerung (aktueller Stand)

Elf Werkzeuge sind jetzt ausschließlich über stdio implementiert: `list_devices`,
`get_device_info`, `get_status`, `get_position`, `prepare_device`, `set_enabled`,
`set_zero`, `move_absolute`, `move_relative`, `stop`, `reconnect_bus`. Dieser Abschnitt
ersetzt die historischen Fundamentaussagen unten. Für diesen Change wurde keine
reale Bewegung validiert; erweiterte Gerätekonfiguration bleibt geplant.

Start mit `node dist/cli.js --config devices.json`. Ohne Konfiguration bleibt die
Geräteliste leer; Start und Auflistung öffnen keine Ports. Beispiel:

```json
{
  "buses": { "main": { "port": "COM11", "baudRate": 38400, "timeoutMs": 1000 } },
  "devices": { "left": { "bus": "main", "address": 1 } }
}
```

Bus-IDs und Gerätealiase sind eindeutig; COM10 für diesen Aufbau nicht konfigurieren.
Zweites Gerät erst nach eindeutiger Adressvergabe ergänzen; es ist nicht angeschlossen.
Optionales `expectedModel` ist Metadatum, kein Nachweis erkannter Kompatibilität;
Modell/Firmware muss der Betreiber prüfen. Gerätefehler beenden nicht den MCP-Server.

Expliziter Ablauf: `prepare_device({device:"left",mode:"SR_vFOC"})` setzt Busmodus,
Antworten an, aktive Meldungen aus und liest beides zurück. Kein Enable, Nullpunkt,
Strom- oder Schutzbefehl. Teilerfolge werden offengelegt.
Hinweis: Kein Enable-Befehl bedeutet nicht unveränderten physischen Enable-Zustand
beim Moduswechsel. Enable vorher/nachher wird ausgewiesen. Bei Bedarf ausdrücklich
deaktivieren und vor Nullsetzen bestätigen; das Akzeptanzskript tut dies jetzt.
Exaktes Null-Nachlesen scheiterte zuvor freigegeben und gelang deaktiviert.

Danach setzt
`set_zero({device:"left",confirm:true})` den logischen Nullpunkt mit Nachlesen,
kein physisches Homing. `set_enabled({device:"left",enabled:true})` gibt explizit frei.
`move_absolute` verlangt `positionDegrees`, `move_relative` `deltaDegrees`; beide
`speedRpm` (ganzzahlig 1..3000) und `acceleration` (Gerätecode 0..255). Grad werden
auf Encoderkoordinaten gerundet, Halbwerte vom Nullpunkt weg, signed int32 ohne
Modulo. Angeforderter/kodierter Winkel und Quantisierung stehen im Ergebnis.
Absolute Fahrten verlangen bestätigten Sitzungsnullpunkt; Recovery/Neustart
entwertet ihn. Unbemerkte externe Geräteresets sind nicht immer erkennbar.

Standardergebnis ist `accepted`, nicht Zielerreichung. Optionales
`wait:{timeoutMs:10000,toleranceDegrees:0.2}` beobachtet Position und Stillstand;
nur beobachtete Ankunft ergibt `completed`. Ablehnung, Grenze und unbekannte
Ausführung bleiben getrennt. Neue Fahrt löst alte Beobachtung ab. Abbruch,
Timeout und Serverende **stoppen/deaktivieren den Motor nicht automatisch**;
Bewegung kann weiterlaufen. `stop` verlangt `mode:"decelerate"` mit Beschleunigung
1..255 oder `mode:"immediate"`; Priorität nach offener Anfrage ist kein echtzeitfähiger
Hardware-Not-Aus. Hersteller warnt vor unmittelbarem Stopp über 1000 RPM.
Ein gestörter Bus kann Stopp verhindern; vorhandener Geräteheartbeat bleibt unangetastet.

Separates Checkout-Skript `test:hardware:motion` verlangt Port, Adresse, degrees,
speed-rpm, acceleration und `--approve-motion-and-configuration`. Vorher genaue
Mechanik und Modus-/Antwort-/Nullpunkt-/Enable-Änderungen freigeben lassen.
Akzeptanzgrenzen 10 Grad/10 RPM gelten nur im Skript, nicht global im Treiber.
Ein freigegebener +5-Grad-/5-RPM-Lauf auf COM11 wurde innerhalb gewählter 0,2-Grad-
Beobachtungstoleranz abgeschlossen, danach Stopp angenommen und Disable bestätigt.
Kein absoluter Genauigkeitsnachweis: nach Disable änderte sich der Messwert.
Manuelles Verdrehen/Drehrichtungsnachweis und zweites Gerät bleiben offen.
Erfolgsablauf: vorbereiten, nullen, freigeben, fahren, beobachten, ausdrücklich
stoppen und deaktivieren. Fehler senden keine unbestellten Motorbefehle.
Manuelles Verdrehen und Nachlesen bleiben gesonderter sicherer Bedienerschritt.
Auflösung/Toleranz beweisen keine absolute Genauigkeit. Ein 42D ist lesend geprüft;
Display v1.0.9 nutzerseitig beobachtet, Versionslesen ohne Antwort, Drehrichtung,
zweiter Motor und 57D ungeprüft.

[English documentation](README.md)

## Projektstatus

Dies ist ein stdio-MCP-Fundament mit separatem lesendem Treiber, noch keine Motorsteuerung. Verfügbar:
ein lokaler MCP-Server **ausschließlich über stdio**, MCP-Initialisierung, sauberes
Beenden bei stdin-EOF oder Beendigungssignalen, `--help` und eindeutige Fehler bei
nicht unterstützten CLI-Argumenten. Es gibt **keine MCP-Motorwerkzeuge** oder
HTTP-/HTTPS-Listener. Der separate Treiber bietet explizite serielle Verbindungen
und lesende Telemetrie; der MCP-Start öffnet keinen seriellen Port. Diagnose geht nach stderr; stdout bleibt
MCP vorbehalten (außer ausdrücklich angeforderter Hilfe). Der Import der
Serverfabrik startet keinen Prozess und öffnet keinen Port.

Geplant, nicht implementiert: MCP-Telemetriewerkzeuge,
Basissteuerung und erweiterte Gerätekonfiguration. Die Planung liegt in
`openspec/changes/`.

## Voraussetzungen und lokaler Paketstart

Erforderlich sind Node.js **ab 24**, npm und Windows, Linux oder macOS. Zum Starten
und Testen des Fundaments sind weder Adapter noch Hardwarekonfiguration nötig.

Das Paket ist **nicht veröffentlicht**. `mks-servo-mcp` ist der vorläufige lokale
Paket- und Programmname, kein auf Verfügbarkeit geprüfter npm-Name. Im Checkout:

```sh
npm ci
npm run build
node dist/cli.js --help
node dist/cli.js
```

Der letzte Befehl wartet auf MCP-Eingaben auf stdin; es ist keine interaktive
Shell. Das tatsächliche Paket lässt sich lokal ohne Veröffentlichung prüfen:

```sh
npm pack
npm exec --yes --package=./mks-servo-mcp-0.1.0.tgz -- mks-servo-mcp --help
```

Der Tarball enthält gebautes JavaScript, Metadaten und beide READMEs, aber keine
TypeScript-Quellen, Tests, Hersteller-PDFs oder lokale Agentenkonfiguration.
Nutzer benötigen weder Compiler noch Entwicklungsabhängigkeiten. Ein
Registry-basierter `npx`-Aufruf ist erst nach separat freigegebener Veröffentlichung möglich.

## MCP-Client-Konfiguration

Für einen Client mit dem verbreiteten `mcpServers`-Format den Beispielpfad durch
den **absoluten Pfad** zum gebauten Checkout ersetzen (Windows-JSON-Pfade benötigen
maskierte Backslashes oder Schrägstriche). Andere Clients können andere Formate nutzen.

```json
{
  "mcpServers": {
    "mks-servo": {
      "command": "node",
      "args": ["/absolute/path/to/MKS-Servo-mcp/dist/cli.js"]
    }
  }
}
```

Der Client verwaltet den Kindprozess und kommuniziert über stdin/stdout. Der
Server meldet derzeit keine Tool-Fähigkeit; es gibt keine aufrufbaren Motoraktionen.

## Hardwarekontext und Grenzen

Geplant sind zunächst zwei **MKS Servo 42D** über **ZK-U485**; **57D** soll später
folgen. Nichts davon wurde durch dieses Fundament hardwarevalidiert. Die
Geräteversorgung beträgt **12–24 V** über eine **separate Stromversorgung**;
USB/RS485 ist keine Motorstromquelle. Vor realer Inbetriebnahme Herstellerangaben,
Verdrahtung und genaue Gerätegrenzwerte prüfen. Die Geräte-Firmware ist
**unbekannt und ungeprüft**.

Hardwarevalidierung ist zunächst unter Windows geplant. Die Software zielt auf
Windows, Linux und macOS; CI validiert weder Adaptertreiber noch Verdrahtung,
Firmware oder Bewegung. Ohne ausdrückliche Nutzerfreigabe für die konkrete Aktion
darf kein realer Port geöffnet und kein Motor bewegt werden. Hardwaretests erfordern
einen gesonderten Aufruf und Freigabe; der separate lesende Test unten läuft
niemals über Standardtests oder CI.

## Separater serieller Treiber (nicht über MCP verfügbar)

Gebaute Module unter `dist/transport/`, `dist/protocol/` und `dist/device/`
bieten das proprietäre FA/FB-Protokoll, nicht Modbus. Portpfad, Baudrate und
eindeutige Adressen explizit konfigurieren. Pro physischem Port eine gemeinsame
`Bus`-Instanz verwenden; `validateDevices` weist doppelte Aliase/Port-Adresspaare
und widersprüchliche Baudraten vor Zugriff ab. Keine konkurrierenden Businstanzen
für denselben Port erzeugen. Der Adapter fordert eine exklusive Betriebssystemsperre;
Belegung, Zugriffs- und Treiberfehler werden gemeldet. Kein Scanning, Broadcast,
automatischer Retry oder Konfigurationsschreiben.

ZK-U485 benötigt passende Betriebssystemtreiber und Portberechtigungen (unter Linux
beispielsweise die passende Gerätegruppe). A/B-Polarität, Bezugspotenzial und
Terminierung prüfen. **38400 Baud, 8N1** ist der dokumentierte Ausgangswert, keine
Erkennung; tatsächliche Geräteeinstellungen müssen passen, Modbus gegebenenfalls
am Gerätemenü deaktivieren. Beide Motoren können Adresse 1 besitzen: einzeln
anschließen und eindeutige Menüadressen vergeben, erst danach gemeinsam verbinden.
Software erkennt Adresskollisionen, Versorgung, Verdrahtung, Firmwarekompatibilität
oder USB-PD-Aushandlung nicht zuverlässig. **12–24 V separat** innerhalb der
konkreten Gerätegrenzen bereitstellen; USB/RS485 versorgt keine Motoren.

`ServoDevice` liest kumulative int48-Position (`0x31`), Enable (`0x3A`), Betriebszustand
(`0xF1`), Modus (`0x00/0x82`) und rohe Versionsinformationen (`0x40`). Positionen
enthalten dezimalen Rohwertstring, Grad ohne Modulo, lokalen Empfangszeitpunkt und
Geräteidentität. 16384 Schritte/Umdrehung bezeichnet Auflösung, nicht absolute
Genauigkeit. Wegen CW-/CCW-Widerspruch im Handbuch bleibt die Richtung ungeprüft.
Unbekannte Zustände/Modelle bleiben unbekannt; Firmwarebytes werden nicht als
erfundene Versionsnummer ausgegeben. Lesen aktiviert keinen Motor; deaktiviert
bedeutet nicht mechanisch widerstandslos.

Jede Anfrage besitzt eine Deadline. Port-, Timeout- und Parser-Prüfsummen-/Rahmenursachen
sind getrennt verfügbar (`CommunicationError.code`, `Bus.issues`). Nach Timeout
schließt/öffnet nur ausdrückliches `bus.recover()` neu und verlangt eine begrenzte
Ruhephase. Ohne Transaktionsnummer bleiben extrem verspätete identische Antworten
nach Recovery und automatische Telemetrie mit gleichem Antwortcode ununterscheidbar.
Automatische Telemetrie für zuverlässige Abfragen extern deaktivieren.

Das nur im Checkout verfügbare `scripts/hardware-read.mjs` benötigt vorherigen Build,
explizite `--port`, `--addresses` (zunächst eine, danach zwei eindeutige Adressen),
optional `--baud` und `--approve-read-only`. Separat über `npm run test:hardware:read -- ...`
erst nach Freigabe genau dieses Ports/dieser Geräte starten. Es sendet ausschließlich
die fünf obigen Abfragen, protokolliert Rohdaten und bewegt oder konfiguriert keinen
Motor. Die Drehrichtung wird nicht geprüft. Simulations- und Hardwareevidenz:
`doc/akzeptanz-serielle-geraetekommunikation.md`.

Aktueller Hardwarestand (abweichend vom ursprünglichen ungeprüften Ausgangsstand):
ein 42D antwortet auf COM11 auf Position, Enable, Modus und Zustand; Versionslesen
läuft in einen Timeout. Nutzerangabe vom Display: v1.0.9, keine per RS485 bestätigten
Firmwarebytes. Zweiter Motor, Drehrichtung und 57D bleiben ungeprüft.

Die Diagnose sammelt jede Abfrage als `{ok:true,value}` oder `{ok:false,error}`.
Position wird zuerst, Version zuletzt gelesen. Fehler löschen keine erfolgreichen
Ergebnisse. Nach Timeout erfolgt vor der nächsten anderen Abfrage eine ausdrückliche,
begrenzte Recovery; kein Befehl wird wiederholt. Scheitert Recovery, bleiben weitere
Abfragen gesperrt. Der Port wird abschließend geschlossen; mindestens ein Fehler
ergibt Exitcode 1, während Teilergebnisse als JSON ausgegeben werden. Dieses
Verhalten gilt nur für die separate Diagnose, nicht als verdeckte Retry-/Recovery-
Strategie normaler Geräteaufrufe.

## Entwicklung und Tests

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:package
```

`npm test` führt hardwarefreie Unit- und stdio-Prozessintegrationstests aus und
baut dafür auch die CLI. `test:package` baut und packt, prüft die exakte Dateigrenze,
installiert außerhalb des Quellbaums ausschließlich Laufzeitabhängigkeiten und
initialisiert den gepackten bin-Einstieg per MCP-Client. Temporäre Dateien werden
auch bei Fehlern aufgeräumt. Die Installation benötigt Zugriff auf die konfigurierte
npm-Registry. Kein Test öffnet reale Netzwerklistener oder serielle Ports. Die CI
führt diese Gates mit Node.js 24 unter Windows, Linux und macOS aus; ein lokaler
Lauf allein belegt nicht den Erfolg aller drei Plattformen.

Red–Green–Refactor verwenden: vor jeder Verhaltensimplementierung einen erwarteten
Testfehler belegen und anschließend bei grünen Tests refaktorieren. Codebezeichner
und Toolnamen sind Englisch; Projektplanung, OpenSpec-Artefakte und `AGENTS.md`
sind Deutsch. Beide READMEs fachlich gleichwertig halten. Akzeptanz und TDD-Nachweise:
`doc/akzeptanz-projektfundament.md`.

## Veröffentlichungsvoraussetzungen

Kein Build, Test oder CI-Job veröffentlicht das Paket. `private: true` verhindert
versehentliche Veröffentlichung; `UNLICENSED` hält die ausstehende Lizenzentscheidung
fest und erteilt keine Lizenz. Vor öffentlicher Veröffentlichung: npm-Namen
entscheiden und prüfen, Lizenz samt Rechteprüfung wählen und beilegen, Tarballinhalt
prüfen und Veröffentlichung ausdrücklich freigeben. Hersteller-PDFs bleiben bis
zur Klärung ihrer Weiterverbreitungsrechte ausgeschlossen. Firmwareverifikation
bleibt Voraussetzung für Hardwareaussagen, nicht für den Betrieb dieses Softwarefundaments.
