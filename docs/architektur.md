# Aufbau

```
src/domain         Rechnen und Regeln, ohne Browser und ohne Datenbank
src/data           Datenbank auf dem Gerät (IndexedDB), Sicherung, Nährwerttabelle, Erkennungsgewichte
src/services       Fotoerkennung, Strichcode, Produktabfrage, Warteschlange
src/ui             Bausteine: Blüte, Kalender, Regler, Dialog, Menü
src/screens        Bildschirme
data/rezepte.txt   Gerichte, deren Nährwerte aus den Zutaten berechnet werden
data/catalog.txt   Begriffe, die die Fotoerkennung kennt, mit Portion und Trainingsfotos
scripts            Skripte, die Daten erzeugen
scripts/erkennung  Training und Messung der Fotoerkennung
```

Abhängigkeiten zeigen nach unten: `screens` nutzt `services` und `data`, diese nutzen `domain`.
Einen Server gibt es nicht.

## Vom Foto zur Mahlzeit

1. Das Foto wird verkleinert und **zuerst gespeichert**. Es geht also nie verloren.
2. Das Bildmodell (SigLIP 2) macht daraus auf dem Gerät einen Vektor aus 768 Zahlen.
3. Für jeden Begriff aus `data/catalog.txt` rechnet eine Zeile Gewichte aus, wie wahrscheinlich er
   auf dem Teller liegt. Begriffe sind einzelne Bestandteile (Reis, Broccoli) oder ganze Gerichte.
4. Was sicher genug ist, wird eingetragen. Der Rest steht als Vorschlag zum Antippen bereit.
5. Ähnelt das Foto stark einem früheren, bietet die App die damals bestätigte Mahlzeit an.

Portionen sind übliche Mengen, das Foto verrät kein Gewicht. Sie lassen sich anpassen. Die Nährwerte
kommen aus der Lebensmittelliste.

Wer von Hand etwas einträgt, hat das letzte Wort: Die Erkennung überschreibt nichts.

## Fotoerkennung trainieren

Das Bildmodell bleibt unverändert, trainiert wird nur die letzte Schicht (`train.mjs`). Darum
braucht es weder viel Rechenzeit noch einen bezahlten Dienst. Ablauf und Messwerte stehen in
[erkennung.md](erkennung.md).

## Lebensmittel

7400 Einträge aus drei Quellen, alle ohne Netz verfügbar:

| Quelle                          | Einträge | Kennung | Geladen          |
| ------------------------------- | -------- | ------- | ---------------- |
| Schweizer Nährwertdatenbank     | 1216     | Zahl    | immer            |
| Bundeslebensmittelschlüssel 4.0 | 6105     | `bls:…` | erst beim Suchen |
| Eigene berechnete Gerichte      | 79       | `rez:…` | erst beim Suchen |

- Die Schweizer Datenbank geht vor. Tagesbedarf, Vorschläge und Körperthemen nutzen nur sie.
- `foodSearch.ts` verzeiht Tippfehler, kennt andere Namen (Möhre, Rüebli) und ordnet Übliches zuerst.
- Bekannte Marken liegen auf dem Handy ([scanner.md](scanner.md)). Weitere sucht die App bei Open Food
  Facts, aber nur auf Knopfdruck. Der Bildschirm sagt, dass
  das Suchwort dafür das Handy verlässt.

## Vorschläge

`suggestions.ts` bestimmt aus Uhrzeit und Eingetragenem die nächsten zwei Gelegenheiten, am Abend auch
das Frühstück für morgen, und bewertet Ideen
(`ideas.ts`) und eigene frühere Mahlzeiten danach, wie gut sie Lücken schliessen:

- was heute noch offen ist, im Verhältnis zu den offenen Kalorien
- was gestern zu wenig war, sofern gestern ein vollständiger Tag ist
- der gewählte Fokus unter «Körper» und die Zyklusphase
- Abzug für alles, was es gerade erst gab, und für zu viel Salz oder gesättigtes Fett

## Backideen, Kochen und Einkaufen

- `Board.tsx` verteilt die Karten auf zwei Spalten, die Reihenfolge bleibt. `bakePictures.ts` gibt die Höhe vor,
  damit beim Laden nichts springt.
- `CookMode.tsx` zeigt einen Schritt nach dem anderen. Zeiten liest `cooking.ts` aus dem Text.
- `aisles.ts` ordnet Einträge der Einkaufsliste nach ihrem Namen einer Abteilung zu.

## Vorrat

- `pantry.ts` schätzt die Haltbarkeit nach dem Namen und erkennt, ob zwei Namen dasselbe Lebensmittel meinen
  («Milch» und «Vollmilch, pasteurisiert», aber nicht «Kokosmilch»).
- `PantryScreen.tsx` ordnet eigene Rezepte, Backideen und Alltagsküche danach, wie viel davon da ist. Was
  etwas vor dem Wegwerfen rettet, steht weiter oben.

## Garten

- `plants.ts` macht aus jedem Tag eine Pflanze. Die Sorte kommt vom Nährstoff, der gemessen an einem guten Tag
  (`GOOD_DAY`) am stärksten vertreten ist, die Grösse von der Abdeckung ohne Kalorien. Die Vergleichswerte sind
  fest, damit eine Blume nie nachträglich zu einer anderen wird.
- `guests.ts` zählt nur Dinge, die wachsen können. Darum zieht nie ein Tier wieder aus, und verpasste Tage kosten
  nichts. Eingezogene Tiere liegen in der Tabelle `guests`.
