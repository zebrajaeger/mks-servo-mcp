## 1. Voraussetzungen und Testumgebung

- [ ] 1.1 Abschluss von projektfundament prüfen und dessen Konventionen übernehmen; die Hardware nur als ungeprüft inventarisieren.
- [ ] 1.2 Dokumentierte Rahmen/Antwortformate mit Seitenangaben als Test-Fixtures erfassen; Drehrichtungswiderspruch und unbekannte Firmware festhalten.
- [ ] 1.3 Rot: Vertragstests für austauschbaren Transport, kontrollierten Empfang, Öffnen/Schließen und simulierte Zeit schreiben und fehlschlagen lassen.
- [ ] 1.4 Grün: In-Memory-Transport und Simulationswerkzeuge implementieren; danach bei grünen Tests aufräumen.

## 2. Telegrammcodec und Parser nach TDD

- [ ] 2.1 Rot: goldene Tests für FA/FB, additive Prüfsumme, Big Endian, int48-Vorzeichen und Grenzwerte schreiben; erwartete Fehler belegen.
- [ ] 2.2 Grün: reine Codec-Funktionen implementieren, ohne Hardwarezugriff oder Modbus-Verwechslung.
- [ ] 2.3 Rot: Tests für Fragmentierung, mehrere Rahmen, Rauschen, falsche Prüfsumme/Länge/Adresse, aktive Meldungen und begrenzte Puffer schreiben.
- [ ] 2.4 Grün: inkrementellen Parser und Antwortklassifikation implementieren; anschließend Codec/Parser bei grünen Tests refaktorieren.

## 3. Buskoordination und realer Transport nach TDD

- [ ] 3.1 Rot: Tests für eine offene Anfrage je Port, unabhängige Ports, doppelte Zuordnungen und Portfehler schreiben und ausführen.
- [ ] 3.2 Grün: Buswarteschlange, Konfigurationsprüfung und serialport-Adapter mit zusammenhängendem Schreiben implementieren.
- [ ] 3.3 Rot: Tests für Deadline, keine automatische Wiederholung, verspätete Antwort, desynchronisierten Bus und begrenzte Recovery schreiben.
- [ ] 3.4 Grün: Fehlerzustände und ausdrückliche Wiederverbindung implementieren; unmögliche perfekte Korrelation ohne Transaktionsnummer dokumentieren.
- [ ] 3.5 Refactoring: Ereignisablage, Ressourcenfreigabe und Fehlerursachen bei grünen Tests vereinheitlichen; sicherstellen, dass Standardtests keine realen Ports verwenden.

## 4. Lesende Geräteoperationen nach TDD

- [ ] 4.1 Rot: Tests für 0x31-Positionen einschließlich negativer Werte/Mehrfachumdrehungen, Gradumrechnung und verlustfreies JSON schreiben.
- [ ] 4.2 Grün: kumulative Positionsabfrage mit Rohwert, Empfangszeit und Gerätekoordinatenbezug implementieren.
- [ ] 4.3 Rot: Tests für Enable, Betriebszustand, Moduslesen, Nicht-Unterstützt-Antwort und bekannte/unbekannte Versionskennungen schreiben.
- [ ] 4.4 Grün: Zustands-/Modus-/Versionsabfragen implementieren; unbekannte Werte ohne erfundene Interpretation erhalten.
- [ ] 4.5 Refactoring: Geräteabfragen vereinheitlichen und Test belegen, dass lesende Aufrufe keine Konfigurations-, Enable- oder Bewegungsrahmen erzeugen.

## 5. Dokumentation und bewusst freigegebene Hardwareprüfung

- [ ] 5.1 Beide READMEs um ZK-U485, Portzugriff, 38400/8N1 als Ausgangswert, getrennte Stromversorgung, eindeutige Adressen und Grenzen der Erkennung ergänzen.
- [ ] 5.2 Separaten ausschließlich lesenden Hardwaretest mit Portwahl und expliziter Freigabe erstellen; Standardtests und CI dürfen ihn nicht starten.
- [ ] 5.3 Mit Nutzerfreigabe zunächst einen, dann zwei eindeutig adressierte 42D lesend prüfen; Firmware, Rohkoordinaten und beobachtete Drehrichtung dokumentieren. Ohne Hardwarefreigabe bleibt diese Aufgabe offen, statt Erfolg zu behaupten.
- [ ] 5.4 Alle hardwarefreien Gates und OpenSpec-Validierung ausführen; simulierte Evidenz von Hardwareevidenz und ungeprüfter 57D-Unterstützung unterscheiden.
