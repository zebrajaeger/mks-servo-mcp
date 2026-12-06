## Context

Dieser Change setzt `projektfundament` und `serielle-geraetekommunikation` voraus. Er stellt einzelne Agentenaufgaben bereit, nicht deren zeitkritische Verkettung. Die erste Hardware sind zwei 42D. 0,1° ist ein Erprobungsziel, keine garantierte mechanische Genauigkeit.

Quellen sind insbesondere RS485-Handbuch V1.0.9 S. 36 (Busmodi), S. 42 (Antwortstrategie), S. 63 (Nullpunkt), S. 75 (Enable/Stopp), S. 87–90 (Koordinatenfahrten). Die absolute Fahrt `0xF5` verlangt laut S. 90 eine vorherige Nullpunktsetzung. Die Koordinaten beziehen sich auf `0x31`, nicht auf die konfigurierbare Pulsunterteilung.

## Goals / Non-Goals

**Ziele:** explizite Gerätevorbereitung, Freigabe und Nullpunktsetzung; direkte Positionierbefehle und Positionsabfragen; transparente Antwort-/Abbruchsemantik; kein implizites Bewegen oder Umkonfigurieren.

**Nicht-Ziele:** projektspezifische mechanische Grenzen, Sicherheitssteuerung, Messabläufe, kontinuierliches Streaming, synchrone Achsen oder HTTP/HTTPS. Eine Software-Stoppfunktion ist kein unabhängiger Hardware-Not-Aus.

## Decisions

### Konfiguration und Geräteidentität

Die CLI akzeptiert `--config <Datei>`. Das JSON enthält benannte Busse mit Port, Baudrate und Antworttimeout sowie benannte Geräte mit Bus-ID, Adresse und optional erwarteter Modellkennung. Eine schematisch geprüfte Beispielkonfiguration wird dokumentiert. Aliase sind eindeutig, Adresse 0 ist keine Einzeladresse. `list_devices` liefert nur konfigurierte Geräte, keinen aktiven Bus-Scan. Ports werden bedarfsgerecht geöffnet, nicht beim bloßen Start.

Ungültige Gesamtkonfiguration beendet den Prozess mit Diagnose auf `stderr` und einem Fehlercode. Einzelne unerreichbare Geräte führen dagegen zu Werkzeugfehlern, nicht zum Absturz des gesamten Servers. Ohne Konfiguration bleiben Initialisierung und leere Geräteauflistung möglich.

### Werkzeugvertrag

Englische Toolnamen und Schemas, deutsche Projektdokumentation. Der erste Werkzeugumfang ist abschließend:

| Werkzeug | Eingaben zusätzlich zu `device` | Bedeutung |
| --- | --- | --- |
| `list_devices` | keine Geräteauswahl | Konfigurierte Geräte ohne Hardwarezugriff |
| `get_device_info` | keine | Version, Hardwarekennung und Kalibrierstatus |
| `get_status` | keine | Enable, Betriebszustand, Modus und Referenzstatus |
| `get_position` | keine | Rohkoordinate, Grad, Empfangszeit und Referenzstatus |
| `prepare_device` | `mode`: `SR_OPEN`, `SR_CLOSE` oder `SR_vFOC` | Explizit Busmodus und Antworten an/aktive Meldungen aus setzen und rücklesen |
| `set_enabled` | `enabled`: Boolean | Motorfreigabe ohne weitere Fahrt |
| `set_zero` | `confirm`: true | Aktuelle Wellenposition mit `0x92` zum Nullpunkt machen |
| `move_absolute` | `positionDegrees`, `speedRpm`, `acceleration`, optional `wait` | Absolute Koordinatenfahrt `0xF5` |
| `move_relative` | `deltaDegrees`, `speedRpm`, `acceleration`, optional `wait` | Relative Koordinatenfahrt `0xF4` |
| `stop` | `mode`: `decelerate` oder `immediate`, bei Abbremsen `acceleration` | Bewegungsstopp ohne implizites Disable |
| `reconnect_bus` | `bus` statt `device` | Explizite Recovery nach Kommunikationsfehler |

