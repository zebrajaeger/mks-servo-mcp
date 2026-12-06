# Direkte CLI und lokale Abläufe

## Einstieg und gemeinsame Operationen

`mks-servo-mcp [--config devices.json]` bleibt der stdio-MCP-Einstieg.
`mks-servo` ist eine separate direkte JSON-CLI. Beide verwenden dieselben
24 Schemas und Handler; keine freien Opcodes, kein Netzwerktransport und
kein automatisches Übernehmen eines von MCP belegten Ports. In diesem Checkout
nach `npm run build` alternativ `node dist/direct-cli.js` verwenden.

```text
mks-servo --help
mks-servo operations
mks-servo --config devices.json call get_position --args '{"device":"axis"}'
mks-servo --config devices.json validate examples/read-sequence.json
mks-servo --config devices.json run examples/read-sequence.json
```

`--config` steht vor dem Befehl, `--args` nach dem Operationsnamen. Optionen
werden strikt geprüft, keine interaktiven Prompts und keine implizite stdin-
Konfiguration. Ohne Konfiguration gilt die leere Geräteliste; ohne `--args` `{}`.
Pfade relativ zum Arbeitsverzeichnis. Shellquoting für JSON ist shellabhängig;
Pläne vermeiden lange Inlineargumente. `operations` liefert Beschreibungen und
JSON-Schemas. Konfigurationsformat unverändert: benannte `buses` mit port,
baudRate/timeoutMs und `devices` mit bus/address/optional expectedModel.

Einzelaufrufe verlieren nach Ende ihren sitzungsgebundenen Vorbereitungs-/
Referenznachweis. Ein früheres `call prepare_device` berechtigt einen neuen
Prozess nicht zur Fahrt. Zustandsabhängige Sequenzen deshalb in **einem run**.
`call configure_heartbeat` mit managed wird vor Portöffnung abgewiesen, weil
ein beendeter Prozess keine Hostperiodik leisten kann. device_only/disabled
bleiben explizite Einzeloperationen. Kein Prozessende deaktiviert Schutzzeit.

## JSON-Ausgabe und Exitcodes

Außer expliziter Hilfe genau ein JSON-Dokument auf stdout, Diagnose nur stderr:
`schemaVersion:1`, `command`, `ok`, `result` und bei Eingabe-/Lifecyclefehlern
`error`. Laufzeitfehler bleiben im Originaloperationsergebnis enthalten;
Kommunikationsursachen werden zusätzlich kenntlich gemacht. Ein Runnerergebnis
enthält `steps`, `elapsedMs`, `exitCode` und `ok`. Kein Live-JSONL oder dauerhaftes
Journal; nach Prozessabsturz/Stromausfall kann das Ergebnis fehlen.

| Code | Bedeutung |
| --- | --- |
| 0 | vollständiger Aufruferfolg; accepted ohne angefordertes Warten ist nicht completed |
| 2 | ungültige Argumente/Dateien/Plan oder statisch feststellbare Vorbedingung vor Ausführung |
| 3 | fachliche Laufzeitvorbedingung, Ablehnung, unbekanntes/teilweises Ergebnis, unverifiziertes Schreiben oder Zeitbudget |
| 4 | Kommunikation/Port oder Lifecyclefehler |
| 130 | SIGINT |
| 143 | SIGTERM |

`acknowledged:true,verified:false`, Diagnoseteilfehler, limit_reached und
not_applied sind kein vollständiger Erfolg. Ergebnisse unterscheiden Senden,
Annahme, Abschluss, Ablehnung und Ungewissheit. Kein Retry/Rollback.

## Planversion 1

```json
{
  "schemaVersion": 1,
  "timeoutMs": 30000,
  "steps": [
    {"id":"first","operation":"get_position","args":{"device":"axis"}},
    {"id":"pause","delayMs":100},
    {"id":"second","operation":"get_position","args":{"device":"axis"},"atMs":200,"maxLatenessMs":50}
  ]
}
```

