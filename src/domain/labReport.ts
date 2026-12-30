import { isPlausible, MARKERS, type Marker, type MarkerId } from './bloodMarkers';
import { isDayKey } from './days';
import type { TextLine } from './recipeText';

export interface LabFinding {
  marker: MarkerId;
  value: number;
  unit: string;
  labMin?: number;
  labMax?: number;
}

export interface LabReport {
  day: string | null;
  findings: LabFinding[];
}

/** Bezeichnungen auf Befunden, auch Abkürzungen und Englisch. Die genauere steht zuerst. */
const NAMES: readonly (readonly [MarkerId, RegExp])[] = [
  ['hba1c', /hb\s?a\s?1\s?c|glyk.*h[äa]moglobin/i],
  ['mchc', /\bmchc\b/i],
  ['mch', /\bmch\b|\bhbe\b/i],
  ['mcv', /\bmcv\b/i],
  ['rdw', /\brdw\b|\bevb\b|erythrozytenverteil/i],
  ['hbs', /h[äa]moglobin\s?s\b|\bhb\s?s\b/i],
  ['hbf', /h[äa]moglobin\s?f\b|\bhb\s?f\b/i],
  ['haemoglobin', /h[äa]e?moglobin|\bhb\b|\bhgb\b/i],
  ['haematokrit', /h[äa]e?matokrit|hematocrit|\bhkt?\b|\bhct\b/i],
  ['retikulozyten', /retikulo[zc]yten|reticulo[cz]ytes?|\breti\b/i],
  ['erythrozyten', /erythro[zc]yten|erythrocytes?|\bery\b|\brbc\b/i],
  ['neutrophile', /neutrophile|neutrophils?|\bneut\b/i],
  ['lymphozyten', /lympho[zc]yten|lymphocytes?/i],
  ['leukozyten', /leuko[zc]yten|leukocytes?|\bleuk?\b|\bwbc\b/i],
  ['thrombozyten', /thrombo[zc]yten|platelets?|\bthrombo\b|\bplt\b/i],
  ['transferrin', /transferrin.{0,3}s[äa]ttigung|transferrin saturation|\btsat\b/i],
  ['ferritin', /ferritin/i],
  ['holotc', /holo.?t(?:c|ranscobalamin)/i],
  ['b12', /b\s?12\b|cobalamin/i],
  ['folat', /fols[äa]ure|folat\b|folate/i],
  ['vitaminD', /vitamin\s?d|25.{0,4}oh|calcidiol/i],
  ['ldh', /\bldh\b|laktatdehydrogenase/i],
  ['bilirubin', /bilirubin(?!.*(?:direkt|konj))/i],
  ['haptoglobin', /haptoglobin/i],
  ['kreatinin', /kreatinin(?!.*clearance)|creatinine/i],
  ['egfr', /\be?gfr\b/i],
  ['alat', /\balat\b|\balt\b|\bgpt\b/i],
  ['crp', /\bcrp\b|c-reaktiv/i],
  ['tsh', /\btsh\b/i],
  ['ft4', /\bft\s?4\b|freies t4|thyroxin/i],
  ['testosteron', /testosteron/i],
  ['oestradiol', /[öo]e?stradiol/i],
  ['prolaktin', /prola[kc]tin/i],
  ['cortisol', /[ck]ortisol/i],
  ['ldl', /\bldl\b/i],
  ['hdl', /\bhdl\b/i],
  ['triglyceride', /trigl[yi][cz]eride?/i],
  ['magnesium', /magnesium/i],
  ['glukose', /glu[kc]ose|blutzucker/i],
];

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
const RANGE = new RegExp(`(${NUMBER})\\s*(?:-|–|—|bis)\\s*(${NUMBER})`);
const BELOW = new RegExp(`(?:<|≤|bis)\\s*(${NUMBER})`);
const ABOVE = new RegExp(`(?:>|≥|ab)\\s*(${NUMBER})`);
/** "05" war einmal "0.5", der Punkt geht beim Lesen leicht verloren. */
const toNumber = (text: string) => Number(text.replace(',', '.').replace(/^0(?=\d+$)/, '0.'));

/** Fehlt der Punkt unten, fehlt er auch oben: "05-20" ist "0.5-2.0". */
const toRange = (min: string, max: string) =>
  /^0\d$/.test(min) && /^\d{2}$/.test(max)
    ? [toNumber(min), Number(max) / 10]
    : [toNumber(min), toNumber(max)];

