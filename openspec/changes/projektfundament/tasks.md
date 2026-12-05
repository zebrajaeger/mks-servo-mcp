## 1. Ausgangslage und Akzeptanzkriterien

- [ ] 1.1 Vorhandene Dateien prüfen und den hardwarefreien Akzeptanzablauf für Installation, Typprüfung, MCP-Start und Paketierung festhalten; keine Anwendung der Folgechanges vorwegnehmen.
- [ ] 1.2 Node.js 24, npm, striktes TypeScript/ESM und Vitest minimal bootstrappen, sodass Tests ausführbar werden; noch keinen fachlichen Server implementieren.

## 2. Paket und MCP-Grundgerüst nach TDD

- [ ] 2.1 Rot: Test für seiteneffektfreien Modulimport und Initialisierung eines stdio-MCP-Servers ohne Motorwerkzeuge schreiben und erwarteten Fehler belegen.
- [ ] 2.2 Grün: minimalen MCP-Server und CLI-Einstieg implementieren, der den Test erfüllt und keine Netzwerklistener öffnet.
- [ ] 2.3 Rot: Tests für sauberes Prozessende, Diagnose ausschließlich auf stderr und eindeutige CLI-Fehler schreiben und ausführen.
- [ ] 2.4 Grün: Shutdown, Fehlerausgabe und Hilfeverhalten ergänzen.
- [ ] 2.5 Refactoring: CLI und Servererzeugung bei grünen Tests trennen; Typprüfung und Build ausführen.

## 3. Isolierte Paketprüfung nach TDD

- [ ] 3.1 Rot: Test für npm-Tarballinhalt und isolierten Start des enthaltenen bin-Einstiegs schreiben; fehlende Laufzeitdateien/Metadaten als erwarteten Fehler belegen.
- [ ] 3.2 Grün: package.json, Shebang, Buildausgabe, Paketdateigrenze und Lockdatei so ergänzen, dass der isolierte Pakettest ohne Entwicklungsabhängigkeiten gelingt.
- [ ] 3.3 Refactoring: temporäre Paketinstallation zuverlässig aufräumen und Test über Windows, Linux und macOS portabel gestalten, ohne reale Ports zu öffnen.

## 4. Projektregeln und Dokumentation

- [ ] 4.1 Deutsche AGENTS.md mit Red–Green–Refactor, englischen Code-/Toolnamen, deutscher Planung und ausdrücklicher Hardwarefreigabe anlegen; anhand der Spec akzeptanzprüfen.
- [ ] 4.2 openspec/config.yaml mit deutschem Kontext sowie Proposal-/Design-/Spec-/Task-Regeln für Sprache, Abhängigkeiten, Tests und Hardwareannahmen ergänzen; über openspec instructions prüfen.
- [ ] 4.3 Englische README.md und deutsche README_de.md parallel mit gegenseitigen Links, tatsächlichem Projektstatus, Paket-/MCP-Start, Entwicklungsbefehlen und Hardwaregrenzen erstellen.
- [ ] 4.4 README-Inhalte auf fachliche Gleichwertigkeit und klare Trennung verfügbar/geplant prüfen; 12–24-V-Gerätespannung, separate Versorgung und ungeprüfte Firmware benennen.

## 5. CI und Abschluss

- [ ] 5.1 CI für Node.js 24 auf Windows, Linux und macOS mit npm ci, Typprüfung, Standardtests, Build und Paket-Smoke-Test einrichten; Hardwaretests nicht ausführen.
- [ ] 5.2 Gesamten hardwarefreien Akzeptanzablauf aus sauberer Installation ausführen; Paketinhalt auf PDFs, Agentenkonfiguration und temporäre Dateien prüfen.
- [ ] 5.3 Paketnamen-/Lizenzentscheidung als noch notwendige Veröffentlichungsvoraussetzungen dokumentieren; keine Veröffentlichung auslösen.
- [ ] 5.4 OpenSpec-Validierung und Abgleich beider Fähigkeiten durchführen; nur tatsächlich erfüllte Aufgaben abhaken.