Maximal 1 MiB UTF-8, 1000 Schritte, eindeutige IDs 1..64 Zeichen. Verpflichtende
positive ganze timeoutMs höchstens 86400000. Schritt entweder operation/args
oder delayMs; unbekannte Eigenschaften, Schleifen, Zweige und eigene Scripts
sind unzulässig. args ist ein JSON-Objekt mit unverändertem Operationsschema.
Vorabprüfung vollständig vor jedem Portzugriff, auch für spätere Schritte.
validate liest nur Dateien und prüft Schemas/Aliase; keine Gerätevalidierung.

delayMs ist eine relative Wartezeit ab Schrittbeginn. atMs ist der früheste
Offset ab monotonem Planstart, nicht der physische Motorstart. Offsets in
Schrittfolge nicht fallend, Zeiten ganz/nichtnegativ und innerhalb der Planfrist.
maxLatenessMs nur mit atMs. Überschrittenes Startbudget: nicht senden und
abbrechen, kein Aufholen. Journal je Schritt: id/index/Operation, optionaler
Offset, startedMs/endedMs/latenessMs, Status und Originalergebnis/Ausführungszustand.

Alle Schritte sequenziell, eine Registry, lazy geteilte Portöffnung und normale
Buswarteschlange. Wartung erhält ihre Exklusivität, Laufzeitadressen gelten für
Folgeschritte. managed-Heartbeat darf im selben Prozess über normale Leseabfragen
laufen. Kein gleichzeitiger Zugriff durch separate MCP-/CLI-Prozesse.

## Timing, Abbruch und Sicherheit

Weniger Agenten-Roundtrips, **keine harte Echtzeit**. Node-Timer, Betriebssystem,
Antwortdeadlines und weitere Buslast können verzögern; Wandzeitsprünge verändern
nicht die monotone Planung. Erster Fehler/Teilfehler beendet Folgeausführung;
nicht gestartete Schritte heißen skipped und not_sent.

Globale Frist oder Signal verhindert neue Telegramme und beendet Wartezeiten/
Beobachtung. Bereits gesendete Telegramme bleiben gesendet. Deren konfigurierte
Restantwortdeadline und maximal 2000 ms Schließfrist können über das Planbudget
hinausreichen. Nicht erfolgreiche Portfreigabe wird als Lifecyclefehler gemeldet.
Bei SIGKILL oder Windows-Prozesszwangsbeendigung ist kein Cleanup garantiert.
Windows-Signaltests injizieren die Node-Signalereignisse, kein Nachweis einer
graceful Reaktion auf ein forceful OS kill.

**Kein impliziter Stopp, Disable, Restore, Schutzdeaktivieren oder Wiederanlauf.**
Ein im Plan am Ende stehender Stoppschritt wird bei vorherigem Fehler gerade
nicht erreicht. Er ist kein garantierter Not-Aus. Hosttimer endet mit Prozess,
Gerätezeit bleibt bestehen. Bisherige konkrete Hardwarefreigaben gelten nicht
für neue CLI-Aufrufe; Plan-confirm ist nur API-Intention.

## Beispiele und Evidenz

`examples/read-sequence.json` enthält nur lesende Positionen und Wartezeiten.
`examples/motion-sequence.json` ist **BEWEGEND UND KONFIGURIEREND**: SR_vFOC,
Enable, Nullpunkt setzen, +5 Grad bei 5 RPM, Stopp/Disable nur bei erfolgreichem
Durchlauf. Nicht ohne konkrete Freigabe und geprüften freien mechanischen
Aufbau ausführen. Kein Homing oder Anschlagverfahren wird automatisch gewählt.
Beispiele in Standardtests ausschließlich validieren, niemals real starten.

Softwaretests verwenden MemoryTransport bzw. testseitigen SerialPort-Ersatz.
Keine neue Hardwareevidenz dieses Changes. Frühere ausgewählte Prüfungen an
einem 42D sind keine Garantie für andere Parameter/Firmware oder 57D.
Kein Publish durch Build/Test; Paketname/Lizenz bleiben separat zu entscheiden.
