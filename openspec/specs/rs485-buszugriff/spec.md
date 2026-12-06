# rs485-buszugriff Specification

## Purpose
TBD - created by archiving change serielle-geraetekommunikation. Update Purpose after archive.
## Requirements
### Requirement: Expliziter serieller Bus

Der Treiber SHALL Portpfad, positive unterstützte Baudrate, 8N1 und konfigurierte Einzeladressen 1 bis 255 verwenden. Er SHALL doppelte Port-/Adresszuordnungen ablehnen, keinen Broadcast auslösen und Ports ohne implizite Gerätekonfiguration öffnen und schließen können.

#### Scenario: Zwei konfigurierte Motoren
- **WHEN** zwei Geräte mit unterschiedlichen Adressen denselben Port verwenden
- **THEN** teilen sie eine Businstanz und Antworten bleiben dem richtigen Gerät zugeordnet.

#### Scenario: Doppelte Zuordnung
- **WHEN** zwei Aliase denselben Port und dieselbe Adresse erhalten
- **THEN** scheitert die Konfiguration vor dem Portzugriff mit einem eindeutigen Fehler.

### Requirement: Herstellerrahmen und Prüfsumme

Der Treiber SHALL FA-/FB-Rahmen, Big-Endian-Nutzdaten und die additive 8-Bit-Prüfsumme gemäß RS485-Handbuch V1.0.9 S. 26 kodieren und prüfen. Telegramme SHALL zusammenhängend geschrieben werden; ein Modbus-CRC16 SHALL nicht an ihre Stelle treten.

#### Scenario: Dokumentierter Prüfsummenvektor
- **WHEN** die im Handbuch angegebene Nutzfolge `FA 01 80 00` kodiert wird
- **THEN** ist das vollständige Telegramm `FA 01 80 00 7B`, ohne dass dieser Codec-Test einen realen Kalibrierbefehl sendet.

### Requirement: Inkrementeller und begrenzter Empfang

Der Parser SHALL fragmentierte und zusammenhängende Telegramme verarbeiten, fehlerhafte Rahmen erkennen und sich nach Rauschen resynchronisieren. Empfangspuffer und Ereignisablage SHALL begrenzt sein. Nur eine Antwort mit passender Adresse, Befehl, Länge, Prüfsumme und Antwortklasse SHALL eine Anfrage erfüllen.

#### Scenario: Fragmentierung und Rauschen
- **WHEN** eine Antwort in mehreren Fragmenten mit vorausgehendem Rauschen eintrifft
- **THEN** wird genau eine gültige Antwort dekodiert und der Puffer wächst nicht unbegrenzt.

#### Scenario: Fremde oder aktive Meldung
- **WHEN** vor der erwarteten Antwort eine aktive Meldung oder die Antwort einer anderen Adresse eintrifft
- **THEN** erfüllt sie die Anfrage nicht und verlängert deren Deadline nicht.

### Requirement: Serialisierung und endliche Deadlines

Pro Port SHALL höchstens eine Anfrage auf Antwort warten. Unabhängige Ports SHALL unabhängig fortschreiten können. Portfehler, Prüfsummen-/Rahmenfehler und Antwort-Timeouts SHALL als unterscheidbare Ursachen zugänglich sein; keine Anfrage SHALL unbegrenzt hängen.

#### Scenario: Gleichzeitige Geräteabfragen
- **WHEN** zwei Abfragen auf demselben Port gleichzeitig angefordert werden
- **THEN** wird die zweite erst nach dem Abschluss der ersten gesendet und erhält ihre eigene Deadline.

### Requirement: Keine verdeckte Wiederholung oder falsche Antwortzuordnung

Der Treiber SHALL gesendete Telegramme nicht automatisch wiederholen. Nach einem Timeout SHALL er den Bus bis zu einer ausdrücklichen Recovery sperren und verspätete Daten aus dem alten Parserzustand verwerfen. Recovery SHALL begrenzt enden oder fehlschlagen; die fehlende Transaktionskennung SHALL als Protokollgrenze dokumentiert sein.

#### Scenario: Verspätete Antwort nach Timeout
- **WHEN** eine Anfrage abläuft und ihre Antwort später eintrifft
- **THEN** wird kein zweites Telegramm automatisch gesendet und die Antwort erfüllt keine nachfolgende Anfrage aus derselben Verbindung.

#### Scenario: Wiederverbindung nach Fehler
- **WHEN** eine ausdrückliche Recovery erfolgreich den Port neu öffnet und den Empfangszustand bereinigt
- **THEN** können neue Abfragen stattfinden; schlägt Recovery fehl, bleibt der Bus als nicht bereit gekennzeichnet.

