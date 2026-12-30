# Blüte

Private Ernährungs-App für iPhone und Android. Essen fotografieren, Code scannen oder suchen, und
eine Blüte zeigt, wie gut der Tagesbedarf an zwölf Vitaminen und Mineralstoffen gedeckt ist.

**Alles gratis:** kein Server, kein Konto, kein Schlüssel, keine bezahlte KI. Fotos und Daten bleiben
auf dem Handy.

- **Heute** zeigt den Tag und schlägt je nach Uhrzeit etwas zum Essen vor, das ausgleicht, was heute
  noch offen ist oder gestern fehlte.
- **Essen** ist das Tagebuch, mit eigenen Rezepten (auch aus einem Screenshot) und Einkaufsliste.
- **Garten** zeigt die vergangenen Tage und darunter den Wochenrückblick. Im Zyklus-Kalender lassen sich Periode, spontane Tage und
  Beschwerden eintragen.
- **Körper** zeigt als Blüte, wie gut das Essen Hormone und Körper versorgt, und welche Lebensmittel den
  Rest auffüllen. Dazu Blutbild,
  Gewichtsverlauf und Besonderheiten wie Sichelzellkrankheit oder Unverträglichkeiten.

Unter «Dein Bedarf», «Sichern und umziehen» lässt sich alles samt Fotos in eine Datei sichern und auf
einem neuen Handy einspielen.

Die App ist eine Web-App (PWA): Sie wird im Browser geöffnet und auf den Startbildschirm gelegt.

## Starten

Voraussetzung: Node.js 22 oder neuer.

```sh
npm install
npm run setup   # einmalig: Bildmodell (63 MB) und Texterkennung (8 MB)
npm run dev     # http://localhost:5180
```

Am Computer erscheint die App in einem Handyrahmen. Beim Kamera-Knopf liegt in der Entwicklung
eine Leiste mit Testfotos bereit. Die Fotoerkennung lädt man in der App einmalig herunter (78 MB),
danach läuft sie ohne Netz.

## Auf dem echten Handy testen

`npm run dev:handy` macht die App im eigenen WLAN über HTTPS erreichbar. Das Zertifikat ist selbst
erstellt, deshalb warnt der Browser einmal. Kamera und Erkennung lassen sich so testen. Offline-Start
und Installation brauchen ein echtes Zertifikat, also eine gehostete Version. Dafür genügt ein
Dienst, der fertige Dateien ausliefert, denn einen Server braucht die App nicht. Er muss eine Datei
von 63 MB zulassen.

## Befehle

| Befehl                         | Zweck                                                           |
| ------------------------------ | --------------------------------------------------------------- |
| `npm run check`                | Typen, Lint, Formatierung und Unit-Tests                        |
| `npm run test:e2e`             | Ganze Abläufe im fertigen Build, mit Chrome und WebKit (Safari) |
| `npm run build`                | Fertige Version nach `dist/`                                    |
| `npm start`                    | Fertige Version auf <http://localhost:4180>                     |
| `npm run data:foods`           | Schweizer Nährwertdatenbank neu einlesen                        |
| `npm run data:bls`             | Bundeslebensmittelschlüssel neu einlesen                        |
| `npm run data:rezepte`         | Gerichte aus `data/rezepte.txt` neu berechnen                   |
| `npm run data:icons`           | App-Symbole neu zeichnen                                        |
| `npm run erkennung:vektoren`   | Bildvektoren der Trainingsfotos berechnen                       |
| `npm run erkennung:texte`      | Beschreibungen für Gerichte ohne Trainingsfotos übersetzen      |
| `npm run erkennung:trainieren` | Fotoerkennung trainieren, messen und in die App schreiben       |

Für die Abläufe in WebKit einmalig `npx playwright install webkit` ausführen.

Mehr dazu: [Aufbau](docs/architektur.md), [Gesundheit und Rezepte](docs/gesundheit.md),
[Fotoerkennung](docs/erkennung.md) und [Scanner](docs/scanner.md)

## Quellen

- Nährwerte: Schweizer Nährwertdatenbank V 7.1, Bundesamt für Lebensmittelsicherheit und
  Veterinärwesen, [naehrwertdaten.ch](https://naehrwertdaten.ch)
- Ergänzend: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 - Deutsche
  Nährstoffdatenbank. Karlsruhe. DOI 10.25826/Data20251217-134202-0, [blsdb.de](https://blsdb.de)
  (CC BY 4.0, Auswahl, Namen an die Schweiz angepasst)
- Verpackte Produkte: [Open Food Facts](https://world.openfoodfacts.org) (ODbL)
- Tagesbedarf: Referenzwerte der DGE/ÖGE, Kalorien nach Mifflin-St Jeor
- Wochenziele: Schweizer Ernährungsempfehlungen 2024, BLV/SGE
- Salz und gesättigte Fette: WHO. Obergrenzen für Präparate: EFSA
- Wirkung der Nährstoffe: zugelassene Aussagen nach Verordnung (EU) 432/2012
- Zyklus: [NHS](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/) zur üblichen
  Länge, [Human Reproduction 2024](https://academic.oup.com/humrep/article/39/11/2565/7775370) zur
  zweiten Hälfte, [Übersicht zu Ernährung und PMS](https://pmc.ncbi.nlm.nih.gov/articles/PMC11723155/),
  Omega-3 bei Krämpfen ([1](https://pubmed.ncbi.nlm.nih.gov/37545015/),
  [2](https://pubmed.ncbi.nlm.nih.gov/35059756/)), Energiebedarf
  ([1](https://pmc.ncbi.nlm.nih.gov/articles/PMC11819481/),
  [2](https://pmc.ncbi.nlm.nih.gov/articles/PMC7357764/))
- Blutwerte: mediX, EEK/BAG, AGLA, ESC/EAS, SGED, EAU, EASL, gesundheit.gv.at. Die Bereiche und ihre
  Quelle stehen in `src/domain/bloodMarkers.ts`
- Sichelzellkrankheit: Sickle Cell Society (UK-Standards 2018), NHS, CDC. Einzeln in
  [docs/gesundheit.md](docs/gesundheit.md)
- Texterkennung: Tesseract (Apache 2.0)
- Bildmodell: SigLIP 2 von Google (Apache 2.0), ONNX-Fassung der onnx-community
- Trainingsfotos: [Food Recognition Benchmark 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9121091/)
  (CC BY 4.0) und [Food-101](https://data.vision.ee.ethz.ch/cvl/datasets_extra/food-101/). Die Fotos
  selbst sind nicht enthalten
- Testfotos: [testfotos/QUELLEN.md](testfotos/QUELLEN.md)

Die Werte sind Richtgrössen für gesunde Menschen und ersetzen keine ärztliche Beratung.
