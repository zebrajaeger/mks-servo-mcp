# Projektregeln

## Sprache und Umfang

- Planung, OpenSpec-Fachtexte und Zusammenarbeit erfolgen auf Deutsch.
- Codebezeichner, Dateinamen für Code und MCP-Toolnamen sind Englisch.
- `README.md` ist Englisch, `README_de.md` Deutsch. Bei fachlichen Änderungen
  beide parallel aktualisieren und gegenseitige Links erhalten.
- Verfügbares und Geplantes ausdrücklich trennen. Verfügbar sind serielle
  Geräteoperationen über stdio-MCP und die direkte CLI mit endlichen JSON-Abläufen.
  Softwareumfang nicht mit vollständiger Hardware-/Firmwarevalidierung gleichsetzen.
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
- MCP-Einstieg in `src/cli.ts`, direkten Einstieg in `src/direct-cli.ts`,
  seiteneffektfreie Logik in `src/cli/`, gemeinsamen Operationskern in
  `src/application/` und Servererzeugung in `src/mcp/` halten.
  Bibliotheksimporte dürfen weder Prozesse starten noch Ports öffnen.
- Nur stdio als MCP-Transport. Kein HTTP-/HTTPS-Listener. Im MCP-Modus enthält
  stdout nur MCP; im direkten CLI-Modus genau ein JSON-Ergebnis oder ausdrückliche
  Hilfe. Diagnose ausschließlich nach stderr. Keine parallelen Portbesitzer.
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
  niemals über Standardtests oder CI. Separate manuelle Profile und Hardware-
  Skripte ersetzen keine konkrete Freigabe. Beispiele niemals automatisch real ausführen.
- Hardwareannahmen kennzeichnen: zunächst zwei MKS Servo 42D am ZK-U485,
  später 57D. 12–24 V mit separater Versorgung; Firmware unbekannt/ungeprüft.
  Softwareportabilität beweist keine Treiber- oder Hardwarefunktion.
- CLI-Pläne verringern Agenten-Roundtrips, garantieren keine harte Echtzeit.
  Frist/Signal beendet Beobachtung und Folgeaktionen, nicht mechanische Bewegung.
  Kein impliziter Stopp/Disable/Restore oder Wiederanlauf. managed-Heartbeat nur
  im gemeinsamen Ablaufprozess, nicht als kurzlebiger Einzelaufruf.
- Nicht veröffentlichen. Paketname und Lizenz sind vor einer separaten,
  ausdrücklich freigegebenen Veröffentlichung zu entscheiden und zu prüfen.
- Explizite Change-Abhängigkeiten beachten: `projektfundament` vor
  `serielle-geraetekommunikation`, danach `mcp-basissteuerung`, danach
  `erweiterte-geraetekontrolle`. Folgechanges nicht vorwegnehmen.