`wait` ist standardmäßig nicht aktiviert; es kann `{ timeoutMs, toleranceDegrees }` enthalten. Geschwindigkeit ist ausdrücklich anzugeben und für eine echte Fahrt 1 bis 3000 RPM; Beschleunigung ist der dokumentierte Gerätecode 0 bis 255 und wird nicht als physikalisch kalibrierte Winkelbeschleunigung ausgegeben. `decelerate` verlangt Beschleunigungscode 1 bis 255. Zahlen müssen endlich sein. Geräte-/Firmwaregrenzen werden geprüft, keine universellen mechanischen Winkelgrenzen eingeführt.

`prepare_device` ist der einzige implizit mehrere Konfigurationsschreibvorgänge zusammenfassende Basisaufruf. Er benennt jeden geplanten und ausgeführten Schritt, verändert weder Enable, Strom, Nullpunkt noch Schutzparameter und behauptet keine atomare Transaktion. Der Server stellt bei späteren Tools keine Betriebsart stillschweigend um. Eine nicht lesbare oder unbestätigte Vorbereitung führt zu einem klaren Vorbedingungsfehler für Schreiboperationen; lesende Abfragen bleiben nutzbar.

Hardwarekorrektur nach Nutzerfreigabe: „verändert weder Enable“ bezeichnet ausschließlich
das Verbot eines Enable-Schreibbefehls durch Vorbereitung, nicht eine Garantie des
physischen Enable-Zustands bei Moduswechsel. Enable wird vorher/nachher gelesen
und eine Änderung ausgewiesen. Das ausdrücklich freigegebene Akzeptanzskript
deaktiviert nach Vorbereitung gezielt und bestätigt Disable vor dem Nullsetzen.
Die Nullprüfung bleibt exakt; Abweichung wird mit Rohwert gemeldet, ohne Referenz.

### Nullpunkt und Winkel

`set_zero` sendet nach expliziter Bestätigung `0x92`, liest danach `0x31` und legt eine Referenzgeneration für diese Verbindung an. Es ist kein physisches Homing und löst keine gewollte Bewegung aus. Absolute Fahrten werden ohne diesen bestätigten Sitzungsbezug abgelehnt; der Fehler verweist auf `set_zero`, statt ungefragt zu nullen. Nach Serverneustart, Wiederverbindung, bekanntem Gerätereset oder unklarem Wartungsergebnis wird die Referenz ungültig. Eine unbemerkte externe Stromunterbrechung kann das Protokoll nicht immer beweisen; diese Grenze ist dokumentiert.

Grad werden mit 16384/360 in ganzzahlige Koordinaten umgerechnet, zur nächsten Ganzzahl gerundet, bei exakter Hälfte vom Nullpunkt weg. Ergebnis enthält angeforderten Winkel, kodierten Rohwert, tatsächlich repräsentierbaren Winkel und Quantisierungsabweichung. Keine Modulo-360-Kürzung. Bewegungsfelder sind signed int32, auch wenn der gelesene Encoder int48 ist; Überläufe werden vor dem Senden abgelehnt. Positiv bezeichnet die Gerätekoordinaten, bis die Hardwarekonvention nachgewiesen ist.

### Annahme ist nicht Zielerreichung

Ohne `wait` endet der Aufruf nach Geräteannahme mit `accepted`. Mit `wait` wird anschließend auf Betriebszustand und Istposition gepollt; `completed` gilt nur bei beobachtetem Stillstand und Abweichung innerhalb der verlangten Toleranz. Polling hält die Buswarteschlange nicht für die gesamte Fahrt besetzt. Jeder Poll ist eine normale kurze Anfrage, sodass andere Geräte und Stopp erreichbar bleiben. Hardware-Endmeldungen allein beweisen keine projektspezifische Winkelgenauigkeit.

