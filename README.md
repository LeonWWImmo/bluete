# Blüte

Private Ernährungs-App für iPhone und Android. Essen fotografieren, Code scannen oder suchen, und
eine Blüte zeigt, wie gut der Tagesbedarf an zwölf Vitaminen und Mineralstoffen gedeckt ist.

Unter «Körper» zeigt die App, wie das Essen der letzten sieben vollständigen Tage zu zehn Themen passt,
darunter Hormone, Blutbildung, Blutfette und Blutzucker. Eigene Blutwerte und Präparate lassen sich
eintragen, die App ordnet sie nach Leitlinien oder nach dem Bereich des eigenen Labors ein.

Die App ist eine Web-App (PWA): Sie wird im Browser geöffnet und auf den Startbildschirm gelegt.
Alle Daten liegen auf dem Gerät.

## Starten

Voraussetzung: Node.js 22 oder neuer.

```sh
npm install
npm run setup   # einmalig: lädt das Offline-Modell (89 MB)
npm run dev     # http://localhost:5180
```

Am Computer erscheint die App in einem Handyrahmen. Beim Kamera-Knopf liegt in der Entwicklung
eine Leiste mit Testfotos bereit.

## Foto-Erkennung mit KI einrichten

Ohne Zugang funktionieren Suche, Code und Offline-Vorschläge. Für die KI:

1. `.env.example` nach `.env` kopieren.
2. Schlüssel unter <https://platform.claude.com/keys/api-keys> erstellen und eintragen.
3. `npm run dev` neu starten.

Der Schlüssel bleibt auf dem Server und gelangt nie aufs Handy. `RECOGNITION_DAILY_LIMIT` begrenzt
die Auswertungen pro Tag. `.env` ist von Git ausgeschlossen.

## Auf dem echten Handy testen

`npm run dev:handy` macht die App im eigenen WLAN über HTTPS erreichbar. Das Zertifikat ist selbst
erstellt, deshalb warnt der Browser einmal. Kamera und Erkennung lassen sich so testen. Offline-Start
und Installation brauchen ein echtes Zertifikat, also eine gehostete Version.

**Vor dem Hosten:** `/api/recognize` hat noch keine Anmeldung. Öffentlich erreichbar könnte jeder auf
deine Kosten Fotos auswerten, begrenzt nur durch das Tageslimit.

## Befehle

| Befehl                 | Zweck                                                           |
| ---------------------- | --------------------------------------------------------------- |
| `npm run check`        | Typen, Lint, Formatierung und Unit-Tests                        |
| `npm run test:e2e`     | Ganze Abläufe im fertigen Build, mit Chrome und WebKit (Safari) |
| `npm run build`        | Fertige Version nach `dist/`                                    |
| `npm start`            | Fertige Version auf <http://localhost:8780>                     |
| `npm run data:foods`   | Nährwertdatenbank neu einlesen                                  |
| `npm run data:catalog` | Gerichte für die Offline-Erkennung neu berechnen                |
| `npm run data:icons`   | App-Symbole neu zeichnen                                        |

Für die Abläufe in WebKit einmalig `npx playwright install webkit` ausführen.

Mehr zum Aufbau: [docs/architektur.md](docs/architektur.md)

## Quellen

- Nährwerte: Schweizer Nährwertdatenbank V 7.1, Bundesamt für Lebensmittelsicherheit und
  Veterinärwesen, [naehrwertdaten.ch](https://naehrwertdaten.ch)
- Verpackte Produkte: [Open Food Facts](https://world.openfoodfacts.org) (ODbL)
- Tagesbedarf: Referenzwerte der DGE/ÖGE, Kalorien nach Mifflin-St Jeor
- Salz und gesättigte Fette: WHO. Obergrenzen für Präparate: EFSA
- Wirkung der Nährstoffe: zugelassene Aussagen nach Verordnung (EU) 432/2012
- Blutwerte: mediX, EEK/BAG, AGLA, ESC/EAS, SGED, EAU, EASL, gesundheit.gv.at. Die Bereiche und ihre
  Quelle stehen in `src/domain/bloodMarkers.ts`
- Offline-Modell: CLIP ViT-B/32, ONNX-Fassung von Xenova
- Testfotos: [testfotos/QUELLEN.md](testfotos/QUELLEN.md)

Die Werte sind Richtgrössen für gesunde Menschen und ersetzen keine ärztliche Beratung.
