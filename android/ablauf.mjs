/** Steuert Chrome auf dem Emulator: Widget verbinden, Mahlzeit eintragen, Widget ansehen. */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';

const out = process.argv[2];
const adb = (...args) => execFileSync('adb', args, { maxBuffer: 1 << 26 });
const shot = (name) => writeFileSync(`${out}/${name}.png`, adb('exec-out', 'screencap', '-p'));
const front = () =>
  /topResumedActivity=.* (\S+)\/\S+/.exec(String(adb('shell', 'dumpsys activity activities')))?.[1];
const widget = () => {
  adb('shell', 'uiautomator', 'dump', '/sdcard/ansicht.xml');
  return /content-desc="(\d+ % Energie[^"]*)"/.exec(
    String(adb('shell', 'cat', '/sdcard/ansicht.xml')),
  )?.[1];
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** Nach dem Tipp verschwindet Chrome vielleicht kurz, darum nicht auf die Seite warten. */
const tap = (target) => Promise.race([target.click().catch(() => undefined), wait(2500)]);

const browser = await chromium.connectOverCDP('http://localhost:9222');
const page = browser
  .contexts()[0]
  .pages()
  .find((entry) => entry.url().includes('4180'));
await page.getByRole('button', { name: 'Loslegen' }).click();
await page.goto('http://localhost:4180/#/widget');
await tap(page.getByRole('button', { name: 'Verbinden' }));
await wait(1500);
shot('6-aus-chrome-verbunden');
console.log('Nach dem Verbinden vorne:', front());
expect(front()).toBe('io.github.leonwwimmo.bluete.widget');

// Zurück in die Web-App, essen und nichts weiter tun.
adb(
  'shell',
  'am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.android.chrome',
);
await wait(1500);
await page.goto('http://localhost:4180/#/backen');
await page.getByRole('link', { name: /Bananenbrot/ }).click();
await tap(page.getByRole('button', { name: 'Gegessen, eintragen' }));
const eaten = Date.now();
await wait(4000);
shot('7-nach-dem-eintragen');
console.log('Nach dem Eintragen vorne:', front());
expect(front()).toBe('com.android.chrome');
adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
await wait(2000);
shot('8-widget-aus-der-app');
const text = widget();
console.log('Widget:', text, `(${Date.now() - eaten} ms nach dem Eintragen)`);
expect(text).toMatch(/^[1-9]\d* % Energie/);

// Tipp aufs Widget öffnet die App.
adb('shell', 'input', 'tap', '230', '500');
await wait(5000);
shot('9-tipp-aufs-widget');
console.log('Nach dem Tipp vorne:', front());
expect(front()).toBe('com.android.chrome');
process.exit(0);
