# Aufbau

```
src/domain     Rechnen und Regeln, ohne Browser und ohne Datenbank
src/data       Datenbank auf dem Gerät (IndexedDB), Sicherung, Nährwerttabelle
src/services   Erkennung, Warteschlange, Strichcode, Produktabfrage
src/ui         Bausteine: Blüte, Regler, Dialog, Menü
src/screens    Bildschirme
server         Kleiner Dienst, der Fotos an die KI weitergibt
data, scripts  Katalog der Gerichte und Skripte, die Daten erzeugen
```

Abhängigkeiten zeigen nach unten: `screens` nutzt `services` und `data`, diese nutzen `domain`.

## Vom Foto zur Mahlzeit

1. Das Foto wird verkleinert und **zuerst gespeichert** (Status `waiting`). Es geht also auch im
   Funkloch nicht verloren.
2. Die Warteschlange schickt es an `/api/recognize`, sobald Netz da ist: beim Öffnen, bei neuem
   Empfang und bei jeder Rückkehr zur App. Im Hintergrund darf eine Web-App auf dem iPhone nicht
   arbeiten.
3. Die KI wählt nur Lebensmittel und schätzt Gramm. Die Nährwerte kommen immer aus der Schweizer
   Datenbank, nie von der KI.
4. Das Ergebnis erhält den Status `review`, bis es bestätigt ist. Es zählt schon mit.

Währenddessen schlägt das Gerät selbst Gerichte vor, falls das Offline-Modell geladen ist. Wer von
Hand auswählt, hat das letzte Wort: Eine spätere Auswertung überschreibt nichts.

Nach drei fehlgeschlagenen Auswertungen gilt ein Foto als nicht erkannt. Ist nur der Dienst nicht
erreichbar, zählt das nicht als Fehlversuch.

## Offline-Erkennung

Der Bildteil von CLIP läuft per WebAssembly auf dem Gerät. Die Textvektoren der 176 Gerichte aus
`data/catalog.mjs` sind vorberechnet. Der Bildvektor wird beim Foto gespeichert. Ist ein neues Foto
einem alten sehr ähnlich, erscheint die eigene frühere Mahlzeit zuerst.

## Körper und Blutwerte

- `health.ts` bildet den Schnitt der letzten höchstens sieben vollständigen Tage. Vollständig heisst:
  mindestens die Hälfte des Kalorienziels ist eingetragen. Der laufende Tag zählt nicht.
- Ist ein Nährwert für weniger als 70 % der Kalorien bekannt, sagt die App «unklar» statt «zu wenig».
- `bloodMarkers.ts` enthält je Blutwert Einheiten, Umrechnung und Bereiche. Bei Werten, die vom
  Messverfahren abhängen, geht der Bereich des eigenen Labors vor.
- Unter 18 Jahren ordnet die App Blutwerte nicht nach Leitlinien für Erwachsene ein.
- Die App stellt keine Diagnose. Auffällige Werte verweisen an eine Ärztin oder einen Arzt.
- Präparate zählen an jedem Tag zwischen Beginn und Absetzen mit und warnen über der Obergrenze.

## Entscheidungen

- **Nährwerte werden in der Mahlzeit mitgespeichert.** Alte Tage ändern sich nicht, wenn die
  Datenbank aktualisiert wird.
- **Fehlende Werte sind `null`, nicht 0.** Die App sagt, bei wie vielen Zutaten ein Wert fehlt.
- **Fotos liegen als Bytes in der Datenbank**, weil Safari Blobs nicht in jedem Modus speichert.
- **Kein Abnehmziel unter 18 Jahren**, und nie weniger Kalorien als der Grundumsatz.
- **Eiweissziel 1,6 g pro kg**, passend für aktive Menschen, bei hohem Gewicht begrenzt auf das
  Gewicht bei BMI 25.
