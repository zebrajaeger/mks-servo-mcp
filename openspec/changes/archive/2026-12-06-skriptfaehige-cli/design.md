## Context

Nach den vier archivierten Vorgängern existieren 24 MCP-Werkzeuge, eine Gerätebibliothek und hardwarefreie Tests. `src/cli.ts` startet derzeit ausschließlich den stdio-Server. Schema, Dispatch und Fehlerdarstellung liegen zum Teil in `src/mcp/server.ts`; die Portkoordination und Referenz-/Vorbereitungszustände sind pro `DeviceRegistry`/`ServoDevice` sitzungsgebunden. Ein Shellaufruf pro Schritt verliert diesen Zustand. `managed`-Heartbeat kann nach Ende eines Einzelaufrufs keinen Hosttimer behalten.

Dieser Change setzt `erweiterte-geraetekontrolle` einschließlich seiner Vorgänger softwareseitig voraus. Deren Hardwareevidenz wird nicht erweitert: ein 42D teilweise geprüft, zweiter Motor und 57D ungeprüft, Firmware lediglich Displayangabe v1.0.9. Veraltete Fundament-/stdout-Aussagen in Agentenregeln und OpenSpec-Kontext müssen im Zuge der Einführung präzisiert werden; keine Abschwächung von Hardwarefreigaben oder MCP-stdio-only.

## Goals / Non-Goals

**Goals:** Eigenständige CLI für Agenten und Shellskripte; identische fachliche Validierung wie MCP; ein Prozess für endliche zustandsabhängige Abläufe; prüfbare JSON-Verträge; monotone lokale Zeitplanung ohne Agenten-Roundtrips; vorhandenen MCP-Aufruf unverändert erhalten.

**Non-Goals:** Harte Echtzeit, zertifizierter Schutzstopp, neue Motorbefehle, kontinuierliche Drehzahlregelung, atomare Mehrgeräteausführung, Hintergrunddaemon, Netzwerk-RPC, frei ausführbare Skripte innerhalb des Prozesses, Schleifen/Verzweigungen/Parallelzweige, Ergebnisvariablen oder automatische Fehlerbehebung. Externe Skripte können weiterhin CLI-Prozesse aufrufen; das ist keine gemeinsame Sitzung.

## Decisions

### Zwei ausführbare Einstiege, ein Operationskern

`mks-servo-mcp [--config <file>]` bleibt unverändert. Zusätzlich verweist `mks-servo` auf einen dünnen gebauten Einstieg, dessen Logik unter `src/cli/` liegt; `src/cli.ts` bleibt MCP-Einstieg. Ein seiteneffektfreies `src/application/`-Modul definiert Katalog, Zod-Schemas, Dispatch, normalisierte Ergebnisse und Lifecycle. MCP und direkte CLI verwenden dieselbe Registry und dieselben Handler, nicht MCP-over-stdio für lokale Befehle. Die bisherige Fehlerkodierung und MCP-Verträge werden durch Regressionstests abgesichert, nicht still geändert.

Alternative „CLI startet intern einen MCP-Client“ bewahrt zwar Toolschemas, fügt aber Transport- und Prozesskoordination hinzu. Alternative „zweite Handlerliste“ driftet bei Sicherheitsvorbedingungen auseinander. Deshalb gemeinsamer Kern, keine neuen Laufzeitabhängigkeiten. Node >=24/ESM/Lockdatei bleiben.

### Konkrete CLI-Grammatik

Geplante Formen:

```text
mks-servo --help
mks-servo operations
mks-servo --config devices.json call get_position --args '{"device":"axis"}'
mks-servo --config devices.json validate sequence.json
mks-servo --config devices.json run sequence.json
```

Alle Optionen streng parsen, keine Promptdialoge. `operations` liefert Namen, Beschreibung und JSON-Eingabeschema sämtlicher 24 vorhandener Operationen ohne Portöffnung. `--args` enthält genau ein JSON-Objekt, keine freien Opcodes. `call` ohne `--args` entspricht `{}`. Unbekannte Flags, zusätzliche Argumente oder ungültige Dateien sind Eingabefehler. Dateipfade relativ zum Arbeitsverzeichnis. Kein implizites Lesen einer Konfiguration oder eines Plans von stdin; stdin und stdout bleiben damit frei von interaktiver Steuerung.

`call configure_heartbeat` mit `managed` wird vor Portöffnung abgewiesen: ein endender Einzelprozess kann keinen Schutzbetrieb verwalten. Diese Operation ist im Ablaufmodus verfügbar, solange dessen Prozess lebt. `prepare_device`/`set_zero` in einem Einzelaufruf wirken am Gerät, ihr sitzungsgebundener Nachweis geht beim Prozessende verloren; die CLI erklärt das. Es gibt keine automatische Vorbereitung für `move_*`. Dasselbe Gerät kann nicht gleichzeitig über MCP und CLI exklusiv geöffnet werden; Portkonflikt ist ein Fehler, kein automatisches Übernehmen.

