# Besonderheiten, Blutbild und Hormone

Die App ordnet ein, sie behandelt nicht. Was die Praxis sagt, geht immer vor, das steht auch in der
App.

## Sichelzellkrankheit

Eingestellt unter «Körper», «Besonderheiten». Die Regeln stehen in `src/domain/conditions.ts`.

| Regel                                          | Grundlage                                                      |
| ---------------------------------------------- | -------------------------------------------------------------- |
| 3 l trinken pro Tag, eigenes Ziel möglich      | [UK-Standards 2018][uk], Kapitel 11                            |
| Eisen wird gezeigt, zählt aber nie als Lücke   | [UK-Standards 2018][uk], Kapitel 4: nur bei bestätigtem Mangel |
| Vitamin D jährlich messen                      | [UK-Standards 2018][uk], Kapitel 3                             |
| Hämoglobin 20 g/l unter dem Normalwert: Alarm  | [UK-Standards 2018][uk], Kapitel 14                            |
| Kein Alkohol, Vorsicht bei Kälte, Anstrengung  | [NHS][nhs]                                                     |
| HbA1c wird nicht bewertet, der Wert ist falsch | [CDC][cdc]                                                     |

**Eigene, vorsichtige Annahmen**, weil es keine offiziellen Zahlen gibt. Die App sagt das offen:

- Grundumsatz 10 % höher. Gemessen wurden bei HbSS 19 % (Singhal et al., Am J Clin Nutr 1993), aber
  nur an 20 Personen. Bei HbSC ist er vermutlich etwas zu hoch.
- Eiweiss 1,2 g pro kg (mit Krafttraining gilt das selbst gewählte Trainingsziel), Folat 400 µg, Vitamin D 40 µg, Zink 10 mg.
- Nach dem Wiegen schlägt die App nie von sich aus einen tieferen Bedarf vor.

Die App fragt nur Ja oder Nein. Formen (HbSS, HbSC) unterscheidet sie nicht: Beim Hämoglobin gilt der
Bereich für HbSS, und unter 90 g/l steht dabei, dass das bei HbSC zu tief wäre. Bei Nierenkrankheit gibt
die App keine erhöhte Trinkmenge vor, die legt die Praxis fest.

[uk]: https://www.stgeorges.nhs.uk/wp-content/uploads/2020/02/SCS-Standards-for-the-Care-of-Adults-with-SCD-2018.pdf
[nhs]: https://www.nhs.uk/conditions/sickle-cell-disease/living-with/
[cdc]: https://stacks.cdc.gov/view/cdc/112188/cdc_112188_DS1.pdf

## Blutbild

`bloodMarkers.ts` kennt das rote und weisse Blutbild, Hämoglobin-Formen, Blutabbau, Nieren und Leber,
dazu Eisen, Vitamine, Hormone, Fette und Zucker. Mit Sichelzellkrankheit gelten für Hämoglobin und
Ferritin eigene Bereiche, und typische Abweichungen (etwa hohe Leukozyten) heissen «beobachten» statt
«abklären».

`labReport.ts` liest einen fotografierten Befund. Jeder Wert steht danach zum Prüfen in einer Liste,
gespeichert wird erst auf Knopfdruck, das Foto selbst nie.

## Hormone

Unter «Körper» zeigt eine Blüte sieben Hormonthemen, wahlweise für heute oder die letzten Tage. Jedes
Blatt ist der Schnitt der Nährstoffe, die dafür zugelassene oder gut belegte Aufgaben haben
(`themes.ts`). **Das ist die Versorgung mit Bausteinen, nicht der Hormonspiegel.** Den misst nur das
Blut, darum steht ein gemessener Wert gleich darunter.

# Rezepte aus Screenshots

1. `services/ocr.ts` liest den Text mit Tesseract auf dem Gerät, deutsch und englisch. Die Dateien
   (8 MB) liegen unter `public/ocr` und bleiben nach dem ersten Mal ohne Netz verfügbar.
2. `recipeText.ts` findet Titel, Portionen, Zutaten und Zubereitung und rechnet Löffel, Tassen, Dosen
   oder Unzen in Gramm um. `ingredientWords.ts` ist das Wörterbuch dazu.
3. Was nicht sicher zugeordnet ist, bleibt offen und zählt nicht mit, bis man es auswählt.

Geprüft mit gezeichneten Screenshots im Stil von Pinterest: hell und dunkel, deutsch und englisch, als
Liste und als Tabelle. Schnörkelschriften und Text über Fotos liest die Erkennung schlechter, dafür
gibt es «Text einfügen».

## Auffüllen bis 100 %

`fillUp.ts` sucht für die Blüte unter Körper die Lebensmittel, die zusammen die offenen Lücken schliessen.
Jedes nächste zählt nur, was nach den vorherigen noch fehlt. Kalorien über dem Tagesziel zählen dagegen,
und höchstens ein Vorschlag ist Fleisch oder Fisch. Eisen kommt bei Sichelzellkrankheit nie als Grund vor.

## Grenzen der Entwarnung

- Leukozyten über 20 G/l und ein Hämatokrit unter 18 % heissen auch bei Sichelzellkrankheit «abklären».
  Grundlage: Leukozyten im stabilen Zustand 12,2 ± 3,6 G/l bei Männern und 10,7 ± 3,1 bei Frauen
  ([Antwi-Boasiako et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6217132/), 208 Personen),
  Hämatokrit passend zu Hämoglobin 60 g/l (UK-Standards 2018). Die Schwellen selbst sind eine eigene,
  vorsichtige Annahme.
- Für Bilirubin, LDH und die übrigen Werte fand sich keine belastbare Schwelle. Dort verweist der Text
  auf den eigenen früheren Wert und die Praxis.
- Bei Nierenkrankheit zählt Kalium nicht als Lücke und wird nie gezielt empfohlen.
- Umgerechnete Werte (Glukose, Vitamin D, Kreatinin) werden vor dem Vergleich gerundet, damit 126 mg/dl
  wie 7,0 mmol/l beurteilt werden.
