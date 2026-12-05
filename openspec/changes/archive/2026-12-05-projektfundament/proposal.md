## Why

Für reproduzierbare mechanische Versuche sollen Agenten MKS Servo 42D und später 57D lokal über einen per `npx` startbaren MCP-Server bedienen können. Ein testgetriebenes TypeScript-Fundament mit verbindlichen deutschen Projektregeln und zweisprachiger Dokumentation schafft dafür die Grundlage, bevor reale Motoren angesteuert werden.

## What Changes

- Ein öffentlich veröffentlichbares Node.js-/TypeScript-Paket mit CLI-Einstieg, Build, Typprüfung und automatisierten Tests vorbereiten.
- Einen minimalen, über stdio erreichbaren MCP-Server ohne Motorfunktionen sowie einen hardwarefreien Paketstarttest bereitstellen; keinen HTTP-/HTTPS-Server einführen.
- `AGENTS.md` auf Deutsch und zwei inhaltlich parallele READMEs anlegen: `README.md` auf Englisch und `README_de.md` auf Deutsch.
- `openspec/config.yaml` um deutschen Projektkontext und Regeln für deutschsprachige Artefakte, TDD, Hardwaretests und Change-Abhängigkeiten ergänzen.
- Red–Green–Refactor, reproduzierbare Paketierung und CI als Entwicklungsvertrag etablieren.

## Capabilities

### New Capabilities

- `paket-laufzeit`: Lokal ausführbares npm-Paket mit MCP-/stdio-Einstieg und überprüfter Paketierung.
- `entwicklungsvertrag`: Sprachkonventionen, parallele Dokumentation, OpenSpec-Regeln und testgetriebene Qualitätssicherung.

### Modified Capabilities

Keine; `openspec/specs/` enthält noch keine bestehenden Fähigkeiten.

## Impact

Betroffen sind zukünftig `package.json`, TypeScript-/Testkonfiguration, CLI und Servereinstieg, CI, `.gitignore`, `AGENTS.md`, beide READMEs und `openspec/config.yaml`. Als Laufzeitabhängigkeiten werden das offizielle TypeScript-MCP-SDK und geeignete Schemawerkzeuge benötigt; serielle Abhängigkeiten folgen erst im nächsten Change.

Dieser Change ist Voraussetzung für `serielle-geraetekommunikation`, danach `mcp-basissteuerung` und schließlich `erweiterte-geraetekontrolle`. Das Anlegen dieser Planungsartefakte implementiert das Fundament noch nicht. Veröffentlichung, Gerätekommunikation, Motorbewegungen und anwendungsspezifische Prüfabläufe sind keine Bestandteile dieses Changes.
