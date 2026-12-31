// Blüte, Widget für das iPhone. Läuft in der App Scriptable, das Skript muss "Bluete" heissen.
// Die Werte kommen aus der Blüte-App ("Widget erneuern") und bleiben auf dem iPhone.

const COLORS = [
  // Spitze, Ansatz, Mineralstoff. Reihenfolge und Farben wie in der App.
  ['#fbd5d6', '#e07f97', 0],
  ['#dcd3f6', '#9580cf', 1],
  ['#fcdccb', '#e88d7c', 0],
  ['#d2d6f7', '#7f8bd0', 1],
  ['#f9c9d3', '#d56b8c', 0],
  ['#e4d0f2', '#a578c4', 1],
  ['#fde2c4', '#eb9b74', 0],
  ['#d6dcf8', '#8597d3', 1],
  ['#fbd0cd', '#dd7383', 0],
  ['#ddd0f5', '#8d74c9', 1],
  ['#f9d6e0', '#d97fa3', 0],
  ['#d9d5f7', '#9187cf', 1],
];

function petalPath(r, w) {
  return (
    `M0 0C${-w * 0.55} ${-r * 0.22} ${-w * 1.12} ${-r * 0.74} ${-w * 0.42} ${-r * 0.94}` +
    `Q${-w * 0.16} ${-r * 1.012} 0 ${-r * 0.965}Q${w * 0.16} ${-r * 1.012} ${w * 0.42} ${-r * 0.94}` +
    `C${w * 1.12} ${-r * 0.74} ${w * 0.55} ${-r * 0.22} 0 0Z`
  );
}

function bloomSvg(shares, energy) {
  const radius = 164;
  const inner = radius * 0.24;
  const widthOf = (index) => 0.31 * (COLORS[index][2] ? 1.06 : 1);
  const outline = COLORS.map(
    (_, index) =>
      `<path transform="rotate(${index * 30})" d="${petalPath(radius, widthOf(index) * radius)}" ` +
      'fill="none" stroke="#c9d8cc" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="4 5"/>',
  );
  const petals = shares
    .map((percent, index) => ({ share: percent / 100, index }))
    .sort((a, b) => COLORS[b.index][2] - COLORS[a.index][2])
    .map(({ share, index }) => {
      const [tip, base] = COLORS[index];
      const length = inner + (radius - inner) * share;
      const width = widthOf(index) * length * (0.72 + 0.28 * share);
      return (
        `<linearGradient id="f${index}" gradientUnits="userSpaceOnUse" x1="0" y1="${-length * 0.2}" ` +
        `x2="0" y2="${-length}"><stop offset="0" stop-color="${base}"/><stop offset="1" ` +
        `stop-color="${tip}"/></linearGradient><path transform="rotate(${index * 30})" ` +
        `d="${petalPath(length, width)}" fill="url(#f${index})"/>`
      );
    });
  const stamens = Array.from({ length: 36 }, (_, index) => {
    const angle = (index * Math.PI) / 18;
    const isReached = index * 100 < energy * 36;
    return (
      `<circle cx="${Math.sin(angle) * 38}" cy="${-Math.cos(angle) * 38}" ` +
      `r="${isReached ? 2.6 : 1.7}" fill="${isReached ? '#b9762a' : '#d9bd6d'}"/>`
    );
  });
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="-174 -174 348 348">' +
    outline.join('') +
    petals.join('') +
    '<circle r="45" fill="#f5d98b"/>' +
    stamens.join('') +
    `<text y="6" font-family="Georgia,serif" font-size="${energy > 99 ? 22 : 27}" ` +
    `text-anchor="middle" fill="#12382c">${energy} %</text><text y="21" font-size="12" ` +
    'font-family="-apple-system,sans-serif" text-anchor="middle" fill="#12382c">Energie</text></svg>'
  );
}

