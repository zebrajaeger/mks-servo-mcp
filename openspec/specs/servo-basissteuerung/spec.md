# servo-basissteuerung Specification

## Purpose
TBD - created by archiving change mcp-basissteuerung. Update Purpose after archive.
## Requirements
### Requirement: Explizite Vorbereitung des Busbetriebs

`prepare_device` SHALL einen ausdrücklich gewählten Busmodus setzen, Antworten aktivieren und aktive Meldungen deaktivieren. Es SHALL Schritte und Teilergebnisse offenlegen und SHALL keine Enable-, Strom-, Nullpunkt- oder Schutzbefehle senden. Es SHALL Enable vor und nach erfolgreicher Vorbereitung lesen und Änderungen offenlegen; der physische Enable-Zustand kann sich durch den Moduswechsel ändern und SHALL nicht als unverändert garantiert werden. Verändernde Basisoperationen SHALL einen bestätigten Buszustand verlangen, statt still selbst umzuschalten.

#### Scenario: Gerät noch im Pulsmodus
- **WHEN** eine Fahrt ohne bestätigte Vorbereitung angefordert wird
- **THEN** wird ein Vorbedingungsfehler ohne Bewegungsbefehl zurückgegeben und auf die explizite Vorbereitung verwiesen.

#### Scenario: Vorbereitung scheitert teilweise
- **WHEN** die Modusänderung gelingt, die Antwortkonfiguration aber fehlschlägt
- **THEN** enthält das Ergebnis die bereits erfolgte Änderung und das Gerät wird nicht als vollständig vorbereitet markiert.

### Requirement: Freigabe getrennt von Positionierung

`set_enabled` SHALL `0xF3` explizit setzen und nach Möglichkeit über `0x3A` überprüfen. Positionierwerkzeuge SHALL nicht automatisch aktivieren. `get_position` SHALL bei deaktiviertem Motor nutzbar bleiben; Deaktivieren SHALL nicht als vollständige mechanische Entkopplung bezeichnet werden.

#### Scenario: Fahrt bei deaktiviertem Motor
- **WHEN** der Motor nachweislich deaktiviert ist und eine Fahrt angefordert wird
- **THEN** meldet das Werkzeug die fehlende Freigabe, ohne automatisch zu aktivieren oder eine Fahrt zu senden.

### Requirement: Bestätigter logischer Nullpunkt

`set_zero` SHALL `confirm: true` verlangen, `0x92` senden und den anschließenden Koordinatenwert prüfen. Absolute Fahrten SHALL eine gültige Referenz dieser Sitzung verlangen. Neustart, Wiederverbindung und bekannte resetartige Wartung SHALL den Bezug entwerten. Logisches Nullen SHALL nicht mit physischem Homing verwechselt werden.

#### Scenario: Absolute Fahrt ohne Nullpunkt
- **WHEN** nach einer neuen Verbindung eine absolute Position angefordert wird, ohne dass der Nullpunkt bestätigt wurde
- **THEN** erfolgt kein Bewegungsbefehl und das Ergebnis erklärt die notwendige Nullpunktsetzung.

#### Scenario: Wiederverbindung entwertet den Bezug
- **WHEN** ein zuvor referenziertes Gerät nach Kommunikationsfehler neu verbunden wird
- **THEN** wird sein Referenzstatus unbekannt und eine neue absolute Fahrt verlangt erneute Referenzierung.

### Requirement: Definierte Winkelumrechnung und technische Grenzen

Absolute und relative Fahrten SHALL Koordinaten mit 16384 Schritten pro Umdrehung verwenden. Grad SHALL zur nächsten Ganzzahl, bei Halbwerten vom Nullpunkt weg, gerundet werden. Ergebnisse SHALL angeforderten und kodierten Winkel sowie Quantisierungsabweichung enthalten. Nicht endliche Werte, int32-Überläufe und ungültige Geschwindigkeits-/Beschleunigungscodes SHALL vor dem Senden abgelehnt werden; anwendungsspezifische Winkelgrenzen SHALL nicht fest einprogrammiert werden.

#### Scenario: Mehr als eine Umdrehung
- **WHEN** eine zulässige absolute Fahrt auf 720 Grad angefordert wird
- **THEN** wird die Koordinate 32768 verwendet und nicht auf null Grad normalisiert.

#### Scenario: Nicht exakt repräsentierbarer Winkel
- **WHEN** 0,1 Grad als Koordinate angefordert werden
- **THEN** werden 5 Encoderinkremente kodiert und ungefähr 0,10986328125 Grad samt Quantisierungsabweichung ausgewiesen, ohne 0,1° absolute Genauigkeit zu versprechen.

#### Scenario: Positionsfeld läuft über
- **WHEN** die Umrechnung außerhalb signed int32 liegt
- **THEN** wird kein Bewegungsrahmen gesendet und ein Bereichsfehler zurückgegeben.

### Requirement: Annahme und Zielbeobachtung

Fahrten SHALL standardmäßig nach bestätigter Geräteannahme als `accepted` zurückkehren. Optionales Warten SHALL eine positive endliche Deadline und nichtnegative Toleranz verlangen und `completed` nur bei beobachtetem Stillstand mit Istposition innerhalb der Toleranz melden. Andere Geräte und Stopp SHALL während der Beobachtung bedienbar bleiben.

#### Scenario: Angenommen, aber noch nicht angekommen
- **WHEN** das Gerät den Start bestätigt und keine Warteoption gewählt wurde
- **THEN** lautet das Ergebnis `accepted` und enthält keine behauptete Zielerreichung.

#### Scenario: Stillstand außerhalb der Toleranz
- **WHEN** die Zielbeobachtung Stillstand, aber einen Winkel außerhalb der verlangten Toleranz feststellt
- **THEN** wird kein erfolgreicher Abschluss gemeldet; Ergebnis oder spätester Timeout enthält die beobachtete Abweichung.

#### Scenario: Neue Fahrt ersetzt ein beobachtetes Ziel
- **WHEN** während einer Zielbeobachtung eine neue Fahrt für dasselbe Gerät angenommen wird
- **THEN** endet die alte Beobachtung als abgelöst und kann nicht durch die neue Fahrt fälschlich erfolgreich werden.

### Requirement: Expliziter und nicht echtzeitfähiger Stopp

`stop` SHALL einen ausdrücklich gewählten abbremsenden oder unmittelbaren Modus anbieten, den Enable-Zustand nicht implizit ändern und noch nicht gesendeten gewöhnlichen Anfragen vorgezogen werden. Die Funktion SHALL als Busbefehl mit begrenzter Erreichbarkeit und mit Herstellerwarnung zum unmittelbaren Stopp über 1000 RPM dokumentiert werden, nicht als Hardware-Not-Aus.

#### Scenario: Stopp bei belegtem Bus
- **WHEN** ein Stopp angefordert wird, während eine Anfrage auf Antwort wartet und normale Anfragen noch nicht gesendet sind
- **THEN** wird der Stopp nach Abschluss der offenen Anfrage vor den normalen wartenden Anfragen gesendet, sofern der Bus noch synchronisiert ist.

#### Scenario: Stopp bei desynchronisiertem Bus
- **WHEN** nach einem Timeout keine bestätigte Buskommunikation möglich ist
- **THEN** behauptet das Werkzeug weder gesendeten noch erfolgreichen Stopp und weist auf den unbekannten mechanischen Zustand hin.

