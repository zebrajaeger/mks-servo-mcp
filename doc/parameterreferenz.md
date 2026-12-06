# Parameterreferenz und Wartungsverträge

Diese Referenz beschreibt die implementierte Software, nicht eine Freigabe am
angeschlossenen Motor. Quellen pro Eintrag stehen zusätzlich in
`list_parameters` und `doc/befehlsabdeckung.md`. Firmware bleibt unbekannt;
Displayversion v1.0.9 ist keine erfolgreiche Protokollversionsabfrage. Keine
neue Schreibfunktion, kein Heartbeat und keine Wartung sind hardwarevalidiert.

## Allgemeiner Vertrag

`read_parameter(device, name)` liest ohne Konfigurationsschreiben. Ausnahme
Benutzerkennung: eigener Lesebefehl 0x42, alle anderen Parameter über 0x00.
`write_parameter(device, name, value, persistence?, confirm?)` akzeptiert keine
freien Opcodes. Ergebnis trennt `acknowledged` und `verified`; ein Rücklesefehler
macht eine bereits bestätigte Änderung nicht ungeschehen. Rücklesewerte und
Fehler sind separat sichtbar. Unbekannte oder nicht unterstützte Werte werden
nicht auf den nächsten gültigen Wert gerundet.

Nur `working_current` erlaubt `persistence: saved|volatile`; ohne Angabe wird
die normale gespeicherte Variante gesendet. Bei anderen Parametern ist Persistenz
`unknown`; explizite Speicheranforderungen werden abgelehnt. Kein automatisches
Backup, Restore, Rückschreiben zur Verifikation oder Rollback.

Kurze `FFFF`-Antworten stehen für fehlende Lesefähigkeit. Bei einer regulär
längeren Antwort kann ein prüfsummengültiges Sentinelpräfix zugleich Teil eines
gültigen fragmentierten Werts sein. Dann meldet der Bus `ambiguous`, entwertet
die Verbindung und verlangt ausdrücklich `reconnect_bus`; kein Retry. Diese
konservative Grenze betrifft auch tatsächlich kurze Antworten längerer Parameter.

## Motor und Bedienung

| Name | Wert und Einheit | Grenzen / Wirkung |
| --- | --- | --- |
| `working_current` | ganze mA | 42D 0..3000, 57D 0..5200; erwartetes Modell ausdrücklich konfigurieren; Motornennstrom kann niedriger sein |
| `holding_current_percent` | 10,20,…,90 % | nur OPEN/CLOSE, in vFOC unwirksam und abgelehnt |
| `microsteps` | ganze 1..256 | Byte 0 für 256; Lesekodierung an einem 42D beobachtet, Schreiben ungeprüft |
| `en_level` | `low`, `high`, `always` | ändert physische Enablewirkung; nicht mit set_enabled verwechseln |
| `direction` | `cw`, `ccw` | nur Pulsrichtung, nicht Vorzeichen serieller Koordinaten |
| `interpolation` | boolean | interne 256er Interpolation |
| `screen_off` | boolean | Bildschirm nach ca. 15 s aus, Taste weckt |
| `key_lock` | boolean | Tasten sperren/entsperren |
| `user_id` | uint32 0..4294967295 | frei gesetzte Kennung, keine Modellidentifikation |

`expectedModel: "42D"|"57D"` ist eine Betreiberannahme aus der Konfiguration,
keine automatisch verifizierte Identität. PID-/Haltestrom-Modus wird gelesen;
unbekannter Modus wird nicht als passend unterstellt.

## PID, Schutz und Referenz

| Name | Exakte Objektfelder / Einheit | Vorbedingungen und Risiko |
| --- | --- | --- |
| `vfoc_pid` | `kp,ki,kd,kv`: jeweils ganz 0..1024 | nur CR/SR_vFOC; Hersteller rät von eigener Abstimmung ab, Motorschaden möglich |
| `close_pid` | `kp,ki,kd,kv`: jeweils ganz 0..1024 | nur CR/SR_CLOSE; gleiche Warnung |
| `overcurrent_protection` | boolean | `confirm: true`, Überstrom-/Stallschutz ändern |
| `position_protection` | `enabled`: boolean, `timeRaw,errorRaw`: uint16 | `confirm: true`; Zeit ca. 15 ms/Einheit, Fehler 28000/U |
| `target_threshold` | `enabled`: boolean, `thresholdRaw`: uint16 | `confirm: true`; rohe Geräteschwelle, keine 16384er Encoder-Gradumrechnung |
| `homing_port_mapping` | boolean | `confirm: true`; Verdrahtung En/Dir/Com und Modellports prüfen |
| `homing_motion` | `trigger`: low/high, `direction`: cw/ccw, `speedRpm`: 0..3000, `limitEnabled`: boolean | `confirm: true`; künftige Suchrichtung, Limits; nach Limitänderung Homing nötig |
| `homing_origin` | `offsetRaw`: uint32, `mode`: endstop/mechanical_limit/single_turn, `currentMa`: modellbegrenzt | `confirm: true`; Offset 16384/U; Anschlagverfahren kann Mechanik belasten |
| `single_turn_homing` | `mode`: disabled/directional/nearest, `zero`: clear/set/unchanged, `speed`: 0..4, `direction`: cw/ccw | `confirm: true`; Nullpunktänderung und automatische Bewegung beim nächsten Einschalten möglich |

