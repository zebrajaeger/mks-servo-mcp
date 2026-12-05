## Context

Voraussetzung ist das angewendete `projektfundament`. Die mitgelieferten Handbücher V1.0.9 beschreiben zwei verschiedene Protokolle über dieselbe RS485-Verbindung. Die verfügbare Hardware besteht aus zwei 42D mit unbekannter Firmware, einem ZK-U485 und separater Versorgung über USB-PD-Trigger. Beide Geräte können ab Werk dieselbe Adresse 1 besitzen; der Treiber kann kollidierende Antworten nicht zuverlässig auflösen.

## Goals / Non-Goals

**Ziele:** testbarer herstellerspezifischer Treiber, korrekte Positionen und Zustände, geordneter Mehrgerätebetrieb, nachvollziehbare Kommunikationsfehler.

**Nicht-Ziele:** Modbus, automatische schreibende Inbetriebnahme, Bus-Scanning/Broadcasts, Bewegungen oder automatische Telemetrieabonnements. 57D wird strukturell berücksichtigt, aber nicht ohne Nachweis als hardwarevalidiert bezeichnet.

## Decisions

### Schichten statt MCP-gekoppelter Serialzugriffe

`transport` kapselt Öffnen/Schließen, binäres Schreiben, Lesen und Fehlerereignisse. Ein austauschbares Interface ermöglicht eine deterministische In-Memory-Gegenstelle und später `serialport` als reale Implementierung. `protocol` kennt ausschließlich Bytes, Befehlsbeschreibungen und Antwortklassen. `device` bietet typisierte Geräteabfragen. MCP bleibt im dritten Change als Adapter darüber.

### Explizite Verbindung

Portpfad, Baudrate und Geräteadressen werden explizit konfiguriert; 38400 Baud, 8N1 ist der dokumentierte Ausgangswert, keine automatische Zusicherung. Ein Telegramm wird zusammenhängend geschrieben. Pro physischem Port existiert eine Businstanz mit genau einer offenen Anfrage. Mehrere Portinstanzen können unabhängig arbeiten. Doppelte Port-/Adresszuordnungen werden vor dem Öffnen abgewiesen. Ein zweiter Prozess erhält beim belegten Port einen klaren Fehler statt konkurrierenden Buszugriff.

Die Software erkennt keine Spannung und handelt kein USB-PD aus. Treiberinstallation, ausreichende Stromversorgung, A/B-Polarität, Bezugspotenzial und passende Terminierung sind dokumentierte Hardwarevoraussetzungen. Die zwei Motoren müssen zunächst einzeln auf eindeutige Adressen eingestellt werden; in dieser Stufe über das Gerätemenü.

### Protokoll und Parser

Quelle: RS485-Handbuch S. 26. Anfragen beginnen mit `FA`, Antworten mit `FB`; Nutzdaten sind Big Endian. Das im Handbuch teilweise „CRC“ genannte Feld ist eine additive Prüfsumme über alle vorherigen Bytes modulo 256, kein CRC16. Modbus-Rahmen werden nicht als dieses Protokoll interpretiert.

Der Parser arbeitet inkrementell auf beliebig fragmentierten Daten und kennt befehlsspezifische Antwortlängen. Er prüft Rahmen, Prüfsumme, Adresse und Befehl, verwirft Rauschen und resynchronisiert. Er muss bereits jetzt neben angeforderten Antworten auch spätere Bewegungs-/Statusereignisse unterscheiden können. Nur passende Antworttypen erfüllen eine offene Anfrage. Ein fremdes Telegramm setzt deren Deadline nicht zurück. Empfangspuffer und Ereignisablage sind begrenzt.

### Timeouts und fehlende Transaktionskennungen

Jede Anfrage besitzt eine endliche Deadline und endet als Erfolg oder typisierter Fehler. Es gibt keine automatische Wiederholung gesendeter Befehle, auch nicht versteckt in der Transportbibliothek. Nach Timeout wird der Bus desynchronisiert markiert; verspätete Daten werden nicht einer nächsten gleichartigen Anfrage zugeschlagen. Ein ausdrücklicher Wiederverbindungs-/Recovery-Schritt schließt den Port, verwirft Parserzustand und wartet auf eine begrenzte Ruhephase. Da das Protokoll keine Transaktionsnummern hat, bleiben extrem verspätete identische Antworten grundsätzlich nicht zweifelsfrei korrelierbar; diese Grenze wird dokumentiert, nicht durch erfundene IDs verdeckt.

### Lesende Operationen

- `0x31`: kumulativer Encoder als vorzeichenbehafteter 48-Bit-Wert; BigInt intern oder sichere Number nach expliziter Bereichsprüfung, verlustfreie Dezimalzeichenfolge im öffentlichen JSON.
- `0x3A`: Enable-Zustand; `0xF1`: Betriebszustand; `0x40`: Kalibrierstatus, Hardwarekennung und Firmware-Rohdaten.
- `0x00` mit Parameter `0x82`: Arbeitsmodus lesen. Eine dokumentierte „nicht lesbar“-Antwort ist kein gültiger Moduswert und wird als nicht unterstützt behandelt.
- Winkel = Rohwert × 360 / 16384, ohne Modulo-Normalisierung. Zeitpunkt bezeichnet den lokalen Empfang, nicht eine präzise Gerätezeit.

Das Vorzeichen entspricht zunächst explizit dem Rohkoordinatensystem des Geräts; keine unbestätigte Behauptung „positiv ist CW“. Das Handbuch widerspricht sich bei der Drehrichtung (S. 28). Rohdaten bleiben deshalb zugänglich, und ein Hardwaretest dokumentiert die tatsächlich beobachtete Richtung.

## Risks / Trade-offs

- Prüfsumme und Geräteadresse bieten keine Authentisierung. Der physische Bus ist eine lokale Vertrauensgrenze.
- Unbekannte Firmware wird nicht auf V1.0.9 umgedeutet; Rohversionsdaten und unbekannte Modellkennungen bleiben erhalten.
- Fehlende Antwort kann auch aus ausgeschalteten Antworten, falschem Modus, falscher Baudrate oder falscher Verdrahtung entstehen. Ein Timeout allein beweist kein defektes Gerät.
- Aktive Meldungen können auf Half-Duplex-Bussen kollidieren. Empfangslogik behandelt sie; ein zuverlässiger Mehrgeräteaufbau benötigt eine ausdrücklich konfigurierte Antwortstrategie. Das wird im nächsten Change vorbereitet, nicht still beim Lesen geändert.

## Einführung und Validierung

Zuerst goldenes Byte-Fixture aus dem Handbuch und Fehlerszenarien, danach Transport und Geräteabfragen implementieren. Hardwaretests laufen nur mit dediziertem Port und Freigabe, jeweils zunächst mit einem Motor; dann mit zwei eindeutig adressierten Geräten. Sie lesen nur. Abweichungen zwischen Simulator und Hardware werden als Evidenz dokumentiert und führen zu angepassten Tests vor Treiberänderungen.
