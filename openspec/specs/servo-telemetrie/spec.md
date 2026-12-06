# servo-telemetrie Specification

## Purpose
TBD - created by archiving change serielle-geraetekommunikation. Update Purpose after archive.
## Requirements
### Requirement: Verlustfreie kumulative Position

Der Treiber SHALL `0x31` als vorzeichenbehafteten 48-Bit-Encoderwert dekodieren, den Rohwert verlustfrei als Dezimalzeichenfolge für JSON bereitstellen und Grad mit 16384 Schritten pro Umdrehung berechnen. Er SHALL mehrere Umdrehungen und negative Werte erhalten und SHALL nicht still auf 0 bis 360 Grad normalisieren.

#### Scenario: Negative und mehrfache Umdrehungen
- **WHEN** die Gegenstelle Encoderwerte `-16384` und `32768` liefert
- **THEN** ergeben sich `-360` und `720` Grad mit den unveränderten Rohwerten.

#### Scenario: Vorzeichen und Grenzwerte
- **WHEN** die kleinsten und größten darstellbaren int48-Werte als Bytes eintreffen
- **THEN** werden sie ohne Vorzeichenverlust oder Rundung des Rohwerts dekodiert.

### Requirement: Positionslesen ohne Motorfreigabe

Positionsabfragen SHALL unabhängig vom Enable-Zustand funktionieren und SHALL den Motor weder aktivieren noch seine Betriebsart ändern. Das Gerät SHALL für das Lesen weiter mit Spannung versorgt sein; ein deaktivierter Motor SHALL nicht als mechanisch widerstandslos beschrieben werden.

#### Scenario: Stehende deaktivierte Welle
- **WHEN** bei deaktiviertem Motor eine Positionsabfrage erfolgt
- **THEN** wird die gemeldete Position zurückgegeben und es wird kein Enable-, Bewegungs- oder Kalibriertelegramm gesendet.

### Requirement: Zustands- und Modusabfragen

Der Treiber SHALL Enable-Zustand über `0x3A`, Betriebszustand über `0xF1` und Arbeitsmodus über die dokumentierte Parameterabfrage für `0x82` bereitstellen. Unbekannte Rohwerte SHALL erhalten bleiben und nicht in einen bekannten Zustand umgedeutet werden.

#### Scenario: Nicht lesbarer Arbeitsmodus
- **WHEN** das Gerät die dokumentierte Nicht-Unterstützt-Antwort auf die Modusabfrage sendet
- **THEN** meldet der Treiber fehlende Lesefähigkeit statt einen scheinbar gültigen Modus oder einen Schreibversuch.

### Requirement: Ehrliche Geräteinformationen

Der Treiber SHALL Hardwarekennung, Kalibrierstatus und Firmware-Rohdaten aus `0x40` bereitstellen. Fehlende oder unbekannte Angaben SHALL als unbekannt erscheinen; eine nicht antwortende oder nicht unterstützte Versionsabfrage SHALL keine erfundene Versionsnummer erzeugen.

#### Scenario: Unbekannte Hardwarekennung
- **WHEN** eine gültige Versionsantwort eine unbekannte Hardwarekennung enthält
- **THEN** bleiben Rohkennung und Firmwaredaten verfügbar, während die Modellbezeichnung unbekannt bleibt.

### Requirement: Messbezug und Evidenz

Positionsdaten SHALL einen lokalen Empfangszeitpunkt und das verwendete Gerätekoordinatensystem ausweisen. Dokumentation SHALL Encoderauflösung von absoluter Genauigkeit unterscheiden, die ungeprüfte Drehrichtung kennzeichnen und Hardwareprüfungen von simulierten Tests trennen.

#### Scenario: Ausgabe einer Position
- **WHEN** ein Positionswert erfolgreich gelesen wird
- **THEN** enthält das Ergebnis Rohwert, Gradwert, Empfangszeit und Geräteidentität und behauptet weder 0,1° absolute Genauigkeit noch eine unbestätigte CW-/CCW-Konvention.