Keine zusätzlichen Felder sind zulässig. Lesen/Verifizieren der vier
Referenzgruppen bildet die bewusste Vorbereitung für `home` in der aktuellen
Verbindungsgeneration. Reset, Buswartung oder Verbindungsfehler entwerten diese
Vorbereitung. Absolute Fahrten brauchen erneut gültigen Referenzbezug.

## Diagnose

`get_diagnostics` liefert einzeln `{ok:true,value,receivedAt}` oder `{ok:false,error}`:
Geschwindigkeit (int16 RPM), Pulse (uint32), rohe kumulative Position (int48 als
Dezimalstring, 16384/U), Positionsfehler (int32, 51200/U), Homing (Einzelrunden-
und Nicht-Einzelrundenstatus), Stall (0/1) und I/O-Eingangsbits mit Rohwert.
Eingangsportbedeutung hängt von Modell und Portmapping ab. Homingstatus 0 heißt
laufend, 1 erfolgreich, 2 fehlgeschlagen. Keine dieser Abfragen schreibt Parameter.
Nach Kommunikationsfehler keine automatische Recovery; bereits erhaltene Werte
bleiben erhalten und weitere Abfragen können als nicht verfügbar erscheinen.

## Wartung, Heartbeat und Unsicherheit

Alle acht Wartungswerkzeuge verlangen `confirm: true`. Das ist API-Intention,
kein unabhängiger menschlicher Sicherheitsnachweis. Ein Implementierungsauftrag
ist keine Freigabe eines realen Schreib-/Bewegungsversuchs.

- `change_address(device,address,confirm)`: exklusiver Bus, Konfliktprüfung gegen
  konfigurierte Laufzeitadressen. Genau ein Schreibversuch, danach Ziel lesen;
  bei verlorener Bestätigung alte/neue Adresse begrenzt lesen. Alias stabil,
  Konfigurationsdatei unverändert. Unbekannte externe Geräte bleiben Risiko.
- `change_baud_rate(device,baudRate,confirm,isolated)`: genau ein konfiguriertes
  und bestätigt allein angeschlossenes Gerät. Hosttransport wechseln, neue/alte
  Baudrate höchstens einmal prüfen. Keine atomare Mehrgeräteumstellung.
- `configure_heartbeat(device,mode,timeoutMs,intervalMs?,confirm)`: device_only
  setzt nur Gerätezeit, managed sendet normale Enable-Leseabfragen, disabled
  verlangt explizit Zeit 0. Bei managed muss Intervall plus Anzahl konfigurierter
  Busgeräte mal Antwortdeadline kleiner als Gerätezeit sein. Zeitreserve ist
  sichtbar, aber beliebige andere Buslast kann sie aufbrauchen. Kein harter
  Echtzeit-/Sicherheitsnachweis. Fehler melden `fault`; kein Wiederverbinden oder
  Wiederanfahren. Serverende entfernt Hosttimer, ändert keine Geräteschutzzeit.
- `calibrate_encoder(device,confirm,unloaded)`: unbelastete Welle ausdrücklich
  bestätigen. Status 0 angenommen/laufend, 1 abgeschlossen, 2 fehlgeschlagen.
  Gerät startet anschließend neu; keine automatische Neueinrichtung.
- `clear_stall(device,confirm)`: Stall freigeben, kein Enable oder Fahrbefehl.
- `home(device,mode,timeoutMs,confirm)`: origin/coordinate ausdrücklich wählen;
  keine automatische Wahl des Anschlag-/Endschalterverfahrens. Endliche
  Beobachtung, Annahme nicht Abschluss. Timeout/Abbruch sendet keinen Stopp.
- `restart_device` und `factory_reset`: Vorbereitung/Referenz auch bei unklarem
  Ergebnis entwerten. Kein Enable, keine Wiederholung früherer Fahrten.

Nicht implementiert: Modbus, Firmware/IAP, Gruppen-/Synchronbetrieb, Drehzahl-
betrieb, automatische Telemetrie, I/O-Schreiben, Massenschreiben/Komplettabfragen
und alternative Pulsfahrten. Gründe und spätere Change-Grenzen im Abdeckungskatalog.
