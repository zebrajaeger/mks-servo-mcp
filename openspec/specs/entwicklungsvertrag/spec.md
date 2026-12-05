# Entwicklungsvertrag

## Purpose

Verbindliche Sprach-, Dokumentations-, Test- und Sicherheitsregeln für die Entwicklung des lokalen MCP-Servers festlegen.

## Requirements

### Requirement: Deutsche Projektregeln und parallele READMEs

Das Repository SHALL eine deutschsprachige `AGENTS.md`, eine englische `README.md` und eine deutsche `README_de.md` enthalten. Beide READMEs SHALL einander verlinken und dieselben fachlichen Informationen zum tatsächlich verfügbaren Funktionsumfang enthalten. Codebezeichner und MCP-Toolnamen SHALL Englisch verwenden.

#### Scenario: Dokumentation des ersten Projektstands
- **WHEN** das Projektfundament abgeschlossen ist
- **THEN** erklären beide READMEs Paketstart, MCP-Einbindung, Entwicklungsbefehle, Hardwarekontext und Grenzen konsistent und stellen geplante Motorfunktionen nicht als implementiert dar.

### Requirement: Deutscher OpenSpec-Kontext

`openspec/config.yaml` SHALL die deutsche Projektsprache, TypeScript/Node.js, stdio-only, Hardwarekontext und TDD festhalten. Artefaktregeln SHALL deutsche Fachtexte, explizite Change-Abhängigkeiten, testbare Szenarien und hardwarefreie Standardtests verlangen; notwendige OpenSpec-Strukturmarker SHALL CLI-kompatibel bleiben.

#### Scenario: Anleitung für einen Folgechange
- **WHEN** `openspec instructions` für ein Folgeartefakt aufgerufen wird
- **THEN** enthält die Anleitung den deutschen Projektkontext und die zum Artefakttyp passenden Entwicklungsregeln.

### Requirement: Tests vor Implementierung

Verhaltensänderungen SHALL durch einen zuvor ausgeführten, aus dem erwarteten fachlichen Grund fehlschlagenden Test begonnen werden. Erst danach SHALL implementiert und anschließend bei grünen Tests refaktoriert werden. Aufgabenlisten SHALL diese Reihenfolge sichtbar machen; für reine Dokumentationsänderungen SHALL eine passende Akzeptanzprüfung definiert werden.

#### Scenario: Neues Protokollverhalten
- **WHEN** später eine weitere Geräteoperation umgesetzt wird
- **THEN** wird erst ihr erwartetes Verhalten als fehlschlagender Test belegt, danach implementiert und schließlich bei unverändert grünen Tests aufgeräumt.

### Requirement: Hardwarefreie Qualitätsgates

Standardtests und CI SHALL keine reale Hardware öffnen oder bewegen. CI SHALL unter Windows, Linux und macOS mit Node.js 24 Installation aus Lockdatei, Typprüfung, Tests, Build und Paket-Smoke-Test durchführen. Hardwaretests SHALL einen gesonderten Aufruf und eine ausdrückliche Freigabe verlangen.

#### Scenario: Testlauf ohne angeschlossenen Adapter
- **WHEN** `npm ci`, Typprüfung, Standardtests, Build und Pakettest ohne ZK-U485 laufen
- **THEN** können alle Gates erfolgreich sein, ohne Portzugriffe oder übersprungene fachliche Standardtests wegen fehlender Hardware.

#### Scenario: Keine implizite Hardwarefreigabe
- **WHEN** nur der normale Testbefehl oder die CI ausgeführt wird
- **THEN** wird keine Hardwaretestsuite gestartet, auch wenn am Rechner Motoren angeschlossen sind.