/** Schreibweisen derselben Einheit auf einen Nenner bringen, auch "ug" statt "µg". */
const plainUnit = (unit: string) =>
  unit
    .toLowerCase()
    .replace(/μ/g, 'µ')
    .replace(/^u(?=g|mol|l)/, 'µ')
    .replace(/liter/g, 'l')
    .replace(/\s/g, '')
    .replace(/giga\/l|10[\^*]?9\/l|tsd\/µl|k\/µl|10[\^*]?3\/µl/, 'g/l')
    .replace(/tera\/l|10[\^*]?12\/l|mio\/µl|m\/µl|10[\^*]?6\/µl/, 't/l');

/** "G/l" heisst bei Zellen Giga, nicht Gramm. Darum zählt nur, was der Blutwert kennt. */
function unitIn(text: string, marker: Marker): string | undefined {
  const compact = plainUnit(text);
  return [...marker.units]
    .sort((a, b) => plainUnit(b.unit).length - plainUnit(a.unit).length)
    .find(({ unit }) => compact.includes(plainUnit(unit)))?.unit;
}

function readLine(line: string, marker: Marker, name: RegExp): LabFinding | null {
  const rest = line.slice((name.exec(line)?.index ?? 0) + (name.exec(line)?.[0].length ?? 0));
  const range = RANGE.exec(rest);
  const withoutRange = range ? rest.replace(range[0], ' ') : rest;
  const [below, above] = [BELOW.exec(withoutRange), ABOVE.exec(withoutRange)];
  const limit = range ? null : (below ?? above);
  const values = (limit ? withoutRange.replace(limit[0], ' ') : withoutRange)
    // Zahlen, die zu einer Einheit gehören: "10^9/l", "10*12/l".
    .replace(/10\s?[\^*]\s?\d+|\bx\s?10\S*/gi, ' ')
    .match(new RegExp(NUMBER, 'g'));
  if (!values) return null;
  const value = toNumber(values[0]);
  const known = unitIn(rest, marker);
  // Ohne lesbare Einheit gilt die erste, mit der der Wert überhaupt möglich ist.
  const unit = known ?? marker.units.find((entry) => isPlausible(marker, value, entry.unit))?.unit;
  if (!unit || !isPlausible(marker, value, unit)) return null;
  const [min, max] = range
    ? toRange(range[1], range[2])
    : [above ? toNumber(above[1]) : undefined, below ? toNumber(below[1]) : undefined];
  const isRange = min === undefined || max === undefined || min < max;
  return {
    marker: marker.id,
    value,
    unit,
    ...(isRange && marker.dependsOnLab && min !== undefined && { labMin: min }),
    ...(isRange && marker.dependsOnLab && max !== undefined && { labMax: max }),
  };
}

const DATE = /\b(\d{1,2})\s?[./]\s?(\d{1,2})\s?[./]\s?((?:20)?\d{2})\b/g;
/** Steht oft auf derselben Zeile wie die Entnahme. */
const BIRTH = /(?:geb|birth|jahrgang)[^\d]*(?:\d[\d./ ]*)?/gi;
const TAKEN = /entnahme|abnahme|eingang|collected|material/i;
const pad = (text: string) => text.padStart(2, '0');

function readDay(lines: readonly string[], today: string): string | null {
  const dates = lines
    .map((line) => line.replace(BIRTH, ' '))
    .flatMap((line) =>
      [...line.matchAll(DATE)].map(([, day, month, year]) => ({
        day: `${year.length === 2 ? `20${year}` : year}-${pad(month)}-${pad(day)}`,
        isTaken: TAKEN.test(line),
      })),
    )
    .filter(({ day }) => isDayKey(day) && day <= today);
  return (dates.find(({ isTaken }) => isTaken) ?? dates[0])?.day ?? null;
}

/** Sucht in jeder Zeile eines Laborbefunds einen bekannten Blutwert. Geprüft wird von Hand. */
export function parseLabReport(input: readonly TextLine[], today: string): LabReport {
  const lines = input.map(({ text }) => text);
  const findings = new Map<MarkerId, LabFinding>();
  for (const line of lines) {
    const entry = NAMES.find(([, name]) => name.test(line));
    if (!entry) continue;
    const [id, name] = entry;
    const marker = MARKERS.find((candidate) => candidate.id === id);
    const isAbsolute = id === 'retikulozyten' && /abs|g\/l|giga/i.test(line);
    const target = isAbsolute ? MARKERS.find((m) => m.id === 'retikulozytenAbs') : marker;
    if (!target || findings.has(target.id)) continue;
    // Anteile der weissen Blutkörperchen in Prozent sind nicht die Zellzahl.
    const isShare = ['neutrophile', 'lymphozyten'].includes(id) && /%/.test(line);
    const finding = isShare ? null : readLine(line, target, name);
    if (finding) findings.set(target.id, finding);
  }
  return { day: readDay(lines, today), findings: [...findings.values()] };
}
