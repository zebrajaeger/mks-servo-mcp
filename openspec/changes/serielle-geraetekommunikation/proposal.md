## Why

Eine verlässliche Agentenschnittstelle braucht einen unabhängig von MCP testbaren Gerätetreiber, der Telegramme korrekt verarbeitet und zwei Motoren am selben RS485-Bus auseinanderhält. Unvollständige Antworten oder ein verlorenes Telegramm dürfen weder falsche Positionswerte noch unbemerkte Wiederholungen von Geräteaktionen verursachen.

## What Changes

- Seriellen Transport mit expliziter Port-/Baudratenkonfiguration und austauschbarer simulierten Gegenstelle einführen.
- Das herstellerspezifische RS485-Protokoll aus dem Handbuch V1.0.9 implementieren: Rahmen, additive 8-Bit-Prüfsumme, Big Endian und befehlsspezifische Antwortlängen.
- Gemeinsamen Buszugriff für konfigurierte Geräteadressen serialisieren und aktive Gerätemeldungen von angeforderten Antworten unterscheiden.
- Lesenden Zugriff auf kumulative Encoderposition, Enable-Zustand, Betriebszustand, Betriebsmodus und Firmwareinformationen bereitstellen.
- Kommunikationsfehler, nicht unterstützte Funktionen und unbekannte Geräteinformationen strukturiert darstellen; Simulator und Hardwaretests klar trennen.

## Capabilities

### New Capabilities

- `rs485-buszugriff`: Serieller Transport, Telegrammverarbeitung, Adressierung, Warteschlange und Fehlerbehandlung.
- `servo-telemetrie`: Typisierte Positions-, Zustands-, Modus- und Versionsabfragen ohne unbeabsichtigte Geräteänderung.

### Modified Capabilities

Keine. Der Change ergänzt die im vorausgesetzten Change eingeführten Fähigkeiten, ohne deren Anforderungen zu verändern.

## Impact

Voraussetzung ist `projektfundament`. Hinzu kommen Transport-, Protokoll- und Gerätebibliothek sowie eine serielle Node.js-Abhängigkeit, voraussichtlich `serialport`, und hardwarefreie Test-Fixtures. Ausgangshardware sind zwei MKS Servo 42D, ein ZK-U485 und eine getrennte 12-/20-V-Versorgung über USB-PD-Trigger.

Keine Motorbewegungen, automatischen Konfigurationsschreibvorgänge, Bus-Broadcasts, Modbus-RTU-Unterstützung, Telemetrieabonnements oder MCP-Motorwerkzeuge in diesem Change. Der Transport wird für spätere Schreibbefehle ausgelegt; deren Funktion wird erst in Folgechanges freigegeben. 57D-Kompatibilität wird dokumentiert, aber ohne reale Prüfung nicht als nachgewiesen beworben.
