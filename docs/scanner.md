# Scanner

Liest Strichcodes (EAN, UPC) und QR-Codes mit Produktnummer. Die Nummer wird bei Open Food Facts
nachgeschlagen. Ohne Netz merkt sich die App den Code und holt das Produkt später.

## Produkte

1. Eigene und schon gescannte Produkte aus der Datenbank des Handys.
2. Das Paket in `public/produkte`: 396'517 Produkte aus der Schweiz, Deutschland und Österreich, auf 128
   Dateien verteilt nach den Ziffern der Nummer. Es lädt im Hintergrund (rund 18 MB) und geht dann ohne Netz.
3. Open Food Facts im Netz, für alles andere.
4. «Selbst erfassen»: Name eingeben, Nährwerttabelle fotografieren, fertig.

Viele Einträge sind unvollständig. `products.ts` nimmt darum der Reihe nach Kalorien, Kilojoule, Werte des
zubereiteten Getränks oder rechnet aus den Nährstoffen. Fehlt alles, gelten übliche Werte der Sorte
(`productKinds.ts`), und die App sagt, dass sie geschätzt sind. `npm run data:produkte` baut das Paket neu,
die Daten stehen unter der Open Database License.

## Scharf stellen

Nahe am Objekt stellen viele Handys im Browser nicht scharf. Darum:

- **Dauer-Autofokus** wird ausdrücklich eingeschaltet, soweit das Gerät ihn meldet.
- **Zoom 1,8×:** Das Handy darf rund 20 cm entfernt bleiben, wo die Hauptlinse scharf stellt. Auf
  iPhones mit mehreren Linsen ist Zoom 1 das Ultraweitwinkel, dort wird doppelt gerechnet.
- **Richtige Kamera:** Hauptkamera oder zusammengefasste Kamera zuerst, Ultraweitwinkel und Tele
  zuletzt. Der Knopf «Andere Kamera» wechselt, die Wahl bleibt gespeichert.
- **Tippen ins Bild** stellt auf diesen Punkt scharf, **Licht** hilft bei wenig Helligkeit.
- **Am Computer mit Webcam** geht es nur aus rund 45 cm. Ihre Linse ist fest auf diese Entfernung
  eingestellt, näher bleibt jeder Code unscharf. Die App erkennt das und sagt es.
- **Kamera gesperrt, belegt oder nicht vorhanden** sind drei verschiedene Meldungen, mit Knopf zum
  erneuten Versuchen.
- **«Code fotografieren»** öffnet die Kamera-App des Handys. Sie stellt auch dann scharf, wenn der
  Browser es nicht kann. Das ist der sichere Ausweg.

## Unscharfe und schräge Codes lesen

1. Zuerst liest der eingebaute Leser des Browsers, falls vorhanden (Chrome auf Android).
2. Dann liest ZXing das unveränderte Bild.
3. Bleibt es dabei leer, folgen vergrösserte, nachgeschärfte und gedrehte Ausschnitte
   (`codeImage.ts`), im Livebild reihum einer pro Durchgang.

Aus einem veränderten Bild kann selten eine falsche Nummer entstehen, die sogar die Prüfziffer
erfüllt. Darum zählt ein solcher Treffer erst, wenn eine zweite, andere Fassung ihn bestätigt.

## Messwerte

24 gezeichnete Bilder in Chrome, ohne den eingebauten Leser: zwei Codes, 170, 260 und 420 Pixel breit,
gerade und 30° schräg, scharf und leicht unscharf. Das Livebild bekam je zehn Durchgänge.

|                                | Gelesen   | Falsche Nummer |
| ------------------------------ | --------- | -------------- |
| Vorher                         | 6 von 24  | 0              |
| Livebild                       | 13 von 24 | 0              |
| Foto oder Bild aus der Galerie | 19 von 24 | 0              |

Zusätzlich liegen in `testfotos/codes` acht Bilder, die Chrome und WebKit alle richtig lesen. Stark
verwackelte Codes liest auch der neue Scanner nicht. Wie gut der Autofokus eines bestimmten Handys
arbeitet, lässt sich am Computer nicht messen.