Ergebnisse unterscheiden `accepted`, `completed`, `limit_reached`, `rejected` und `unknown`. Strukturierte Fehler enthalten Ursache, Gerät/Bus, Operation, `executionState` und vorhandene Messwerte. Für MCP werden Fehler mit `isError` und strukturiertem Inhalt gemeldet; fehlende Antwort wird nie als Erfolg ausgegeben. Eine Fahrt ohne positive Annahmeantwort nach dem Senden hat unbekannten Ausführungszustand und wird nicht automatisch wiederholt.

### Stopp, Abbruch und konkurrierende Aufrufe

Abbremsen verwendet zum bekannten Koordinatenmodus passende Stoppramen mit Geschwindigkeit und Koordinate null. Unmittelbarer Stopp verwendet `0xF7`; der Hersteller warnt vor unmittelbarem Stopp oberhalb 1000 RPM. Das ist eine dokumentierte Warnung, keine erfundene globale Drehzahlgrenze. Ein Stopp kommt vor noch nicht gesendete normale Anfragen, unterbricht aber keine bereits übertragene Half-Duplex-Anfrage; er kann daher nicht als hart echtzeitfähig gelten.

Gleichzeitige verändernde Aufrufe pro Gerät werden geordnet ausgeführt. Eine neue Fahrt darf eine laufende Zielbeobachtung nicht fälschlich als Erfolg des alten Ziels abschließen: sie beendet die alte Beobachtung als abgelöst; Referenzgeneration und Operations-ID trennen die Ergebnisse. Lesen und Stopp bleiben möglich.

MCP-Abbruch oder Wait-Timeout beendet die Beobachtung, nicht automatisch die mechanische Bewegung. Serverende schließt Ports bestmöglich, sendet aber ohne projektspezifische Vereinbarung weder Disable noch Stopp. Das Ergebnis und beide READMEs weisen auf diese Semantik hin. Ein bereits im Gerät gesetzter Heartbeat bleibt unangetastet und kann unabhängig stoppen; verwaltete Heartbeat-Funktion folgt im vierten Change.

## Risks / Trade-offs

- 0,1° entspricht nur wenigen Encoderinkrementen. Die reale absolute Genauigkeit bleibt Gegenstand einer separaten Messung.
- Zwei Standardadressen 1 am selben Bus müssen zunächst einzeln umadressiert werden. Kein automatischer Scan oder schreibender Konfliktlösungsversuch.
- Explizites Vorbereiten und Nullen verlangt zusätzliche Aufrufe, macht aber Geräteänderungen und den Koordinatenbezug sichtbar.
- Das Deaktivieren aktiver Meldungen ist für den ersten Mehrgerätebetrieb einfacher als kollisionsgefährdete Rückmeldungen; Polling verursacht begrenzte Buslast und keine Echtzeitgarantie.
- Ein Wartungseingriff außerhalb des Servers kann Zustandsannahmen entwerten. Nur eine Instanz soll den Bus besitzen; vor veränderter Mechanik muss der Betreiber den Bezug erneut herstellen.

## Einführung und Prüfungen

Zuerst Werkzeug-/Schema-/Umrechnungs- und Fehlervertrag als Tests, dann Geräteaktionen und MCP-Adapter. Ende-zu-Ende-Tests starten das gepackte Paket mit simuliertem Transport, niemals mit einem in Produktionskonfiguration auswählbaren versteckten Simulationsmodus. Hardwaretest erst einzeln, dann zwei Motoren: Zustand lesen, vorbereiten, bewusst nullen, kleine freigegebene Bewegung, Istposition lesen, deaktivieren und manuell verdreht erneut lesen. Ergebnisse enthalten Firmware und Aufbau; ein bestandener Kommunikationstest wird nicht als Genauigkeitsnachweis bezeichnet.