### Ausgabe und Exitcodes

Direkte Befehle schreiben genau ein UTF-8-JSON-Dokument mit `schemaVersion: 1`, `command`, `ok` und Ergebnis oder Fehler nach stdout, auch bei Parse-/Dateifehlern. Hilfe ist menschenlesbarer Text. Diagnose nur stderr, keine Banner im JSON. JSONL ist in dieser Stufe bewusst nicht enthalten; `run` liefert das vollständige begrenzte Journal am Ende. Prozessabsturz/Stromausfall garantiert kein Journal.

Exitcodes: 0 erfolgreicher Aufruf/Plan (auch Annahme ohne angefordertes Warten), 2 Eingabe-/statisch feststellbarer Vorbedingungsfehler vor Ausführung, 3 fachliche Ablehnung, Laufzeitvorbedingung, unvollständiges/ungewisses Ergebnis oder Teilfehler, 4 Transport-/Port-/Lifecyclefehler, 130 SIGINT, 143 SIGTERM. `accepted` wird nicht `completed`. Ein Schreibstatus mit `acknowledged:true,verified:false`, ein Diagnose-Teilfehler, `limit_reached` oder `not_applied` ergeben nicht still Exit 0. Tritt Kommunikation als Ursache auf, hat Code 4 Vorrang vor 3; Ausführungssicherheit steht getrennt als `not_sent|accepted|completed|rejected|unknown` im Ergebnis. Vorhandene Fehlerdetails bleiben erhalten; Verifikation wird nicht erfunden.

### Begrenztes JSON-Ablaufmodell

Planversion 1:

```json
{
  "schemaVersion": 1,
  "timeoutMs": 30000,
  "steps": [
    {"id":"position-before","operation":"get_position","args":{"device":"axis"}},
    {"id":"pause","delayMs":100},
    {"id":"position-after","operation":"get_position","args":{"device":"axis"},"atMs":200,"maxLatenessMs":50}
  ]
}
```

Ein Schritt ist entweder eine katalogisierte Operation oder eine Verzögerung, keine Mischung. Maximal 1000 Schritte, eindeutige IDs mit höchstens 64 Zeichen, Datei höchstens 1 MiB UTF-8; unbekannte Eigenschaften, verschachtelte Pläne und Versionen ablehnen. `timeoutMs` ist verpflichtend, positive ganze Millisekunden höchstens 86400000; `delayMs` und `atMs` sind ganze nichtnegative Millisekunden innerhalb der Planfrist. `atMs` ist ein frühester Offset zum monotonen Planstart, kein Bewegungszeitpunkt. Geplante Offsets sind in Schrittfolge nicht fallend. `maxLatenessMs` ist nur bei `atMs` zulässig und ganz nichtnegativ. Verzögerung bedeutet relativ zum Beginn dieses Schrittes warten; keine Garantie für exakt eingehaltene Zeit.

Vor Hardwarezugriff das gesamte Dokument, Größen-/Schrittgrenzen, Konfiguration, Operationsnamen, Eingabeschemas, bekannte Geräte-/Busreferenzen und Bestätigungsfelder prüfen. Geräteabhängige Werte/Modi, zukünftige Rückleseergebnisse und tatsächliche Referenz bleiben Laufzeitprüfungen. `validate` verwendet dieselbe Vorprüfung, öffnet niemals Ports und verspricht keine Ausführbarkeit am Gerät. Keine automatische Ableitung von konkreter menschlicher Hardwarefreigabe aus `validate` oder Planbestätigungen.

Alle Schritte laufen sequenziell über genau einen Anwendungskern/eine Registry. Ports lazy öffnen und bis Prozessende teilen; bestehende Buswarteschlange und Wartungslease werden nicht umgangen. Heartbeat bleibt als einzige bereits vorhandene Hintergrundverwaltung über dieselbe Warteschlange möglich. Kein Transaktions-/Rollbackversprechen. Laufzeitmapping nach Adress-/Baudänderung gilt für spätere Schritte desselben Plans; Konfigurationsdateien unverändert.

### Zeitbudgets, Abbruch und Fehler

Injizierbare monotone Uhr (`performance.now`) und abbrechbare Timer für deterministische Tests. Journal enthält pro Schritt `id`, Index, Operation, geplanten Offset (falls vorhanden), tatsächlichen Start/Ende relativ zum Planstart, gemessenen Startverzug, Status, Originalergebnis/Fehler und Ausführungszustand. `skipped` für nicht gesendete Folgeschritte; gesonderter Endstatus und Exitcode. Kein stilles Aufholen: vor Start nach Überschreitung von `atMs + maxLatenessMs` diesen Schritt nicht senden und Plan mit Zeitbudgetfehler abbrechen.

