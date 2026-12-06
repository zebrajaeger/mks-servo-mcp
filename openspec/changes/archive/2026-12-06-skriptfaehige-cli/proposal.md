## Why

Die vorhandenen 24 MCP-Werkzeuge erfordern für mehrstufige Abläufe einzelne Agentenaufrufe und deren Koordination. Eine zusätzliche skriptfähige CLI soll Shellskripte und lokal vorab definierte Abläufe ermöglichen, damit wiederholte Agenten-Roundtrips bei zeitkritischeren Aufgaben entfallen, ohne harte Echtzeit oder zusätzliche Motorsicherheit zu behaupten.

## What Changes

- Den bestehenden Einstieg `mks-servo-mcp` für stdio-MCP kompatibel erhalten und einen separaten Einstieg `mks-servo` für direkte Geräteoperationen ergänzen.
- Alle vorhandenen Operationen über denselben typisierten, seiteneffektfrei erzeugten Anwendungskern für MCP und CLI zugänglich machen; keine zweite Protokollimplementierung und kein Raw-Command-Zugang.
- Einzelaufrufe mit JSON-Argumenten, versioniertem JSON-Ergebnis, stabilen Exitcodes und Diagnose ausschließlich nach stderr bereitstellen.
- Einen endlichen JSON-Ablauf in einem Prozess ausführen: vollständige Vorabvalidierung, gemeinsame Gerätesitzung, sequenzielle Operationen, explizite Wartezeiten, monotone Zeitmessung und optionaler maximal zulässiger Startverzug. Vorbereiten, Nullpunkt und Heartbeat bleiben so innerhalb derselben Sitzung nutzbar.
- Abläufe vor Ausführung ohne Hardware prüfen können; Fehler stoppen weitere Schritte. Kein automatischer Retry, Rollback, Stopp, Disable oder Resume.
- Beide READMEs, CLI-/Ablaufreferenz, Beispiele, Agentenregeln und OpenSpec-Kontext um die getrennten Ausgabe-/Laufzeitmodi aktualisieren; Standardtests und Pakettests hardwarefrei erweitern.

Nicht enthalten: harte Echtzeit, atomare Mehrmotorbewegung, parallele Ablaufzweige, Schleifen, bedingte Verzweigungen, Einbetten beliebigen JavaScripts, neue Motorbefehle, zusätzlicher Netzwerktransport oder Zusammenarbeit mit einem gleichzeitig portbesitzenden MCP-Prozess. Shellskripte sind bereits über Einzelaufrufe nutzbar; zustandsabhängige Sequenzen gehören in den Ablaufmodus.

## Capabilities

### New Capabilities

- `direkte-kommandozeile`: Direkte Einzeloperationen mit gemeinsamem Operationsvertrag, JSON-Ausgabe, stabilen Exitcodes und kompatiblem separatem MCP-Einstieg.
- `lokale-ablaufausfuehrung`: Endliche, vorab validierte JSON-Abläufe mit einer Sitzung, Zeitbudgets, Ergebnisjournal und expliziter Abbruchsemantik.

### Modified Capabilities

- `paket-laufzeit`: Zweiten npm-bin-Einstieg paketieren und die stdout-Trennung ausdrücklich nach MCP- und direktem CLI-Modus unterscheiden; Seiteneffektfreiheit und stdio-only für MCP bleiben erhalten.

## Impact

Voraussetzung ist der archivierte Softwareabschluss von `erweiterte-geraetekontrolle` einschließlich seiner Vorgänger. Genutzt werden bestehende Geräte-, Bus-, Parameter-, Diagnose- und Wartungsfähigkeiten; deren fachliche Voraussetzungen und Hardwaregrenzen bleiben unverändert. Betroffen sind `src/cli.ts`, ein neuer seiteneffektfreier Anwendungskern und CLI-/Ablaufmodule, `src/mcp/server.ts`, npm-bin-/Paketgrenze, Tests, Dokumentation, `AGENTS.md` und `openspec/config.yaml`. Die alten Kontextangaben zum reinen Projektfundament werden in diesem Change gezielt an den tatsächlich implementierten Stand angepasst.

Node.js >=24, striktes TypeScript/ESM und vorhandene SDK-/Zod-Abhängigkeiten bleiben; keine neue Laufzeitabhängigkeit vorgesehen, Lockdatei nur bei tatsächlichem Bedarf ändern. Kein Publish. Reale Gerätezugriffe oder Bewegungen benötigen weiterhin konkrete separate Freigaben; frühere COM11-Läufe autorisieren keine zukünftigen CLI-Hardwaretests. Ein 42D ist teilweise geprüft, zweiter Motor und 57D ungeprüft; Firmware nur Displayangabe v1.0.9, nicht per Versionsabfrage verifiziert.
