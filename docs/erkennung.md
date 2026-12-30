# Fotoerkennung

Die Erkennung läuft ganz auf dem Handy, kostet nichts und braucht nach dem einmaligen Laden kein Netz.

## Wie sie funktioniert

1. **Bildmodell:** SigLIP 2 von Google (Base, 224 Pixel, 4 Bit) fasst das Foto in 768 Zahlen zusammen.
   Es bleibt unverändert.
2. **Eigene Gewichte:** Für jeden der 260 Begriffe aus `data/catalog.txt` gibt es eine Zeile Gewichte,
   trainiert mit beschrifteten Essensfotos. Sie liegen in `src/data/recognition.json`.
3. **Ähnliche Sorten:** Ruchbrot und Vollkornbrot oder Kaffee und Espresso sind auf einem Foto kaum zu
   unterscheiden. Solche Sorten bilden im Katalog eine Familie (Zeilen mit `~`). Die App trägt daraus
   nur die wahrscheinlichste ein, ein Tipp auf eine andere tauscht sie aus.
4. **Frühere Mahlzeiten:** Ähnelt das Foto einem eigenen früheren, bietet die App die damals
   bestätigte Mahlzeit samt Mengen an.

Mengen erkennt sie nicht. Eingetragen wird eine übliche Portion, die sich anpassen lässt.

## Trainingsfotos

- **Food Recognition Benchmark 2022:** rund 38 000 Alltagsfotos mit einzelnen Zutaten, viele aus der
  Schweiz. 4000 davon bleiben als Prüfung beiseite und kommen im Training nie vor.
- **Food-101:** 25 000 Fotos von 101 Gerichten. Dort ist nur das Hauptgericht benannt, deshalb zählen
  Fehlschlüsse auf andere Zutaten weniger. Jedes zehnte Foto dient der Prüfung.

## Neu trainieren

```sh
npm run erkennung:vektoren     # lädt 3,4 GB Fotos und rechnet lange, am besten mit Grafikkarte
npm run erkennung:trainieren   # trainiert, misst und schreibt src/data/recognition.json
```

Ein neuer Begriff braucht eine Zeile in `data/catalog.txt` und passende Fotos in den Datensätzen.

## Messwerte

<!-- MESSWERTE -->

## Was wir probiert haben

| Versuch                                            | Ergebnis                                              |
| -------------------------------------------------- | ----------------------------------------------------- |
| SigLIP 2 mit eigenen Gewichten statt CLIP mit Text | grösster Gewinn, siehe oben                           |
| Familien ähnlicher Sorten                          | ganz richtige Teller von 47 auf 51 %                  |
| Mehr Trainingsfotos (6000 → 55 000)                | erster Vorschlag von 72 auf 78 %                      |
| Stärke der Regularisierung                         | kein Unterschied                                      |
| Bilddetails zusätzlich zur Zusammenfassung         | kein Gewinn                                           |
| Ganzes Bild stauchen statt Mitte ausschneiden      | kein Unterschied                                      |
| Bildmodell mit 8 Bit (Int8)                        | unbrauchbar: erster Vorschlag fällt von 74 auf 49 %   |
| Bildmodell mit 4 Bit                               | kleiner und fast so gut wie das Original              |