Globale Planfrist und SIGINT/SIGTERM verhindern neue Schritte und brechen Wartezeiten/Beobachtung ab. Bereits gesendete Operationen werden nicht als ungesendet umetikettiert. Normale Antworten haben weiterhin ihre endliche Busdeadline; der Prozess darf für ein bereits offenes Telegramm höchstens dessen konfigurierte Restdeadline plus begrenzte Schließfrist von 2000 ms über die Planfrist hinaus benötigen. Asynchron noch laufende Handler dürfen nach Abbruch kein weiteres mutierendes Telegramm beginnen: Operationskern reicht Signal durch und prüft es vor jedem weiteren Sendeschritt, einschließlich Rücklese-/Wartungsfolgen. Eine schreibende Transaktion ist dadurch nicht atomar. Fehler, unzureichend verifizierte Ergebnisse oder Teilfehler brechen standardmäßig ab, keine Option continue-on-error in Version 1.

Beim Ende Hosttimer stoppen und Ports schließen; kein implizites `stop`, `set_enabled(false)`, Schutzdeaktivieren oder Restore. Für einen gewollten Stopp muss der Plan einen normalen expliziten Stoppschritt erreichen. Der tritt nach einem früheren Fehler gerade nicht automatisch ein; Dokumentation warnt davor, ihn als garantierten Not-Aus zu verwenden. Bei verwaltetem Heartbeat bleibt die Gerätezeit wie bereits spezifiziert erhalten. Kein Reconnect/Resume nach Prozessneustart.

### Paket, Dokumentation und Einführung

Explizite Tarball-Dateiliste um gebaute Anwendungs-/CLI-Module und zweiten bin ergänzen; Quellen, Tests, Beispiele, Agentenkonfiguration und Herstellerunterlagen bleiben ausgeschlossen. Beide READMEs enthalten unmittelbar nutzbare Lesebeispiele und einen vollständig ausgewiesenen bewegenden Beispielplan mit expliziter Vorbereitung/Freigabe/Referenz und Risiken, ohne ihn auszuführen. Zusätzliche Referenz im Checkout, paketierte Hilfe ausreichend ohne diese Datei. Agentenregeln präzisieren: stdout im MCP-Modus nur MCP, im direkten Modus JSON/Hilfe.

Red–Green–Refactor pro Verhalten. Zuerst gemeinsame Operationsparität hardwarefrei absichern, dann Einzel-CLI, Planvalidator, Runner/Timing/Abbruch, zuletzt isolierte Paketprozess-Tests beider Einstiege. Alle früheren Gates weiterführen. Einführung ist additiv; Rücknahme des zweiten bin und neuer Module ist softwareseitig möglich, setzt reale Geräteänderungen aber nicht zurück. Keine Veröffentlichung, kein realer Porttest als Voraussetzung dieses Softwarechanges.

## Risks / Trade-offs

- [Node-Timer und serieller Bus sind nicht deterministisch] → Zeitverzug messen, vor zu spätem Senden abbrechen, keine Echtzeit-/Synchronitätsbehauptung.
- [Subprozess pro Schritt verliert Referenz und Heartbeat] → Ablaufmodus in einer Sitzung; managed im Einzelaufruf vorab ablehnen.
- [Gemeinsamer Kern verändert MCP-Verhalten] → bestehende MCP-Schemas, 24 Operationsnamen und strukturierte Ergebnisse durch Paritätstests schützen.
- [Fehler nach begonnenem Schreiben oder Signal während Buswartung] → ehrliche Teilzustände, Abbruch vor weiteren Telegrammen, keine automatische Rücknahme; Kommunikationsidentität kann unklar bleiben.
- [Ausgabejournal erst am Ende] → endliche Plangrößen, keine Absturzpersistenz behaupten; Streaming/persistentes Journal eigener Folgechange.
- [Skriptbestätigung wird mit Hardwarefreigabe verwechselt] → API-Intention und konkrete menschliche Freigabe ausdrücklich trennen, Standardtests rein simuliert.

## Open Questions

Keine blockierenden Produktentscheidungen: Version 1 beschränkt sich bewusst auf endliche sequenzielle JSON-Pläne. Tatsächlicher erreichbarer Zeitjitter und Verhalten weiterer Geräte/Firmware bleiben ohne konkrete separat freigegebene Messungen unbekannt; sie blockieren nicht die hardwarefreie Umsetzung.
