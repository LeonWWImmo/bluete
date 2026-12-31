import { describe, expect, it } from 'vitest';
import { PETAL_COLORS } from '../ui/bloomGeometry';
import painter from '../../android/app/src/main/java/io/github/leonwwimmo/bluete/widget/BloomPainter.java?raw';
import script from '../widget/bluete.js?raw';
import { emptyTotals } from './meals';
import { dailyNeeds } from './needs';
import { NUTRIENTS } from './nutrients';
import { androidWidgetUrl, iphoneWidgetUrl, widgetQuery } from './widget';

const { targets } = dailyNeeds({
  sex: 'w',
  birthYear: 1996,
  heightCm: 168,
  weightKg: 62,
  activity: 1.6,
  goal: 'halten',
});
const day = '2026-12-31';
const totals = { ...emptyTotals(), kcal: targets.kcal / 2, C: targets.C * 3, Fe: targets.Fe / 4 };
const query = widgetQuery({ day, totals, targets, showsProtein: true });

describe('Werte fürs Widget', () => {
  it('enthalten nur Prozente, Kalorien und Eiweiss', () => {
    const values = new URLSearchParams(query);
    expect([...values.keys()]).toEqual(['v', 'd', 's', 'e', 'o', 'p', 'z']);
    expect(values.get('s')).toBe('100,0,0,0,0,25,0,0,0,0,0,0');
    expect(values.get('e')).toBe('50');
    expect(Number(values.get('z'))).toBe(Math.round(targets.protein));
  });

  it('nennen das Eiweiss nur beim Training', () => {
    expect(widgetQuery({ day, totals, targets, showsProtein: false })).toMatch(/&z=0$/);
  });

  it('gehen auf Android nur an die eigene App', () => {
    const url = androidWidgetUrl(query, 'https://example.org/#/widget/fehlt');
    expect(url).toContain(`intent://widget/?${query}#Intent;scheme=bluete;`);
    expect(url).toContain('package=io.github.leonwwimmo.bluete.widget;');
    expect(url).toContain('fallback_url=https%3A%2F%2Fexample.org%2F%23%2Fwidget%2Ffehlt;end');
    expect(iphoneWidgetUrl(query)).toBe(`scriptable:///run/Bluete?${query}`);
  });
});

describe('Widgets', () => {
  it('haben auf beiden Handys dieselben Farben wie die App', () => {
    const inJava = [...painter.matchAll(/\{0xFF(\w{6}), 0xFF(\w{6}), (\d)\}/g)];
    const inScript = [...script.matchAll(/\['#(\w{6})', '#(\w{6})', (\d)\]/g)];
    const expected = NUTRIENTS.map(({ key, group }) => [
      ...PETAL_COLORS[key].map((color) => color.slice(1).toLowerCase()),
      group === 'mineral' ? '1' : '0',
    ]);
    const read = (rows: RegExpMatchArray[]) =>
      rows.map((row) => row.slice(1).map((value) => value.toLowerCase()));
    expect(read(inJava)).toEqual(expected);
    expect(read(inScript)).toEqual(expected);
  });
});

/** So viel von Scriptable, wie das Skript braucht. */
function runScript(files: Map<string, string>, values: object, family: string | null) {
  const texts: string[] = [];
  const images: string[] = [];
  const element = () => ({ centerAlignImage: () => undefined });
  const stack = {
    addText: (text: string) => (texts.push(text), element()),
    addImage: (image: string) => (images.push(image), element()),
    addSpacer: () => undefined,
    addStack: () => stack,
    centerAlignContent: () => undefined,
    layoutVertically: () => undefined,
    setPadding: () => undefined,
    presentSmall: () => Promise.resolve(),
  };
  const drawn: string[] = [];
  const scope = {
    args: { queryParameters: values },
    config: { runsInApp: family === null, widgetFamily: family },
    Color: Object.assign(function Color() {}, { dynamic: () => ({}) }),
    Font: Object.assign(function Font() {}, { systemFont: () => ({}) }),
    Size: function Size() {},
    ListWidget: function ListWidget() {
      return stack;
    },
    Script: { setWidget: () => undefined, complete: () => undefined },
    Data: {
      fromString: (text: string) => (drawn.push(text), { toBase64String: () => btoa('svg') }),
      fromBase64String: (text: string) => text,
    },
    Image: { fromData: (data: string) => data },
    WebView: class {
      loadHTML = () => Promise.resolve();
      evaluateJavaScript = () => Promise.resolve(`bild ${drawn.length}`);
    },
    FileManager: {
      local: () => ({
        documentsDirectory: () => 'ordner',
        joinPath: (folder: string, name: string) => `${folder}/${name}`,
        fileExists: (path: string) => files.has(path),
        readString: (path: string) => files.get(path),
        readImage: (path: string) => files.get(path),
        writeString: (path: string, text: string) => files.set(path, text),
        writeImage: (path: string, image: string) => files.set(path, image),
      }),
    },
  };
  const AsyncFunction = (async () => undefined).constructor as FunctionConstructor;
  const run = new AsyncFunction(...Object.keys(scope), script);
  return (run(...Object.values(scope)) as Promise<void>).then(() => ({ texts, images, drawn }));
}

describe('Skript für das iPhone', () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const valuesOf = (date: string) =>
    Object.fromEntries(
      new URLSearchParams(widgetQuery({ day: date, totals, targets, showsProtein: true })),
    );

  it('zeichnet in der App und zeigt das Bild danach im Widget', async () => {
    const files = new Map<string, string>();
    const { drawn } = await runScript(files, valuesOf(today), null);
    expect(drawn[0]).toContain('50 %');
    const small = await runScript(files, {}, 'small');
    expect(small.images).toEqual(['bild 1']);
    const medium = await runScript(files, {}, 'medium');
    // Nur die Blüte, in jeder Grösse.
    expect(medium.images).toEqual(['bild 1']);
    expect(medium.texts).toEqual([]);
  });

  it('beginnt am nächsten Tag von vorne', async () => {
    const files = new Map<string, string>();
    await runScript(files, valuesOf('2026-01-01'), null);
    const { images, texts } = await runScript(files, {}, 'medium');
    expect(images).toEqual(['bild 2']);
    expect(texts).toEqual([]);
  });

  it('nimmt keine fremden Werte an', async () => {
    const files = new Map<string, string>();
    const bad = { ...valuesOf(today), e: '<script>' };
    await expect(runScript(files, bad, null)).rejects.toThrow('Unbekannte Werte');
    await expect(runScript(files, { ...valuesOf(today), s: '1,2' }, null)).rejects.toThrow();
    expect(files.size).toBe(0);
    expect((await runScript(files, {}, 'small')).texts).toHaveLength(1);
  });
});
