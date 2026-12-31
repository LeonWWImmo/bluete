# Widget

Web-Apps können weder auf Android noch auf dem iPhone selbst Widgets anbieten. Darum zeigt es auf beiden
Handys eine zweite App. Die Einträge bleiben in Blüte, übergeben werden nur die Tageswerte.

## Übergabe

`src/domain/widget.ts` packt die Werte in eine Adresse: Tag, zwölf Prozentwerte, Energie, offene Kalorien
und beim Training das Eiweiss. `src/ui/WidgetSync.tsx` ruft sie auf «Heute» auf, wenn sich etwas geändert hat.

| Handy   | Adresse                      | Empfänger                                   | Wann                       |
| ------- | ---------------------------- | ------------------------------------------- | -------------------------- |
| Android | `intent://widget/?…`         | `ReceiveActivity` in `android/`, unsichtbar | von selbst nach einem Tipp |
| iPhone  | `scriptable:///run/Bluete?…` | `src/widget/bluete.js` in Scriptable        | mit «Widget erneuern»      |

Beide zeigen nur die Blume auf durchsichtigem Grund. Auf dem iPhone geht das ab iOS 27.2
(`backgroundStyle` in Scriptable), ältere zeigen dahinter Weiss oder Schwarz.

Beide Empfänger prüfen jeden Wert, weil auch fremde Websites diese Adressen aufrufen können. Ist der Tag
vorbei, zeigen sie eine leere Blüte.

Form und Farben der Blüte stehen dreimal da: `src/ui/bloomGeometry.ts`, `BloomPainter.java` und
`bluete.js`. Ein Test vergleicht die Farben, die Form muss man von Hand nachziehen.

## Android-App

Ohne Bibliotheken und ohne Berechtigungen. Der Ablauf `.github/workflows/widget.yml` baut sie, spielt sie
auf einem Emulator zusammen mit Blüte in Chrome durch und legt App und Bilder als Artefakt ab.

Neue Version: `versionCode` und `versionName` in `android/app/build.gradle` erhöhen, das Artefakt als
Release `widget-X.Y` veröffentlichen und die Adresse in `src/screens/WidgetScreen.tsx` anpassen.

Unterschrieben wird mit dem Schlüssel aus den Geheimnissen `WIDGET_KEY` und `WIDGET_KEY_PASSWORD`. Ohne
denselben Schlüssel lässt sich eine installierte App nicht aktualisieren.

`node scripts/build-widget-pictures.mjs` zeichnet Symbol und Vorschau neu.
