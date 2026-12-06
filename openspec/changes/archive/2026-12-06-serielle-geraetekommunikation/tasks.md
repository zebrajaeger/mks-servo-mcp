## 1. Voraussetzungen und Testumgebung

- [x] 1.1 Abschluss von projektfundament prüfen und dessen Konventionen übernehmen; die Hardware nur als ungeprüft inventarisieren.
- [x] 1.2 Dokumentierte Rahmen/Antwortformate mit Seitenangaben als Test-Fixtures erfassen; Drehrichtungswiderspruch und unbekannte Firmware festhalten.
- [x] 1.3 Rot: Vertragstests für austauschbaren Transport, kontrollierten Empfang, Öffnen/Schließen und simulierte Zeit schreiben und fehlschlagen lassen.
- [x] 1.4 Grün: In-Memory-Transport und Simulationswerkzeuge implementieren; danach bei grünen Tests aufräumen.

## 2. Telegrammcodec und Parser nach TDD

- [x] 2.1 Rot: goldene Tests für FA/FB, additive Prüfsumme, Big Endian, int48-Vorzeichen und Grenzwerte schreiben; erwartete Fehler belegen.
- [x] 2.2 Grün: reine Codec-Funktionen implementieren, ohne Hardwarezugriff oder Modbus-Verwechslung.
- [x] 2.3 Rot: Tests für Fragmentierung, mehrere Rahmen, Rauschen, falsche Prüfsumme/Länge/Adresse, aktive Meldungen und begrenzte Puffer schreiben.
- [x] 2.4 Grün: inkrementellen Parser und Antwortklassifikation implementieren; anschließend Codec/Parser bei grünen Tests refaktorieren.

## 3. Buskoordination und realer Transport nach TDD

- [x] 3.1 Rot: Tests für eine offene Anfrage je Port, unabhängige Ports, doppelte Zuordnungen und Portfehler schreiben und ausführen.
- [x] 3.2 Grün: Buswarteschlange, Konfigurationsprüfung und serialport-Adapter mit zusammenhängendem Schreiben implementieren.
- [x] 3.3 Rot: Tests für Deadline, keine automatische Wiederholung, verspätete Antwort, desynchronisierten Bus und begrenzte Recovery schreiben.
- [x] 3.4 Grün: Fehlerzustände und ausdrückliche Wiederverbindung implementieren; unmögliche perfekte Korrelation ohne Transaktionsnummer dokumentieren.
- [x] 3.5 Refactoring: Ereignisablage, Ressourcenfreigabe und Fehlerursachen bei grünen Tests vereinheitlichen; sicherstellen, dass Standardtests keine realen Ports verwenden.

## 4. Lesende Geräteoperationen nach TDD

- [x] 4.1 Rot: Tests für 0x31-Positionen einschließlich negativer Werte/Mehrfachumdrehungen, Gradumrechnung und verlustfreies JSON schreiben.
- [x] 4.2 Grün: kumulative Positionsabfrage mit Rohwert, Empfangszeit und Gerätekoordinatenbezug implementieren.
- [x] 4.3 Rot: Tests für Enable, Betriebszustand, Moduslesen, Nicht-Unterstützt-Antwort und bekannte/unbekannte Versionskennungen schreiben.
- [x] 4.4 Grün: Zustands-/Modus-/Versionsabfragen implementieren; unbekannte Werte ohne erfundene Interpretation erhalten.
- [x] 4.5 Refactoring: Geräteabfragen vereinheitlichen und Test belegen, dass lesende Aufrufe keine Konfigurations-, Enable- oder Bewegungsrahmen erzeugen.

## 5. Dokumentation und bewusst freigegebene Hardwareprüfung

- [x] 5.1 Beide READMEs um ZK-U485, Portzugriff, 38400/8N1 als Ausgangswert, getrennte Stromversorgung, eindeutige Adressen und Grenzen der Erkennung ergänzen.
- [x] 5.2 Separaten ausschließlich lesenden Hardwaretest mit Portwahl und expliziter Freigabe erstellen; Standardtests und CI dürfen ihn nicht starten.
- [ ] 5.3 Mit Nutzerfreigabe zunächst einen, dann zwei eindeutig adressierte 42D lesend prüfen; Firmware, Rohkoordinaten und beobachtete Drehrichtung dokumentieren. Ohne Hardwarefreigabe bleibt diese Aufgabe offen, statt Erfolg zu behaupten.

  Teilstand: Ein 42D auf COM11/Adresse 1 antwortet auf Position, Enable, Modus und
  Zustand. Displayversion v1.0.9 nutzerseitig beobachtet; `0x40` ohne Antwort.
  Drehrichtung ungeprüft. Zweiter Motor ausdrücklich auf Nutzerwunsch zurückgestellt,
  da nicht angeschlossen. Kein vollständiger Hardwareabschluss behauptet.
- [x] 5.4 Alle hardwarefreien Gates und OpenSpec-Validierung ausführen; simulierte Evidenz von Hardwareevidenz und ungeprüfter 57D-Unterstützung unterscheiden.

## 6. Nachbesserung nach erstem Hardwarekontakt

- [x] 6.1 Rot: Diagnoseverhalten bei Einzel-Timeout und Recoveryfehler hardwarefrei testen und fehlende Implementierung belegen.
- [x] 6.2 Grün: Einzelresultate erhalten, Version zuletzt lesen, explizite begrenzte Recovery nur vor anderen Abfragen; keine Wiederholung oder erfundene Version.
- [x] 6.3 Refactoring: Diagnosesequenz vom Hardware-Einstieg trennen und Ressourcenfreigabe sowie Paketgrenze bei grünen Tests prüfen.
- [x] 6.4 Alle Gates erneut ausführen und verbleibende Hardwaregrenzen dokumentieren.
