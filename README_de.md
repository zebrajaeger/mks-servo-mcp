# MKS Servo MCP

[English documentation](README.md)

## Projektstatus

Dies ist ein hardwarefreies Projektfundament, noch keine Motorsteuerung. Verfügbar:
ein lokaler MCP-Server **ausschließlich über stdio**, MCP-Initialisierung, sauberes
Beenden bei stdin-EOF oder Beendigungssignalen, `--help` und eindeutige Fehler bei
nicht unterstützten CLI-Argumenten. Es gibt **keine Motorwerkzeuge**, seriellen
Verbindungen oder HTTP-/HTTPS-Listener. Diagnose geht nach stderr; stdout bleibt
MCP vorbehalten (außer ausdrücklich angeforderter Hilfe). Der Import der
Serverfabrik startet keinen Prozess und öffnet keinen Port.

Geplant, nicht implementiert: serielle Gerätekommunikation, Telemetrie,
Basissteuerung und erweiterte Gerätekonfiguration. Die Planung liegt in
`openspec/changes/`.

## Voraussetzungen und lokaler Paketstart

Erforderlich sind Node.js **ab 24**, npm und Windows, Linux oder macOS. Zum Starten
und Testen des Fundaments sind weder Adapter noch Hardwarekonfiguration nötig.

Das Paket ist **nicht veröffentlicht**. `mks-servo-mcp` ist der vorläufige lokale
Paket- und Programmname, kein auf Verfügbarkeit geprüfter npm-Name. Im Checkout:

```sh
npm ci
npm run build
node dist/cli.js --help
node dist/cli.js
```

Der letzte Befehl wartet auf MCP-Eingaben auf stdin; es ist keine interaktive
Shell. Das tatsächliche Paket lässt sich lokal ohne Veröffentlichung prüfen:

```sh
npm pack
npm exec --yes --package=./mks-servo-mcp-0.1.0.tgz -- mks-servo-mcp --help
```

Der Tarball enthält gebautes JavaScript, Metadaten und beide READMEs, aber keine
TypeScript-Quellen, Tests, Hersteller-PDFs oder lokale Agentenkonfiguration.
Nutzer benötigen weder Compiler noch Entwicklungsabhängigkeiten. Ein
Registry-basierter `npx`-Aufruf ist erst nach separat freigegebener Veröffentlichung möglich.

## MCP-Client-Konfiguration

Für einen Client mit dem verbreiteten `mcpServers`-Format den Beispielpfad durch
den **absoluten Pfad** zum gebauten Checkout ersetzen (Windows-JSON-Pfade benötigen
maskierte Backslashes oder Schrägstriche). Andere Clients können andere Formate nutzen.

```json
{
  "mcpServers": {
    "mks-servo": {
      "command": "node",
      "args": ["/absolute/path/to/MKS-Servo-mcp/dist/cli.js"]
    }
  }
}
```

Der Client verwaltet den Kindprozess und kommuniziert über stdin/stdout. Der
Server meldet derzeit keine Tool-Fähigkeit; es gibt keine aufrufbaren Motoraktionen.

## Hardwarekontext und Grenzen

Geplant sind zunächst zwei **MKS Servo 42D** über **ZK-U485**; **57D** soll später
folgen. Nichts davon wurde durch dieses Fundament hardwarevalidiert. Die
Geräteversorgung beträgt **12–24 V** über eine **separate Stromversorgung**;
USB/RS485 ist keine Motorstromquelle. Vor realer Inbetriebnahme Herstellerangaben,
Verdrahtung und genaue Gerätegrenzwerte prüfen. Die Geräte-Firmware ist
**unbekannt und ungeprüft**.

Hardwarevalidierung ist zunächst unter Windows geplant. Die Software zielt auf
Windows, Linux und macOS; CI validiert weder Adaptertreiber noch Verdrahtung,
Firmware oder Bewegung. Ohne ausdrückliche Nutzerfreigabe für die konkrete Aktion
darf kein realer Port geöffnet und kein Motor bewegt werden. Hardwaretests erfordern
einen gesonderten Aufruf und Freigabe; es existiert noch keine Hardwaretestsuite,
und Standardtests sowie CI führen keine aus.

## Entwicklung und Tests

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:package
```

`npm test` führt hardwarefreie Unit- und stdio-Prozessintegrationstests aus und
baut dafür auch die CLI. `test:package` baut und packt, prüft die exakte Dateigrenze,
installiert außerhalb des Quellbaums ausschließlich Laufzeitabhängigkeiten und
initialisiert den gepackten bin-Einstieg per MCP-Client. Temporäre Dateien werden
auch bei Fehlern aufgeräumt. Die Installation benötigt Zugriff auf die konfigurierte
npm-Registry. Kein Test öffnet reale Netzwerklistener oder serielle Ports. Die CI
führt diese Gates mit Node.js 24 unter Windows, Linux und macOS aus; ein lokaler
Lauf allein belegt nicht den Erfolg aller drei Plattformen.

Red–Green–Refactor verwenden: vor jeder Verhaltensimplementierung einen erwarteten
Testfehler belegen und anschließend bei grünen Tests refaktorieren. Codebezeichner
und Toolnamen sind Englisch; Projektplanung, OpenSpec-Artefakte und `AGENTS.md`
sind Deutsch. Beide READMEs fachlich gleichwertig halten. Akzeptanz und TDD-Nachweise:
`doc/akzeptanz-projektfundament.md`.

## Veröffentlichungsvoraussetzungen

Kein Build, Test oder CI-Job veröffentlicht das Paket. `private: true` verhindert
versehentliche Veröffentlichung; `UNLICENSED` hält die ausstehende Lizenzentscheidung
fest und erteilt keine Lizenz. Vor öffentlicher Veröffentlichung: npm-Namen
entscheiden und prüfen, Lizenz samt Rechteprüfung wählen und beilegen, Tarballinhalt
prüfen und Veröffentlichung ausdrücklich freigeben. Hersteller-PDFs bleiben bis
zur Klärung ihrer Weiterverbreitungsrechte ausgeschlossen. Firmwareverifikation
bleibt Voraussetzung für Hardwareaussagen, nicht für den Betrieb dieses Softwarefundaments.
