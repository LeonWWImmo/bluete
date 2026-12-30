# Fotoerkennung

Die Erkennung läuft ganz auf dem Handy, kostet nichts und braucht nach dem einmaligen Laden kein Netz.

## Wie sie funktioniert

1. **Bildmodell:** SigLIP 2 von Google (Base, 224 Pixel, 4 Bit) fasst das Foto in 768 Zahlen zusammen.
   Es bleibt unverändert.
2. **Eigene Gewichte:** Für jeden Begriff aus `data/catalog.txt` gibt es eine Zeile Gewichte,
   trainiert mit beschrifteten Essensfotos. Sie liegen in `src/data/recognition.json`.
3. **Ähnliche Sorten:** Ruchbrot und Vollkornbrot oder Kaffee und Espresso sind auf einem Foto kaum zu
   unterscheiden. Solche Sorten bilden im Katalog eine Familie (Zeilen mit `~`). Die App trägt daraus
   nur die wahrscheinlichste ein, ein Tipp auf eine andere tauscht sie aus.
4. **Gerichte ohne Trainingsfotos:** SigLIP versteht auch Text. Für Gerichte wie Borschtsch oder Poke
   Bowl dient der Vektor einer englischen Beschreibung als Gewicht. Das ist ungenauer, darum schlägt
   die App sie nur vor und trägt sie nie von selbst ein.
5. **Ganze Gerichte:** Was in einem Gericht steckt, steht im Katalog (Zeilen mit `+`). Wird die Poke Bowl
   eingetragen, zählt der Reis darin nicht noch einmal.
6. **Frühere Mahlzeiten:** Ähnelt das Foto einem eigenen früheren, bietet die App die damals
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
npm run erkennung:texte        # nur nach neuen Beschreibungen in data/catalog.txt
npm run erkennung:trainieren   # trainiert, misst und schreibt src/data/recognition.json
```

Ein neuer Begriff braucht eine Zeile in `data/catalog.txt` und passende Fotos in den Datensätzen oder
eine englische Beschreibung.

## Messwerte

Stand 30. Dezember 2026, genau mit den Gewichten und Regeln der App gemessen, an Fotos, die im Training
nie vorkamen:

|                                                   | Alltagsfotos (3996) | Food-101 (2251) |
| ------------------------------------------------- | ------------------- | --------------- |
| Erster Vorschlag stimmt                           | 74,7 %              | 85,4 %          |
| Treffer unter den ersten 5                        | 95,6 %              | 96,3 %          |
| Zutaten unter den 8 Vorschlägen                   | 89,5 %              | 97,5 %          |
| Automatisch Eingetragenes stimmt                  | 76,8 %              | 78,2 %          |
| Eingetragenes stimmt oder ist eine ähnliche Sorte | 86,1 %              | 79,4 %          |
| Automatisch gefunden                              | 55,6 %              | 84,1 %          |
| Teller ganz richtig ohne Tippen                   | 48,4 %              | 70,3 %          |
| Nichts eingetragen                                | 13,7 %              | 9,5 %           |

Zum Vergleich: Mit dem ersten Modell (CLIP mit Textvergleich) stimmte der erste Vorschlag bei 43 %.

**Gerichte ohne Trainingsfotos:** Geprüft an 48 Gerichten, für die es Fotos gibt, die der Text aber nicht
kennt. In 91 % der Fälle steht das Gericht unter den 8 Vorschlägen. Dafür verlieren andere Zutaten
0,8 Prozentpunkte.

## Was wir probiert haben

| Versuch                                            | Ergebnis                                            |
| -------------------------------------------------- | --------------------------------------------------- |
| SigLIP 2 mit eigenen Gewichten statt CLIP mit Text | grösster Gewinn, siehe oben                         |
| Familien ähnlicher Sorten                          | ganz richtige Teller von 47 auf 51 %                |
| Mehr Trainingsfotos (6000 → 55 000)                | erster Vorschlag von 72 auf 78 %                    |
| Stärke der Regularisierung                         | kein Unterschied                                    |
| Bilddetails zusätzlich zur Zusammenfassung         | kein Gewinn                                         |
| Ganzes Bild stauchen statt Mitte ausschneiden      | kein Unterschied                                    |
| Grössere Bilder (256 und 384 Pixel)                | 1 bis 2 Punkte besser, aber bis dreimal so langsam  |
| Zusätzliche gelernte Schicht                       | trägt mehr ein, liegt aber öfter falsch             |
| Bildmodell mit 8 Bit (Int8)                        | unbrauchbar: erster Vorschlag fällt von 74 auf 49 % |
| Bildmodell mit 4 Bit                               | kleiner und fast so gut wie das Original            |