/** Jede Website kann das Skript mit eigenen Werten starten. Darum gilt nur, was genau passt. */
function readDay(query) {
  const numberOf = (text, min, max) => {
    if (!/^-?\d{1,6}$/.test(text || '')) throw new Error('Unbekannte Werte');
    return Math.min(max, Math.max(min, Number(text)));
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(query.d || '')) throw new Error('Unbekannter Tag');
  const shares = (query.s || '').split(',').map((text) => numberOf(text, 0, 100));
  if (shares.length !== COLORS.length) throw new Error('Unbekannte Blüte');
  return {
    day: query.d,
    shares,
    energy: numberOf(query.e, 0, 999),
    open: numberOf(query.o, -20000, 20000),
    protein: numberOf(query.p, 0, 20000),
    target: numberOf(query.z, 0, 20000),
  };
}

const dayKey = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
const thousands = (value) => String(value).replace(/\B(?=(\d{3})+$)/g, '’');

const files = FileManager.local();
const pathOf = (name) => files.joinPath(files.documentsDirectory(), `bluete-${name}`);

/** Zeichnet in der App. Im Widget wäre dafür zu wenig Speicher. */
async function draw(svg, name) {
  const view = new WebView();
  await view.loadHTML('<canvas id="c" width="480" height="480"></canvas>');
  const source = Data.fromString(svg).toBase64String();
  const picture = await view.evaluateJavaScript(
    `const image = new Image();
     image.onload = () => {
       const canvas = document.getElementById('c');
       canvas.getContext('2d').drawImage(image, 0, 0, 480, 480);
       completion(canvas.toDataURL('image/png').split(',')[1]);
     };
     image.onerror = () => completion('');
     image.src = 'data:image/svg+xml;base64,${source}';`,
    true,
  );
  if (!picture) throw new Error('Das Bild liess sich nicht zeichnen');
  files.writeImage(pathOf(name), Image.fromData(Data.fromBase64String(picture)));
}

function buildWidget(family) {
  const saved = files.fileExists(pathOf('tag.json'))
    ? JSON.parse(files.readString(pathOf('tag.json')))
    : null;
  // Nach Mitternacht beginnt die Blüte von vorne.
  const day = saved && saved.day === dayKey(new Date()) ? saved : null;
  const energy = day ? day.energy : 0;
  const widget = new ListWidget();
  const midnight = new Date();
  midnight.setHours(24, 1, 0, 0);
  widget.refreshAfterDate = midnight;

  if (String(family).startsWith('accessory')) {
    widget.addText(`Blüte ${energy} %`);
    return widget;
  }
  widget.backgroundColor = new Color('#12382c');
  widget.setPadding(8, 8, 8, 8);
  if (!saved) {
    const hint = widget.addText('Tippe in Blüte auf «Verbinden»');
    hint.textColor = new Color('#fdf1ea');
    return widget;
  }
  const picture = files.readImage(pathOf(day ? 'heute.png' : 'leer.png'));
  if (family !== 'medium') {
    widget.addImage(picture).centerAlignImage();
    return widget;
  }
  const row = widget.addStack();
  row.centerAlignContent();
  row.addImage(picture).imageSize = new Size(138, 138);
  row.addSpacer(12);
  const column = row.addStack();
  column.layoutVertically();
  const line = (text, font, color) => {
    const element = column.addText(text);
    element.font = font;
    element.textColor = new Color(color);
  };
  const headline = !day
    ? 'Noch nichts eingetragen'
    : day.open >= 0
      ? `Noch ${thousands(day.open)} kcal offen`
      : `${thousands(-day.open)} kcal über dem Ziel`;
  line(headline, new Font('Georgia', 20), '#fdf1ea');
  if (day && day.target > 0) {
    column.addSpacer(6);
    line(`Eiweiss ${day.protein} von ${day.target} g`, Font.systemFont(14), '#c9d8cc');
  }
  row.addSpacer();
  return widget;
}

const query = args.queryParameters || {};
if (config.runsInApp && query.d) {
  const day = readDay(query);
  await draw(bloomSvg(day.shares, day.energy), 'heute.png');
  await draw(
    bloomSvg(
      COLORS.map(() => 0),
      0,
    ),
    'leer.png',
  );
  files.writeString(pathOf('tag.json'), JSON.stringify(day));
}
const widget = buildWidget(config.widgetFamily);
Script.setWidget(widget);
if (config.runsInApp) await widget.presentSmall();
Script.complete();
