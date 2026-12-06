## 1. Voraussetzungen und öffentliche Verträge

- [x] 1.1 projektfundament und serielle-geraetekommunikation als abgeschlossen prüfen; Istzustand der Treiber-/Firmwareevidenz lesen.
- [x] 1.2 Rot: Tests für JSON-Konfiguration, eindeutige Aliase/Buszuordnungen, leere Konfiguration und hardwarefreies list_devices schreiben und ausführen.
- [x] 1.3 Grün: Konfigurationsschema, bedarfsgerechtes Portöffnen und Geräteauflistung implementieren; anschließend bei grünen Tests refaktorieren.

## 2. Vorbereitung, Freigabe und Nullpunkt nach TDD

- [x] 2.1 Rot: Tests für explizite Busvorbereitung, Antwortstrategie, Rücklesen und teilweise fehlgeschlagene Vorbereitung schreiben.
- [x] 2.2 Grün: prepare_device ohne Enable-, Strom-, Schutz- oder Nullpunktänderung implementieren und Teilergebnisse bereitstellen.
- [x] 2.3 Rot: Tests für explizites Enable/Disable, fehlende Freigabe vor Fahrt und unveränderte Positionslesbarkeit im deaktivierten Zustand schreiben.
- [x] 2.4 Grün: Freigabeoperation und Vorbedingungsprüfung implementieren.
- [x] 2.5 Rot: Tests für bestätigtes set_zero, Nachlesen, fehlende Referenz und Entwertung nach Wiederverbindung/Neustart schreiben.
- [x] 2.6 Grün: sitzungsbezogene Referenzgeneration implementieren; danach Zustandsverwaltung bei grünen Tests aufräumen.

## 3. Fahrten und Zielbeobachtung nach TDD

- [x] 3.1 Rot: Umrechnungstests für 0,1°, negative Halbwerte, mehrere Umdrehungen, int32-Grenzen, NaN/Infinity sowie Geschwindigkeits-/Beschleunigungsbereiche schreiben.
- [x] 3.2 Grün: quantisierte Koordinatenumrechnung und Eingabeprüfung mit angefordertem/kodiertem Winkel implementieren.
- [x] 3.3 Rot: Telegramm-/Ergebnistests für absolute und relative Fahrt, Annahme, Ablehnung, Grenzstopp und Antwortverlust schreiben.
- [x] 3.4 Grün: 0xF5-/0xF4-Operationen mit ehrlicher accepted-/unknown-Semantik und ohne versteckte Wiederholung implementieren.
- [x] 3.5 Rot: Tests für optionales Warten, Stillstand außerhalb Toleranz, Deadline, Clientabbruch, ersetzte Fahrt und nebenläufigen Zugriff auf anderes Gerät schreiben.
- [x] 3.6 Grün: begrenzte, nicht blockierende Zielbeobachtung mit Operations-ID implementieren; danach Fahrt-/Pollinglogik bei grünen Tests refaktorieren.

## 4. Stopp und Abbruchsemantik nach TDD

- [x] 4.1 Rot: Tests für abbremsenden/unmittelbaren Stopp, Priorität vor ungesendeten Anfragen, desynchronisierten Bus und unveränderten Enable-Zustand schreiben.
- [x] 4.2 Grün: Stoppramen und Warteschlangenpriorität implementieren, ohne einen laufenden Half-Duplex-Austausch vorzeitig zu überlagern.
- [x] 4.3 Rot: Tests belegen, dass Serverstart/-ende und Abbruch einer Zielbeobachtung keine unbestellten Motor- oder Schutzbefehle senden.
- [x] 4.4 Grün/Refactoring: Lifecycle und Fehlerpfade an den expliziten Auftrag binden; Warnung zum unmittelbaren Stopp über 1000 RPM dokumentieren.

## 5. MCP-Werkzeuge und Paket-Ende-zu-Ende nach TDD

- [x] 5.1 Rot: MCP-Vertragstests für alle elf Basiswerkzeuge, geprüfte Schemas, unbekannte Geräte und strukturierte Fehler schreiben.
- [x] 5.2 Grün: Werkzeuge registrieren und auf Geräte-/Busoperationen abbilden; keine Netzwerktransporte hinzufügen.
- [x] 5.3 Rot: Paket-Ende-zu-Ende-Test mit MCP-Client und injizierter simulierter Gegenstelle schreiben; echte Ports im Test ausschließen.
- [x] 5.4 Grün: gepackten CLI-Pfad und Fehlerisolierung zwischen Bussen prüfen; Testinjektion ohne öffentlich aktivierbaren versteckten Simulationsmodus ermöglichen.
- [x] 5.5 Refactoring: Toolbeschreibungen, Ergebnistypen und Gerätefehler bei grünen Unit-/Integrations-/Pakettests konsistent machen.

## 6. Dokumentation und Inbetriebnahme

- [x] 6.1 Beide READMEs um reale Konfigurationsbeispiele, vollständige Basiswerkzeuge, Gerätevorbereitung, logischen Nullpunkt und Annahme-vs-Abschluss ergänzen.
- [x] 6.2 Weiterlauf bei Abbruch/Prozessende, Grenzen der Stoppfunktion, unbekannte absolute Genauigkeit und Modell-/Firmwarestand in beiden Sprachen erklären.
- [x] 6.3 Separaten Hardware-Akzeptanztest für freigegebene kleine Bewegungen, Position nach Stillstand, Stopp, Disable und manuelles Verdrehen im deaktivierten Zustand erstellen.
- [ ] 6.4 Nach ausdrücklicher Nutzerfreigabe den Test einzeln und mit zwei 42D ausführen; Firmware, Aufbau und Positionierbeobachtungen ohne unbewiesene Genauigkeitszusage protokollieren.
  Teilweise real abgeschlossen: freigegebener +5°-/5-RPM-Test auf COM11/Adresse 1,
  Vorbereitung, explizites Disable vor exakt bestätigtem Nullpunkt, Enable,
  Zielbeobachtung, Stopp und Disable erfolgreich. Nach nutzerseitigem manuellem
  Verdrehen Position verändert und Enable=0 lesend bestätigt. Nutzer bestätigt:
  Uhrzeigersinn vom Wellenende gesehen verringert Rohwert an diesem Gerät.
  Ein-Motor-Abnahme dokumentiert; zweiter Motor bleibt zurückgestellt.
  Nutzer bestätigt ausdrücklich die Verschiebung des Zwei-Motor-Tests. Dieser
  Teil bleibt offen und ist keine Voraussetzung für weitere hardwarefreie Arbeit;
  vollständige Zwei-Geräte-Hardwarevalidierung wird nicht behauptet.
- [x] 6.5 Hardwarefreie Qualitätsgates und OpenSpec-Validierung ausführen; offene Hardwareprüfungen nicht als erledigt markieren.
