## Why

Agenten sollen einzelne mechanische Aufgaben wie „fahre diese Position an“ und „lies die aktuelle Position“ über standardisierte MCP-Werkzeuge ausführen können. Dafür werden die vorhandenen lesenden Treiberfunktionen um explizite Motorfreigabe, Koordinatenbezug, Positionierung und Stopp ergänzt, ohne bereits eine Prüfstands- oder Ablaufsteuerung einzuführen.

## What Changes

- Konfigurierte Geräte über stabile Aliase ansprechbar machen und lesende sowie schreibende MCP-Werkzeuge mit strukturierten Ergebnissen anbieten.
- Enable-Zustand explizit setzen und Position auch bei deaktiviertem Motor lesen können.
- Busmodus und einen sitzungsbezogenen logischen Nullpunkt ausdrücklich vorbereiten; keinen automatischen Moduswechsel oder physisches Homing beim Start ausführen.
- Absolute und relative Koordinatenfahrten mit Winkel in Grad, Geschwindigkeit und Geräte-Beschleunigungswert umsetzen.
- Befehlsannahme, beobachtete Zielerreichung, Grenzschalterstopp und unbekanntes Ausführungsergebnis unterscheiden; abbremsenden und unmittelbaren Stopp anbieten.
- Paketierte MCP-Ende-zu-Ende-Tests sowie eine ausdrücklich freizugebende Inbetriebnahme mit den zwei 42D vorsehen.

## Capabilities

### New Capabilities

- `mcp-geraeteschnittstelle`: Konfiguration, Werkzeugverträge, Geräteauswahl und maschinenlesbare Ergebnisse über stdio.
- `servo-basissteuerung`: Explizite Vorbereitung, Freigabe, Nullpunkt, Positionierung und Stopp mit nachvollziehbarer Ausführungssemantik.

### Modified Capabilities

Keine. Die Telemetrie und der Buszugriff aus dem vorausgesetzten Change werden verwendet und um neue Fähigkeiten ergänzt.

## Impact

Voraussetzungen sind `projektfundament` und `serielle-geraetekommunikation`. Betroffen sind MCP-Werkzeuge, öffentliche Konfiguration, Geräteoperationen, CLI, Pakettests und beide READMEs. Hardwareprüfungen müssen mit mechanisch geeignetem Aufbau bewusst gestartet werden.

Nicht enthalten sind HTTP/HTTPS, Messraster, Ablaufsteuerung, kontinuierliche Messdatenströme, synchrone Mehrmotorbewegungen, Modbus und ein Versprechen von 0,1° absoluter Genauigkeit. Anwendungsspezifische Winkel-, Geschwindigkeits- und Stromgrenzen bleiben außerhalb der Gerätebasis. Es gibt keinen universellen Abschalt- oder Haltezustand für alle Prüfaufbauten.
