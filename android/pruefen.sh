#!/usr/bin/env bash
# Spielt auf dem Emulator durch, was auf dem Handy passiert, und macht von jedem Schritt ein Bild.
set -euo pipefail
out=bilder-widget
mkdir -p "$out"
apk=fertig/bluete-widget.apk
app=io.github.leonwwimmo.bluete.widget

shot() { sleep "${2:-2}"; adb exec-out screencap -p > "$out/$1.png"; }
screen() { adb shell uiautomator dump /sdcard/ansicht.xml > /dev/null; adb shell cat /sdcard/ansicht.xml; }
# Tippt auf die Mitte des ersten Elements mit diesem Text.
tap() {
  local bounds
  bounds=$(screen | grep -oE "(text|content-desc)=\"($1)\"[^>]*bounds=\"[^\"]*\"" | head -1 | grep -oE '[0-9]+' | tail -4 | tr '\n' ' ')
  [ -n "$bounds" ] || { echo "Nicht gefunden: $1"; screen > "$out/fehler.xml"; shot fehler 0; return 1; }
  set -- $bounds
  adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
}
send() { adb shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '$1'" > /dev/null; }

adb install -r "$apk"
today=$(adb shell date +%F | tr -d '\r')
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard

adb shell am start -W -n "$app/.MainActivity"
shot 1-nicht-verbunden
send "bluete://widget/?v=1&d=$today&s=92,34,100,63,28,48,7,51,42,38,84,22&e=40&o=1697&p=74&z=142&neu=1"
shot 2-verbunden
screen | grep -q 'Verbunden' || { echo 'Nicht verbunden'; exit 1; }
tap 'Auf den Startbildschirm'
sleep 3
shot 3-frage 0
tap 'Add to home screen|Add automatically|ADD AUTOMATICALLY|Add'
sleep 2
adb shell input keyevent KEYCODE_HOME
shot 4-startbildschirm 4
screen | grep -q '40 % Energie' || { echo 'Widget fehlt'; exit 1; }

# Wie nach einer Mahlzeit: neue Werte, ohne dass man die App sieht.
send "bluete://widget/?v=1&d=$today&s=100,80,100,95,90,88,76,97,85,79,100,64&e=93&o=182&p=131&z=142"
shot 5-nach-der-mahlzeit 3
screen | grep -q '93 % Energie' || { echo 'Widget wurde nicht neu gezeichnet'; exit 1; }

# Fremde oder kaputte Adressen ändern nichts.
send "bluete://widget/?v=1&d=$today&s=1,2&e=zwei"
send "bluete://widget/"
sleep 2
screen | grep -q '93 % Energie' || { echo 'Kaputte Adresse hat etwas verändert'; exit 1; }

# Dasselbe mit der echten Web-App in Chrome.
adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome
adb reverse tcp:4180 tcp:4180
adb shell "am start -a android.intent.action.VIEW -d 'http://localhost:4180/' com.android.chrome" > /dev/null
sleep 8
adb forward tcp:9222 localabstract:chrome_devtools_remote
node android/ablauf.mjs "$out" || { shot fehler-chrome 0; exit 1; }
echo 'Alles in Ordnung'
