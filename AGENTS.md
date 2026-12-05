# Projektregeln

## Sprache und Umfang

- Planung, OpenSpec-Fachtexte und Zusammenarbeit erfolgen auf Deutsch.
- Codebezeichner, Dateinamen für Code und MCP-Toolnamen sind Englisch.
- `README.md` ist Englisch, `README_de.md` Deutsch. Bei fachlichen Änderungen
  beide parallel aktualisieren und gegenseitige Links erhalten.
- Verfügbares und Geplantes ausdrücklich trennen. Dieses Fundament bietet nur
  MCP über stdio, noch keine Motorwerkzeuge oder serielle Kommunikation.
- OpenSpec-Marker wie `Requirement`, `Scenario`, `SHALL`, `WHEN` und `THEN`
  bleiben für CLI-Kompatibilität erhalten; Titel und Fachtexte sind Deutsch.

## Red–Green–Refactor

1. Vor Verhaltensänderungen einen gezielten Test schreiben und ausführen.
   Den erwarteten fachlichen Fehler nachvollziehbar festhalten.
2. Die kleinste passende Implementierung ergänzen und den Test grün machen.
3. Erst bei grünen Tests refaktorieren und die Gates erneut ausführen.

Aufgabenlisten zeigen Rot, Grün und Refactoring getrennt. Dokumentations- und
Konfigurationsänderungen brauchen passende Struktur-/Akzeptanzprüfungen statt
künstlicher Verhaltenstests. Nur nachweislich erledigte Aufgaben abhaken.

## Technik und Qualitätsgates

- Node.js ab 24, npm mit versionierter `package-lock.json`, striktes TypeScript,
  ESM und offizielles MCP-SDK verwenden. Abhängigkeiten auf Kompatibilität prüfen.
- CLI in `src/cli.ts`, seiteneffektfreie Servererzeugung in `src/mcp/` halten.
  Bibliotheksimporte dürfen weder Prozesse starten noch Ports öffnen.
- Nur stdio als MCP-Transport. Kein HTTP-/HTTPS-Listener. stdout enthält nur
  MCP; ausdrückliche Hilfe ist ausgenommen. Diagnose ausschließlich nach stderr.
- Gates: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run test:package`. Standardtests und CI bleiben vollständig hardwarefrei.
- Paketgrenze explizit halten: keine Hersteller-PDFs, Agentenkonfiguration,
  Testdateien, Quelltexte oder temporären Dateien im Tarball.
- Kleine, fokussierte Änderungen; fremde Änderungen, `.opencode/` und
  Herstellerunterlagen nicht überschreiben oder entfernen.

## Hardware und Veröffentlichung

- Reale Portzugriffe, Geräteänderungen oder Motorbewegungen benötigen vorab
  ausdrückliche Nutzerfreigabe für die konkrete Aktion. Ein allgemeiner
  Implementierungs-/Testauftrag ist keine Hardwarefreigabe.
- Hardwaretests nur separat aufrufen und nach ausdrücklicher Freigabe ausführen,
  niemals über Standardtests oder CI. Derzeit gibt es keine Hardwaretestsuite.
- Hardwareannahmen kennzeichnen: zunächst zwei MKS Servo 42D am ZK-U485,
  später 57D. 12–24 V mit separater Versorgung; Firmware unbekannt/ungeprüft.
  Softwareportabilität beweist keine Treiber- oder Hardwarefunktion.
- Nicht veröffentlichen. Paketname und Lizenz sind vor einer separaten,
  ausdrücklich freigegebenen Veröffentlichung zu entscheiden und zu prüfen.
- Explizite Change-Abhängigkeiten beachten: `projektfundament` vor
  `serielle-geraetekommunikation`, danach `mcp-basissteuerung`, danach
  `erweiterte-geraetekontrolle`. Folgechanges nicht vorwegnehmen.