- `scene/` zeichnet alles als SVG. Bewegungen hören nach kurzer Zeit auf, das schont den Akku.

## Vitamine und Mineralstoffe bei Gescanntem

`similarFoods.ts` sucht beim Bauen des Pakets und beim Nachschlagen das ähnlichste Lebensmittel der Schweizer
Datenbank: zuerst nach der Kategorie, sonst nach dem Namen. Passen Kalorien, Eiweiss, Kohlenhydrate und Fett nicht
zusammen, bleibt das Feld leer. Gefüllt wird nur, was fehlt. `similar` merkt sich die Quelle für den Hinweis.
`enrichHistory()` holt das bei früheren Produkten und Mahlzeiten nach.

## Daten sichern

Alles liegt in der IndexedDB des Geräts. `keepStorage()` bittet den Browser bei jedem Start, sie nie
von sich aus zu löschen, und «Deine Daten» zeigt, ob er zugesagt hat.

`backup.ts` schreibt eine einzige Datei: `BLUETE2 <Länge>`, dann JSON, dann die Bytes aller Fotos mit
ihren Erkennungsvektoren. Beim Einspielen wird zuerst die ganze Datei geprüft, dann kommen die Fotos,
dann in einer Transaktion der Rest. Vorhandenes bleibt, nochmals einspielen schadet nicht. Die früheren
JSON-Sicherungen gehen weiterhin. Zwei Wochen nach der letzten Sicherung erinnert «Heute» daran.

Das iPhone öffnet dafür den Teilen-Dialog. Chrome auf Android teilt diese Dateiart nicht und legt sie zu
den Downloads. Die Datei ist nicht verschlüsselt.

## Veröffentlichen und aktualisieren

GitHub Actions prüft jeden Push auf `main`, spielt die Abläufe in Chrome und WebKit durch und stellt den
Build auf GitHub Pages. Alle Adressen im Build sind relativ, er läuft unter jedem Pfad.

Der Service Worker lädt eine neue Version im Hintergrund. `updates.ts` lässt sie übernehmen, wenn das
niemanden stört: beim Öffnen oder Zurückkehren auf einer Hauptseite ohne offenen Dialog. Spätestens nach
dem vollständigen Schliessen ist sie aktiv. Alle Seiten unter `leonwwimmo.github.io` teilen sich für den
Browser einen Ursprung, dort sollte deshalb nichts Fremdes liegen.

## Zyklus

`cycle.ts` leitet alles aus den eingetragenen Tagen ab, gespeichert wird keine Berechnung.

- Eine Periode beginnt mit einer richtigen Blutung. Schmierblutungen und einzelne spontane Tage
  zählen nicht als neuer Zyklus.
- Die Vorhersage nutzt die eigenen letzten Zyklen und zeigt die Unsicherheit mit an. Ohne eigene
  Daten rechnet sie mit 28 Tagen und sagt das.
- Die Phase ändert den Kalorienbedarf nicht. Der Unterschied ist im Schnitt klein und von Person zu
  Person verschieden.
- Zur Verhütung taugt die Vorhersage nicht, das steht in der App.

## Körper und Blutwerte

- `health.ts` bildet den Schnitt der letzten höchstens sieben vollständigen Tage. Vollständig heisst:
  mindestens die Hälfte des Kalorienziels ist eingetragen. Der laufende Tag zählt nicht.
- Ist ein Nährwert für weniger als 70 % der Kalorien bekannt, sagt die App «unklar» statt «zu wenig».
- `foodGroups.ts` sucht Lebensmittel, die zusammen das Fehlende liefern, für die Einkaufsliste.
- Besonderheiten, Blutbild, Hormone und Rezepte: [gesundheit.md](gesundheit.md).
- `bloodMarkers.ts` enthält je Blutwert Einheiten, Umrechnung und Bereiche. Bei Werten, die vom
  Messverfahren abhängen, geht der Bereich des eigenen Labors vor.
- Unter 18 Jahren ordnet die App Blutwerte nicht nach Leitlinien für Erwachsene ein.
- Die App stellt keine Diagnose. Auffällige Werte verweisen an eine Ärztin oder einen Arzt.
- Präparate zählen an jedem Tag zwischen Beginn und Absetzen mit und warnen über der Obergrenze.

## Gewicht

`weight.ts` vergleicht Essen und Gewichtsverlauf (mindestens drei Messungen über zwei Wochen, 70 % der
Tage eingetragen) und bietet an, den Kalorienbedarf anzupassen, höchstens um 400 kcal.

## Entscheidungen

- **Keine bezahlte KI und kein Server.** Alles läuft auf dem Gerät, kein Foto verlässt das Handy.
- **Nährwerte werden in der Mahlzeit mitgespeichert.** Alte Tage ändern sich nicht, wenn die
  Datenbank aktualisiert wird.
- **Fehlende Werte sind `null`, nicht 0.** Die App sagt, bei wie vielen Zutaten ein Wert fehlt.
- **Fotos liegen als Bytes in der Datenbank**, weil Safari Blobs nicht in jedem Modus speichert.
- **Kein Abnehmziel unter 18 Jahren**, und nie weniger Kalorien als der Grundumsatz.
- **Eiweissziel 1,6 g pro kg**, passend für aktive Menschen, bei hohem Gewicht begrenzt auf das
  Gewicht bei BMI 25.
