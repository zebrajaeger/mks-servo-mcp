# Akzeptanz: skriptfähige CLI

## Abschließende Gates (2026-12-07)

Lokal unter Windows mit Node.js 24 erfolgreich: `npm ci` (0 Schwachstellen),
`npm run typecheck`, `npm test` (115 Tests in 40 Dateien), Build und
`npm run test:package` (1 isolierter Produktions-/Tarballtest für beide Einstiege),
`openspec validate skriptfaehige-cli --strict`, `git diff --check`.
Andere Betriebssysteme in diesem Lauf nicht ausgeführt. Exakte Katalogparität
24 Operationen gegen MCP, zwei Beispiele nur validiert. Keine Hardwarezugriffe,
keine Veröffentlichung, kein automatisches Archivieren/Commit/Push.

## Ausgangsstand und Abhängigkeiten

Alle vier Vorgänger archiviert, letzter Softwarechange erweiterte-geraetekontrolle
36/36. Ein 42D auf COM11 teilweise geprüft: Diagnose, screen_off, Heartbeat ohne
Bewegung und Adresswartung 1→2→1. Firmware nur Display v1.0.9, zweite Motor-/57D-
Abnahme sowie Schutzstopp unter Bewegung ungeprüft. Keine Freigabe für neue
Hardwarezugriffe aus Vorgängern übernommen.

Ausgangslauf: `npm test` grün, 90 Tests in 33 Dateien, einschließlich Build der
bisherigen CLI. MCP-Katalog 24 Operationen: list_devices, change_address,
change_baud_rate, configure_heartbeat, calibrate_encoder, clear_stall, home,
restart_device, factory_reset, list_parameters, list_capabilities, read_parameter,
write_parameter, get_diagnostics, get_device_info, get_position, get_status,
prepare_device, set_enabled, set_zero, move_absolute, move_relative, stop,
reconnect_bus. Eingabeschemas/Ergebnisse werden aus bestehendem Registercode
unverändert übernommen und gegen MCP verglichen. Bisheriger Lifecycle: lazy
Portöffnung, eine Registry pro Server, Schließen ohne Motoraktionen/Schutzschreiben.

## Nachweisplan

Für Anwendungskern, Ergebnisbewertung, Einzel-CLI, Planschema/Vorprüfung,
Sitzungsrunner/Journal und Zeit-/Abbruchverwaltung jeweils zuerst gezielte rote
Tests ausführen, fachlichen Fehler festhalten, minimal grün implementieren und
anschließend Regression/Refactoring. Paketprozessprüfung ebenfalls erst rot,
dann explizite Tarballgrenze ergänzen. Dokumentation/Beispiele/Regeln durch
Struktur- und Validierungsprüfungen statt künstlicher Verhaltenstests abnehmen.
Standardtests ausschließlich MemoryTransport; keine realen Ports oder Bewegung.

## Rot–Grün–Refactor

- Anwendungskern Rot: application.test konnte fehlendes operations-Modul nicht
  importieren. Grün: 24 Namen/JSON-Schemas exakt gleich zum MCP, Modellgrenzen und
  Bestätigungsfehler vor Transport. MCP-Adapter auf gemeinsamen Katalog reduziert;
  bisherige Prozess-/Lifecycle-/Tooltests grün.
- Ergebnisbewertung Rot: outcome-Modul fehlte. Grün: Annahme/Abschluss, Ablehnung,
  unknown, Grenzstopp, not_applied, unzureichende Rückleseverifikation, Teilfehler
  und Kommunikationsvorrang getrennt. Zusatz Rot: supported=false war Erfolg;
  Grün: nicht unterstütztes Lesen als unvollständig bewerten.
- Direkte CLI Rot: direct-Modul fehlte. Grün: strikte Grammatik, Hilfe, operations,
  JSON-Einzelaufruf. Zusatz Rot: Timeoutursache eines bestätigten Parameterschreibens
  war durch Geräte-Teilergebnis verloren; Grün: Busfehler separat ohne Verlust
  der Bestätigung erhalten. Zusatz Rot: Fehlerinspektion erzeugte Portobjekt beim
  Metadatenaufruf; Grün: reine Inspektion nur bereits vorhandener Businstanzen.
- Planschema Rot: plan-Modul fehlte. Grün: Version, Grenzen, IDs, Exklusivität
  Operation/Delay, Aliase, unbekannter späterer Schritt und Offsets. Filetest
  belegt >1 MiB-Ablehnung, validate/run verwenden dieselbe Vorprüfung.
- Runner Rot: runner-Modul fehlte. Grün: eine Portöffnung für Vorbereitung,
  Enable/Nullpunkt/Fahrt; stabile Laufzeitadressen, Journal, Fail-fast/skipped,
  monotone Zeit und kein verspätetes Aufholen. Daten bleiben im Original erhalten.
- Abbruch Rot: global abgelaufenes Schreiben sendete noch Rücklesen. Grün:
  AsyncLocalStorage-Abbruchkontext bis Bus-Dispatch, Prüfung vor Queueannahme
  und tatsächlichem Senden sowie vor Öffnen/Recovery/Transportwechsel. Bereits
  gesendete Schreibbestätigung bleibt accepted, Rücklesen unverifiziert. Keine
  API-Schemaänderung am MCP; dessen explizite Beobachtungssignale bleiben erhalten.
- Cleanup Rot: hängendes close ließ Runner hängen. Grün: 2000-ms-Schließfrist;
  Signal-/Deadline-/Heartbeattests ohne implizite Motor-/Schutzbefehle. SIGINT/
  SIGTERM-Prozessintegration injiziert Node-Ereignisse plattformübergreifend,
  nicht als Beleg für graceful Windows-Zwangsbeendigung ausgegeben.
- Paket Rot: exakte Dateiliste enthielt neue Module/bin noch nicht. Grün:
  zweiter bin und acht Laufzeitdateien explizit enthalten, Lockdatei nur bin-
  Metadaten aktualisiert. Isolierter Produktionstest prüft operations, call,
  validate, simuliertes run und weiterhin 24 MCP-Werkzeuge/Initialisierung.
- Dokumentation: zwei Beispiele hardwarefrei gegen echte Schemas validiert,
  beide READMEs/Regeln/Kontext strukturell geprüft. Bewegender Plan ausschließlich
  als Beispiel, nie real ausgeführt.

## Grenzen und Hardware

CLI reduziert lokale Koordinationskosten, garantiert keinen Zeitjitter oder
physischen Motorstart. atMs frühester Start, nicht Echtzeitziel. Fail-fast ist
kein Not-Aus; Signal/Deadline schließt Folgeaktionen aus, stoppt keine Mechanik.
managed-Heartbeat endet hostseitig beim Prozessende, Geräteschutzzeit bleibt.
Einzelprozesse teilen keine Referenz, kein stilles Reconnect/Resume oder Rollback.
Kein persistentes Absturzjournal. Kein neuer Hardwareversuch, keine neue Firmware-
oder 57D-Evidenz, keine Veröffentlichung/Commit/Push im Implementierungsauftrag.
