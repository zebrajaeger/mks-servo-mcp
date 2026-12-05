## 1. Ausgangslage und Akzeptanzkriterien

- [x] 1.1 Vorhandene Dateien prüfen und den hardwarefreien Akzeptanzablauf für Installation, Typprüfung, MCP-Start und Paketierung festhalten; keine Anwendung der Folgechanges vorwegnehmen.
- [x] 1.2 Node.js 24, npm, striktes TypeScript/ESM und Vitest minimal bootstrappen, sodass Tests ausführbar werden; noch keinen fachlichen Server implementieren.

## 2. Paket und MCP-Grundgerüst nach TDD

- [x] 2.1 Rot: Test für seiteneffektfreien Modulimport und Initialisierung eines stdio-MCP-Servers ohne Motorwerkzeuge schreiben und erwarteten Fehler belegen.
- [x] 2.2 Grün: minimalen MCP-Server und CLI-Einstieg implementieren, der den Test erfüllt und keine Netzwerklistener öffnet.
- [x] 2.3 Rot: Tests für sauberes Prozessende, Diagnose ausschließlich auf stderr und eindeutige CLI-Fehler schreiben und ausführen.
- [x] 2.4 Grün: Shutdown, Fehlerausgabe und Hilfeverhalten ergänzen.
- [x] 2.5 Refactoring: CLI und Servererzeugung bei grünen Tests trennen; Typprüfung und Build ausführen.

## 3. Isolierte Paketprüfung nach TDD

- [x] 3.1 Rot: Test für npm-Tarballinhalt und isolierten Start des enthaltenen bin-Einstiegs schreiben; fehlende Laufzeitdateien/Metadaten als erwarteten Fehler belegen.
- [x] 3.2 Grün: package.json, Shebang, Buildausgabe, Paketdateigrenze und Lockdatei so ergänzen, dass der isolierte Pakettest ohne Entwicklungsabhängigkeiten gelingt.
- [x] 3.3 Refactoring: temporäre Paketinstallation zuverlässig aufräumen und Test über Windows, Linux und macOS portabel gestalten, ohne reale Ports zu öffnen.

## 4. Projektregeln und Dokumentation

- [x] 4.1 Deutsche AGENTS.md mit Red–Green–Refactor, englischen Code-/Toolnamen, deutscher Planung und ausdrücklicher Hardwarefreigabe anlegen; anhand der Spec akzeptanzprüfen.
- [x] 4.2 openspec/config.yaml mit deutschem Kontext sowie Proposal-/Design-/Spec-/Task-Regeln für Sprache, Abhängigkeiten, Tests und Hardwareannahmen ergänzen; über openspec instructions prüfen.
- [x] 4.3 Englische README.md und deutsche README_de.md parallel mit gegenseitigen Links, tatsächlichem Projektstatus, Paket-/MCP-Start, Entwicklungsbefehlen und Hardwaregrenzen erstellen.
- [x] 4.4 README-Inhalte auf fachliche Gleichwertigkeit und klare Trennung verfügbar/geplant prüfen; 12–24-V-Gerätespannung, separate Versorgung und ungeprüfte Firmware benennen.

## 5. CI und Abschluss

- [x] 5.1 CI für Node.js 24 auf Windows, Linux und macOS mit npm ci, Typprüfung, Standardtests, Build und Paket-Smoke-Test einrichten; Hardwaretests nicht ausführen.
- [x] 5.2 Gesamten hardwarefreien Akzeptanzablauf aus sauberer Installation ausführen; Paketinhalt auf PDFs, Agentenkonfiguration und temporäre Dateien prüfen.
- [x] 5.3 Paketnamen-/Lizenzentscheidung als noch notwendige Veröffentlichungsvoraussetzungen dokumentieren; keine Veröffentlichung auslösen.
- [x] 5.4 OpenSpec-Validierung und Abgleich beider Fähigkeiten durchführen; nur tatsächlich erfüllte Aufgaben abhaken.
