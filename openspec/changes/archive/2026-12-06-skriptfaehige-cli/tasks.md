## 1. Abhängigkeiten und Ausgangsverträge

- [x] 1.1 Archivierten Softwareabschluss der vier Vorgänger prüfen und tatsächliche 42D-/Firmwareevidenz sowie ungeprüfte Funktionen dokumentieren; keine alten Hardwarefreigaben übernehmen.
- [x] 1.2 Alle 24 aktuellen Operationsnamen, Schemas, Ergebnisse und Ressourcenlebenszyklen inventarisieren; MCP-Kompatibilitätsmatrix und Ausgangs-Gatelauf hardwarefrei protokollieren.
- [x] 1.3 Vor Implementierung für jede nachfolgende Verhaltensgruppe Rot-/Grün-Nachweise im Akzeptanzbericht vorsehen; Paket-/Dokumentationsänderungen mit konkreten Strukturprüfungen planen.

## 2. Gemeinsamer seiteneffektfreier Anwendungskern

- [x] 2.1 Rot: Paritätstests für alle Operationsnamen und Eingabeschemas, unbekannte Aliase, Modell-/Modusgrenzen, Bestätigung und seiteneffektfreie Konstruktion schreiben und erwartete Fehler ausführen.
- [x] 2.2 Grün: Operationskatalog, Zod-Schemas und Dispatch in src/application/ extrahieren und Registry-/Transportinjektion für hardwarefreie Tests erhalten.
- [x] 2.3 Rot: Tests für Ergebnisbewertung (accepted/completed/rejected/unknown, limit_reached, not_applied, acknowledged ohne verified, Diagnoseteilfehler und Kommunikationsursache) schreiben und ausführen.
- [x] 2.4 Grün: Normalisierten Ergebnis-/Fehlervertrag für direkte Aufrufe implementieren, bestehende MCP-Darstellung kompatibel adaptieren und Kommunikationsursachen nicht verlieren.
- [x] 2.5 Refactoring: MCP-Registrierung auf gemeinsamen Katalog reduzieren; bisherige MCP-Prozess-, Schema- und Lifecycle-Tests erneut grün nachweisen.

## 3. Direkte Einzelaufruf-CLI

- [x] 3.1 Rot: Prozess-/Parsertests für Hilfe, operations, call, strikte Flags, JSON-Objektargumente, explizite Konfiguration und Eingabefehler ohne Portöffnung schreiben und ausführen.
- [x] 3.2 Grün: Dünnen mks-servo-Einstieg und seiteneffektfreie CLI-Logik mit der im Design definierten Grammatik implementieren; alten mks-servo-mcp-Aufruf unverändert erhalten.
- [x] 3.3 Rot: Tests für genau ein JSON-Dokument auf stdout, stderr-Trennung und sämtliche Exitcodes einschließlich Teilfehler/Lifecyclefehler schreiben und ausführen.
- [x] 3.4 Grün: Versionierten Ausgabeumschlag, Fehler-/Exitcodemapping und endlichen Einzelaufruf-Lifecycle implementieren; managed-Heartbeat im call-Modus vor Ports ablehnen.
- [x] 3.5 Refactoring: CLI-Parsing, Anwendungskern und Formatierung trennen; Shellskript- und fehlende-sitzungsgebundene-Vorbereitung-Fälle hardwarefrei grün nachweisen.

## 4. Striktes Ablaufmodell und Vorabprüfung

- [x] 4.1 Rot: Tests für Planversion, Pflichtfrist, 1-MiB-/1000-Schrittgrenzen, eindeutige IDs, Operation-oder-Delay, unbekannte Felder und Zeitgrenzen schreiben und ausführen.
- [x] 4.2 Grün: Begrenzten Dateileser und striktes Planschema Version 1 implementieren; Dateipfade relativ zum Arbeitsverzeichnis auflösen.
- [x] 4.3 Rot: Tests für ungültigen späteren Schritt, unbekannte Geräte/Busse, fehlende Bestätigung und hardwarefreies validate schreiben und ausführen.
- [x] 4.4 Grün: Vollständige statische Planvalidierung gegen gemeinsamen Operationskatalog/Konfiguration vor erstem Transportzugriff implementieren; Laufzeitvorbedingungen ausdrücklich nicht vortäuschen.
- [x] 4.5 Refactoring: validate und run auf dieselbe Vorprüfung umstellen; abgelehnte Pläne senden auch aus früheren gültigen Schritten kein Telegramm.

## 5. Sequenzielle Sitzung und Ergebnisjournal

- [x] 5.1 Rot: Simulierte Ablaufverträge für eine Registry, geteilte Portöffnung, explizite Vorbereitung/Enable/Nullpunkt/Fahrt und Laufzeitadresswechsel schreiben und ausführen.
- [x] 5.2 Grün: Sequenziellen Runner mit bestehender Buswarteschlange/Wartungslease und beibehaltenem sitzungsgebundenem Zustand implementieren; keine versteckten Vorbereitungsbefehle.
- [x] 5.3 Rot: Tests für vollständiges Journal, skipped-Folgeschritte und Fail-fast bei Ablehnung, unbekanntem Ergebnis, unbestätigtem Rücklesen und Diagnoseteilfehler schreiben und ausführen.
- [x] 5.4 Grün: Ergebnisjournal mit Originalergebnissen, Ausführungszuständen und Endcode implementieren; keine continue-on-error-, Retry-, Restore- oder Resume-Automatik ergänzen.
- [x] 5.5 Refactoring: Begrenzte Journal-/Sitzungsverwaltung vereinheitlichen und Einzel-/MCP-Regressionssuite grün halten.

## 6. Monotone Zeitplanung und Abbruch

- [x] 6.1 Rot: Tests mit injizierter monotoner Uhr für delayMs, atMs, nicht fallende Offsets, maxLatenessMs, Wandzeitsprung und verspäteten Folgeschritt ohne Sendung schreiben und ausführen.
- [x] 6.2 Grün: Abbrechbare Zeitplanung, gemessene Start-/Endzeiten und Startverzug implementieren; bei überschrittenem Startbudget abbrechen statt aufholen.
- [x] 6.3 Rot: Tests für globale Deadline vor/nach Senden sowie SIGINT/SIGTERM während Warten und Beobachtung schreiben; keine Folgetelegramme, keine falschen not_sent-Zustände und begrenzte Schließfrist verlangen.
- [x] 6.4 Grün: AbortSignal durch Anwendungskern und mehrstufige Geräte-/Wartungsoperationen führen; vor jedem weiteren Sendeschritt prüfen, laufenden Austausch nur begrenzt auslaufen lassen und keine neue Mutation nach Abbruch starten.
- [x] 6.5 Rot: Tests für Heartbeat-Timerende bei Erfolg/Fehler/Signal, unveränderte Gerätezeit, Portfreigabe und ausbleibende implizite Stop-/Disable-/Restore-Befehle schreiben und ausführen.
- [x] 6.6 Grün: Runner-Lifecycle mit maximal 2000 ms Schließfrist nach noch laufender Antwortdeadline vervollständigen; Ende ist kein mechanischer Stillstandsnachweis.
- [x] 6.7 Refactoring: Uhr-/Timer-/Abbruchabstraktion bereinigen; deterministische Unit- und plattformgeeignete Prozesssignaltests ohne reale Hardware erneut ausführen.

## 7. Paketgrenze, Dokumentation und Abnahme

- [x] 7.1 Rot: Isolierten Tarballtest um zweiten bin, operations, validate, simulierten Plan sowie unveränderte MCP-Initialisierung erweitern und erwarteten Fehler nachweisen.
- [x] 7.2 Grün: npm-bin und exakte Laufzeitdateiliste ergänzen; beide Einstiege ausschließlich mit Produktionsabhängigkeiten außerhalb des Quellbaums erfolgreich testen. Lockdatei nur bei tatsächlichem Abhängigkeits-/Metadatenbedarf aktualisieren.
- [x] 7.3 Beide READMEs und CLI-/Planreferenz mit Grammatik, Exitcodes, Zeitgrenzen, Einzelprozesszustand, managed-Einschränkung, Portkonflikten und Abbruchrisiken parallel aktualisieren.
- [x] 7.4 Rein lesenden Beispielplan sowie ausdrücklich als bewegend gekennzeichnetes Beispiel mit expliziter Vorbereitung, Enable und Nullpunkt erstellen; Beispiele nur hardwarefrei validieren, niemals automatisch ausführen.
- [x] 7.5 AGENTS.md und openspec/config.yaml gezielt um aktuellen Implementierungsstand und modusabhängige stdout-Regel präzisieren; stdio-only für MCP, konkrete Hardwarefreigaben und Veröffentlichungsverbot erhalten. Strukturprüfungen für Regeln, Links und Beispiele ausführen.
- [x] 7.6 npm ci, npm run typecheck, npm test, npm run build, npm run test:package, Katalogparität, strikte OpenSpec-Validierung und git diff --check ausführen und Ergebnisse dokumentieren.
- [x] 7.7 Akzeptanzbericht mit Rot–Grün–Refactor, Software-/Timinggrenzen und fehlender neuer Hardwareevidenz abschließen; optionale reale CLI-Prüfungen nur separat mit konkreter Nutzerfreigabe ausführen, nicht als Abschlussbedingung voraussetzen.
