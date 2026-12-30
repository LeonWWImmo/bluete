import { ADULT_AGE, type Phase, type Sex } from './needs';
import type { ValueKey } from './nutrients';

export type MarkerId =
  | 'ferritin'
  | 'haemoglobin'
  | 'b12'
  | 'holotc'
  | 'folat'
  | 'vitaminD'
  | 'magnesium'
  | 'tsh'
  | 'ft4'
  | 'testosteron'
  | 'oestradiol'
  | 'prolaktin'
  | 'cortisol'
  | 'ldl'
  | 'hdl'
  | 'triglyceride'
  | 'hba1c'
  | 'glukose'
  | 'crp';

/** Ein Wert von einem Laborbefund, genau so gespeichert wie eingegeben. */
export interface BloodValue {
  id: string;
  marker: MarkerId;
  day: string;
  value: number;
  unit: string;
  /** Bereich vom eigenen Befund, in derselben Einheit. */
  labMin?: number;
  labMax?: number;
}

export interface Person {
  sex: Sex;
  age: number;
  phase: Phase;
}

export type Level = 'gut' | 'beobachten' | 'abklaeren';
export type Side = 'tief' | 'hoch';

/** Bereich bis unter `below`, in der Grundeinheit. */
export interface Band {
  below: number;
  level: Level;
  side?: Side;
  text: string;
}

export interface MarkerUnit {
  unit: string;
  /** Umrechnung in die Grundeinheit: Wert × factor + offset. */
  factor: number;
  offset?: number;
}

export interface Advice {
  text: string;
  /** Nährstoffe, die hier eine Rolle spielen. */
  keys: readonly ValueKey[];
}

export interface Marker {
  id: MarkerId;
  label: string;
  about: string;
  /** Die erste Einheit ist die Grundeinheit. */
  units: readonly MarkerUnit[];
  /** Ausserhalb davon stimmt meist die Einheit nicht. */
  plausible: readonly [min: number, max: number];
  /** Fehlt er, zählt nur der Bereich vom eigenen Befund. */
  bands?: (person: Person) => readonly Band[];
  /** Je nach Messmethode verschieden: Dann geht der Bereich vom Befund vor. */
  dependsOnLab?: boolean;
  /** Worauf es bei der Blutentnahme ankommt. */
  timing?: string;
  low?: Advice;
  high?: Advice;
}

const above = (level: Level, text: string, side?: Side): Band => ({
  below: Infinity,
  level,
  text,
  ...(side && { side }),
});

const isMale = ({ sex }: Person) => sex === 'm';

/**
 * Grenzwerte für Erwachsene. Quellen, abgerufen im Dezember 2026:
 * Ferritin, Hämoglobin, B12: mediX Guidelines Eisenmangel und Vitamin-B12-Mangel (2023),
 *   Ferritin oben: EASL 2022, Hämoglobin oben, Testosteron, Folat, CRP: gesundheit.gv.at.
 * Holo-TC: Ars Medici 18/2012. Vitamin D: EEK/BAG und Universitätsspital Basel.
 * TSH: Ars Medici 1/2023, ab 70 Jahren DEGAM. Testosteron unten beim Mann: EAU.
 * LDL: AGLA 2023 (niedriges Risiko), Triglyceride und LDL ab 4,9: ESC/EAS 2019.
 * HbA1c und Nüchternglukose: SGED/ADA.
 */
export const MARKERS: readonly Marker[] = [
  {
    id: 'ferritin',
    label: 'Ferritin',
    about: 'Zeigt, wie voll dein Eisenspeicher ist.',
    units: [
      { unit: 'µg/l', factor: 1 },
      { unit: 'ng/ml', factor: 1 },
    ],
    plausible: [1, 5000],
    bands: (person) => [
      { below: 15, level: 'abklaeren', side: 'tief', text: 'Der Eisenspeicher ist leer.' },
      { below: 30, level: 'abklaeren', side: 'tief', text: 'Eisenmangel, der Speicher ist klein.' },
      { below: 50, level: 'beobachten', side: 'tief', text: 'Reicht knapp, wenn du gesund bist.' },
      {
        below: !isMale(person) && person.phase !== 'danach' ? 200 : 300,
        level: 'gut',
        text: 'Der Eisenspeicher ist gut gefüllt.',
      },
      above('abklaeren', 'Hoch. Das kann Entzündung, Leber oder zu viel Eisen sein.', 'hoch'),
    ],
    timing: 'Bei einer Entzündung ist Ferritin zu hoch. Lass CRP gleich mitmessen.',
    low: {
      text: 'Iss öfter Hülsenfrüchte, Kürbiskerne oder rotes Fleisch, mit etwas Saurem dazu. Kaffee und Tee mit Abstand trinken. Eisentabletten erst nach Absprache.',
      keys: ['Fe'],
    },
    high: {
      text: 'Nimm kein zusätzliches Eisen, bis die Ursache klar ist, und lass die Transferrinsättigung messen.',
      keys: ['Fe', 'alcohol'],
    },
  },
  {
    id: 'haemoglobin',
    label: 'Hämoglobin',
    about: 'Der Farbstoff, der im Blut den Sauerstoff trägt.',
    units: [
      { unit: 'g/l', factor: 1 },
      { unit: 'g/dl', factor: 10 },
    ],
    plausible: [30, 250],
    bands: (person) => [
      {
        below: 80,
        level: 'abklaeren',
        side: 'tief',
        text: 'Sehr tief. Melde dich heute noch in der Praxis.',
      },
      {
        below: isMale(person) ? 130 : 120,
        level: 'abklaeren',
        side: 'tief',
        text: 'Das ist eine Blutarmut. Die Ursache gehört abgeklärt.',
      },
      { below: isMale(person) ? 170 : 150, level: 'gut', text: 'Im normalen Bereich.' },
      above('beobachten', 'Etwas hoch, oft wegen Höhe, Rauchen oder zu wenig Trinken.', 'hoch'),
    ],
    low: {
      text: 'Häufig fehlt Eisen, manchmal B12 oder Folat. Lass Ferritin und B12 mitmessen.',
      keys: ['Fe', 'B12', 'B9'],
    },
  },
  {
    id: 'b12',
    label: 'Vitamin B12',
    about: 'Gesamtes B12 im Blut, wichtig für Blut und Nerven.',
    units: [
      { unit: 'pmol/l', factor: 1 },
      { unit: 'pg/ml', factor: 0.738 },
      { unit: 'ng/l', factor: 0.738 },
    ],
    plausible: [20, 5000],
    dependsOnLab: true,
    bands: () => [
      { below: 150, level: 'abklaeren', side: 'tief', text: 'Spricht für einen Mangel.' },
      {
        below: 250,
        level: 'beobachten',
        side: 'tief',
        text: 'Graubereich. Holo-TC oder Methylmalonsäure schaffen Klarheit.',
      },
      above('gut', 'Gut versorgt.'),
    ],
    timing: 'Die Antibabypille und Folsäuremangel können den Wert zu tief erscheinen lassen.',
    low: {
      text: 'B12 steckt fast nur in tierischem Essen. Wer vegan isst, braucht ein Präparat.',
      keys: ['B12'],
    },
  },
  {
    id: 'holotc',
    label: 'Holo-TC',
    about: 'Aktives B12, zeigt einen Mangel früher als das gesamte B12.',
    units: [{ unit: 'pmol/l', factor: 1 }],
    plausible: [2, 1000],
    dependsOnLab: true,
    bands: () => [
      { below: 35, level: 'abklaeren', side: 'tief', text: 'Spricht für einen B12-Mangel.' },
      {
        below: 50,
        level: 'beobachten',
        side: 'tief',
        text: 'Graubereich. In einigen Monaten nochmals messen.',
      },
      above('gut', 'Ein Mangel ist unwahrscheinlich.'),
    ],
    low: {
      text: 'B12 steckt fast nur in tierischem Essen. Wer vegan isst, braucht ein Präparat.',
      keys: ['B12'],
    },
  },
  {
    id: 'folat',
    label: 'Folat',
    about: 'Folsäure im Serum, nötig für neue Zellen.',
    units: [
      { unit: 'nmol/l', factor: 1 },
      { unit: 'ng/ml', factor: 2.266 },
      { unit: 'µg/l', factor: 2.266 },
    ],
    plausible: [0.5, 200],
    dependsOnLab: true,
    bands: () => [
      { below: 4.1, level: 'abklaeren', side: 'tief', text: 'Spricht für einen Folatmangel.' },
      above('gut', 'Kein Hinweis auf einen Mangel.'),
    ],
    low: {
      text: 'Iss mehr Hülsenfrüchte, grünes Gemüse und Nüsse. Lass B12 mitmessen, bevor du Folsäure nimmst.',
      keys: ['B9'],
    },
  },
  {
    id: 'vitaminD',
    label: 'Vitamin D',
    about: '25-OH-Vitamin-D, der Speicher aus Sonne, Essen und Präparaten.',
    units: [
      { unit: 'nmol/l', factor: 1 },
      { unit: 'ng/ml', factor: 2.496 },
      { unit: 'µg/l', factor: 2.496 },
    ],
    plausible: [4, 600],
    bands: () => [
      { below: 25, level: 'abklaeren', side: 'tief', text: 'Schwerer Mangel.' },
      {
        below: 50,
        level: 'beobachten',
        side: 'tief',
        text: 'Nicht ausreichend, im Winter sehr häufig.',
      },
      { below: 220, level: 'gut', text: 'Ausreichend versorgt.' },
      above('abklaeren', 'Zu hoch. Setz Präparate ab und lass es prüfen.', 'hoch'),
    ],
    timing: 'Ende Winter ist der Wert am tiefsten, Ende Sommer am höchsten.',
    low: {
      text: 'Essen allein gleicht das kaum aus. Von April bis September hilft Sonne auf Armen und Gesicht, im Winter ein Präparat nach Absprache.',
      keys: ['D'],
    },
    high: { text: 'Zu viel Vitamin D treibt das Calcium im Blut hoch.', keys: ['D'] },
  },
  {
    id: 'magnesium',
    label: 'Magnesium',
    about: 'Im Serum steckt nur etwa ein Prozent deines Magnesiums.',
    units: [{ unit: 'mmol/l', factor: 1 }],
    plausible: [0.2, 3],
    dependsOnLab: true,
    timing: 'Ein normaler Wert schliesst einen Mangel nicht aus.',
    low: { text: 'Kürbiskerne, Haferflocken, Nüsse und Hülsenfrüchte liefern viel.', keys: ['Mg'] },
    high: { text: 'Lass Präparate weg und die Nieren prüfen.', keys: [] },
  },
  {
    id: 'tsh',
    label: 'TSH',
    about: 'Der Taktgeber der Schilddrüse. Hoch heisst: Sie arbeitet zu wenig.',
    units: [
      { unit: 'mU/l', factor: 1 },
      { unit: 'µU/ml', factor: 1 },
    ],
    plausible: [0.001, 200],
    dependsOnLab: true,
    bands: ({ age }) => [
      { below: 0.1, level: 'abklaeren', side: 'tief', text: 'Spricht für eine Überfunktion.' },
      {
        below: 0.4,
        level: 'abklaeren',
        side: 'tief',
        text: 'Tief, das kann eine Überfunktion sein.',
      },
      { below: age > 70 ? 5 : 4.0001, level: 'gut', text: 'Die Schilddrüse arbeitet normal.' },
      {
        below: 10,
        level: 'beobachten',
        side: 'hoch',
        text: 'Leicht erhöht. Zuerst nochmals messen.',
      },
      above('abklaeren', 'Spricht für eine Unterfunktion.', 'hoch'),
    ],
    timing: 'Am besten morgens messen. Biotin aus Haar-Präparaten verfälscht das Ergebnis.',
    low: { text: 'Nimm kein zusätzliches Jod und lass fT4 und fT3 messen.', keys: ['I'] },
    high: {
      text: 'Achte auf genug Jod und Selen aus dem Essen, aber dosiere Jod nie auf eigene Faust hoch. Lass fT4 mitmessen.',
      keys: ['I', 'Se'],
    },
  },
  {
    id: 'ft4',
    label: 'fT4',
    about: 'Das Hormon, das die Schilddrüse freisetzt.',
    units: [
      { unit: 'pmol/l', factor: 1 },
      { unit: 'ng/dl', factor: 12.87 },
    ],
    plausible: [1, 150],
    dependsOnLab: true,
    low: { text: 'Zusammen mit TSH zeigt es eine Unterfunktion.', keys: ['I', 'Se'] },
    high: {
      text: 'Zusammen mit TSH zeigt es eine Überfunktion. Nimm kein zusätzliches Jod.',
      keys: ['I'],
    },
  },
  {
    id: 'testosteron',
    label: 'Testosteron',
    about: 'Gesamtes Testosteron im Blut.',
    units: [
      { unit: 'nmol/l', factor: 1 },
      { unit: 'ng/ml', factor: 3.467 },
      { unit: 'µg/l', factor: 3.467 },
    ],
    plausible: [0.05, 150],
    dependsOnLab: true,
    bands: (person) =>
      isMale(person)
        ? [
            {
              below: 12,
              level: 'beobachten',
              side: 'tief',
              text: 'Tief. Erst ein zweiter Wert am Morgen, nüchtern, sagt etwas aus.',
            },
            { below: 34.7, level: 'gut', text: 'Im normalen Bereich.' },
            above('abklaeren', 'Ungewöhnlich hoch.', 'hoch'),
          ]
        : [
            { below: 3, level: 'gut', text: 'Nicht erhöht.' },
            above('abklaeren', 'Erhöht, zum Beispiel beim PCO-Syndrom.', 'hoch'),
          ],
    timing: 'Nüchtern zwischen 7 und 10 Uhr messen, bei tiefem Wert an einem zweiten Tag nochmals.',
    low: {
      text: 'Genug essen, Schlaf, Krafttraining und bei Übergewicht Abnehmen helfen am meisten. Zink bringt nur etwas, wenn es fehlt.',
      keys: ['Zn', 'B6', 'alcohol'],
    },
    high: { text: 'Lass die Ursache abklären. Mit Essen lässt sich das nicht beheben.', keys: [] },
  },
  {
    id: 'oestradiol',
    label: 'Östradiol',
    about: 'Das wichtigste Östrogen, auch für die Knochen.',
    units: [
      { unit: 'pmol/l', factor: 1 },
      { unit: 'pg/ml', factor: 3.671 },
      { unit: 'ng/l', factor: 3.671 },
    ],
    plausible: [5, 20000],
    dependsOnLab: true,
    timing:
      'Hängt stark vom Zyklustag ab. Trag den Bereich ein, der auf dem Befund zu deinem Tag steht.',
    low: {
      text: 'Zu wenig Essen bei viel Training kann ein Grund sein. Lass es abklären.',
      keys: ['Ca', 'D'],
    },
    high: { text: 'Besprich den Wert in der Praxis.', keys: [] },
  },
  {
    id: 'prolaktin',
    label: 'Prolaktin',
    about: 'Kann erhöht den Zyklus und das Testosteron stören.',
    units: [
      { unit: 'mU/l', factor: 1 },
      { unit: 'µg/l', factor: 21.2 },
      { unit: 'ng/ml', factor: 21.2 },
    ],
    plausible: [5, 100000],
    dependsOnLab: true,
    timing: 'Stress, Sport und Schlaf heben den Wert. Etwa zwei Stunden nach dem Aufstehen messen.',
    high: {
      text: 'Zuerst in Ruhe nochmals messen, auch Medikamente können der Grund sein.',
      keys: [],
    },
    low: { text: 'Besprich den Wert in der Praxis.', keys: [] },
  },
  {
    id: 'cortisol',
    label: 'Cortisol',
    about: 'Das Stresshormon, morgens am höchsten.',
    units: [
      { unit: 'nmol/l', factor: 1 },
      { unit: 'µg/dl', factor: 27.59 },
    ],
    plausible: [5, 3000],
    dependsOnLab: true,
    timing: 'Nur mit der Uhrzeit aussagekräftig, meist um 8 Uhr. Die Pille erhöht den Wert.',
    low: { text: 'Ein tiefer Morgenwert gehört abgeklärt.', keys: [] },
    high: {
      text: 'Ein einzelner hoher Wert sagt wenig. Bleibt er hoch, gehört er abgeklärt.',
      keys: [],
    },
  },
  {
    id: 'ldl',
    label: 'LDL-Cholesterin',
    about: 'Lagert sich in den Gefässen ab. Tiefer ist besser.',
    units: [
      { unit: 'mmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 1 / 38.67 },
    ],
    plausible: [0.2, 20],
    bands: () => [
      { below: 2.6, level: 'gut', text: 'Im Zielbereich bei niedrigem Risiko.' },
      { below: 4.9, level: 'beobachten', side: 'hoch', text: 'Über dem Zielwert von 2,6 mmol/l.' },
      above('abklaeren', 'Stark erhöht, oft vererbt.', 'hoch'),
    ],
    timing: 'Mit Diabetes, Bluthochdruck, Rauchen oder Herzkrankheit gelten tiefere Ziele.',
    high: {
      text: 'Weniger Butter, Rahm, Käse und Wurst, mehr Hafer, Hülsenfrüchte, Nüsse und Rapsöl.',
      keys: ['satFat', 'fiber', 'ala'],
    },
  },
  {
    id: 'hdl',
    label: 'HDL-Cholesterin',
    about: 'Tiefe Werte gehen mit einem höheren Risiko für das Herz einher.',
    units: [
      { unit: 'mmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 1 / 38.67 },
    ],
    plausible: [0.1, 6],
    bands: (person) => [
      {
        below: isMale(person) ? 1 : 1.2,
        level: 'beobachten',
        side: 'tief',
        text: 'Tief. Das zählt zusammen mit den anderen Blutfetten.',
      },
      above('gut', 'Im guten Bereich.'),
    ],
    low: {
      text: 'Bewegung, Rauchstopp und ein gesundes Gewicht heben den Wert.',
      keys: ['omega3', 'sugar'],
    },
  },
  {
    id: 'triglyceride',
    label: 'Triglyceride',
    about: 'Fette, die nach Zucker, Alkohol und üppigem Essen steigen.',
    units: [
      { unit: 'mmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 1 / 88.57 },
    ],
    plausible: [0.1, 100],
    bands: () => [
      { below: 1.7, level: 'gut', text: 'Im guten Bereich.' },
      { below: 10, level: 'beobachten', side: 'hoch', text: 'Erhöht. Nüchtern nochmals messen.' },
      above(
        'abklaeren',
        'Sehr hoch, das kann die Bauchspeicheldrüse entzünden. Melde dich rasch in der Praxis.',
        'hoch',
      ),
    ],
    timing: 'Nach dem Essen ist der Wert höher, darum nüchtern messen.',
    high: {
      text: 'Weniger Alkohol, süsse Getränke und Weissmehl, dafür mehr Bewegung und fetten Fisch.',
      keys: ['sugar', 'alcohol', 'omega3'],
    },
  },
  {
    id: 'hba1c',
    label: 'HbA1c',
    about: 'Der durchschnittliche Blutzucker der letzten zwei bis drei Monate.',
    units: [
      { unit: '%', factor: 1 },
      { unit: 'mmol/mol', factor: 0.09148, offset: 2.152 },
    ],
    plausible: [3, 20],
    bands: () => [
      { below: 5.7, level: 'gut', text: 'Normaler Blutzucker.' },
      {
        below: 6.5,
        level: 'beobachten',
        side: 'hoch',
        text: 'Vorstufe von Diabetes. Jetzt lässt sich viel erreichen.',
      },
      above('abklaeren', 'Im Bereich von Diabetes. Lass es bestätigen.', 'hoch'),
    ],
    timing: 'Bei Blutarmut oder Eisenmangel ist der Wert weniger zuverlässig.',
    high: {
      text: 'Bewegung, mehr Ballaststoffe, weniger süsse Getränke und bei Übergewicht Abnehmen senken den Wert.',
      keys: ['fiber', 'sugar'],
    },
  },
  {
    id: 'glukose',
    label: 'Nüchternglukose',
    about: 'Blutzucker nach mindestens acht Stunden ohne Essen.',
    units: [
      { unit: 'mmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 1 / 18.016 },
    ],
    plausible: [1, 60],
    bands: () => [
      {
        below: 3,
        level: 'abklaeren',
        side: 'tief',
        text: 'Gefährlich tief. Nimm sofort Zucker und hol Hilfe.',
      },
      { below: 3.9, level: 'abklaeren', side: 'tief', text: 'Unterzuckert.' },
      { below: 5.6, level: 'gut', text: 'Normaler Blutzucker.' },
      {
        below: 7,
        level: 'beobachten',
        side: 'hoch',
        text: 'Leicht erhöht, eine Vorstufe von Diabetes.',
      },
      {
        below: 14,
        level: 'abklaeren',
        side: 'hoch',
        text: 'Im Bereich von Diabetes. Lass es bestätigen.',
      },
      above('abklaeren', 'Sehr hoch. Melde dich heute noch in der Praxis.', 'hoch'),
    ],
    timing: 'Nur nüchtern gemessen gelten diese Grenzen.',
    low: { text: 'Nimmst du Medikamente gegen Diabetes, besprich die Dosis.', keys: [] },
    high: {
      text: 'Bewegung, mehr Ballaststoffe und weniger süsse Getränke senken den Wert.',
      keys: ['fiber', 'sugar'],
    },
  },
  {
    id: 'crp',
    label: 'CRP',
    about: 'Steigt bei Entzündungen, auch bei einer Erkältung.',
    units: [
      { unit: 'mg/l', factor: 1 },
      { unit: 'mg/dl', factor: 10 },
    ],
    plausible: [0, 700],
    dependsOnLab: true,
    bands: () => [
      { below: 10, level: 'gut', text: 'Keine deutliche Entzündung.' },
      {
        below: 100,
        level: 'beobachten',
        side: 'hoch',
        text: 'Erhöht. Nach zwei bis drei Wochen nochmals messen.',
      },
      above('abklaeren', 'Stark erhöht. Melde dich heute noch in der Praxis.', 'hoch'),
    ],
    high: { text: 'Der Grund ist meist ein Infekt, nicht das Essen.', keys: [] },
  },
];

export const MARKER_GROUPS: readonly (readonly [label: string, ids: readonly MarkerId[]])[] = [
  ['Hormone', ['tsh', 'ft4', 'testosteron', 'oestradiol', 'prolaktin', 'cortisol']],
  ['Eisen und Blut', ['ferritin', 'haemoglobin', 'b12', 'holotc', 'folat']],
  ['Fette und Zucker', ['ldl', 'hdl', 'triglyceride', 'hba1c', 'glukose']],
  ['Weitere', ['vitaminD', 'magnesium', 'crp']],
];

export const findMarker = (id: string | undefined) => MARKERS.find((marker) => marker.id === id);

const unitOf = (marker: Marker, unit: string) =>
  marker.units.find((entry) => entry.unit === unit) ?? marker.units[0];

export function toBaseUnit(marker: Marker, value: number, unit: string): number {
  const { factor, offset = 0 } = unitOf(marker, unit);
  return value * factor + offset;
}

export function fromBaseUnit(marker: Marker, value: number, unit: string): number {
  const { factor, offset = 0 } = unitOf(marker, unit);
  return (value - offset) / factor;
}

export const isPlausible = (marker: Marker, value: number, unit: string) => {
  const base = toBaseUnit(marker, value, unit);
  return base >= marker.plausible[0] && base <= marker.plausible[1];
};

function labBands({ unit, labMin, labMax }: BloodValue, marker: Marker): Band[] {
  const base = (limit: number) => toBaseUnit(marker, limit, unit);
  const inside = 'Im Bereich deines Labors.';
  return [
    ...(labMin === undefined
      ? []
      : [
          {
            below: base(labMin),
            level: 'abklaeren',
            side: 'tief',
            text: 'Unter dem Bereich deines Labors.',
          } as const,
        ]),
    // Die obere Grenze gehört auf Befunden noch zum Bereich.
    ...(labMax === undefined
      ? [above('gut', inside)]
      : [
          { below: base(labMax) * (1 + Number.EPSILON * 4), level: 'gut', text: inside } as const,
          above('abklaeren', 'Über dem Bereich deines Labors.', 'hoch'),
        ]),
  ];
}

export interface Rating {
  /** Leer, wenn es keinen Bereich gibt, mit dem sich vergleichen lässt. */
  bands: readonly Band[];
  band: Band | null;
  /** Wert in der Grundeinheit. */
  base: number;
  source: 'labor' | 'leitlinie' | null;
}

export function rate(entry: BloodValue, person: Person): Rating | null {
  const marker = findMarker(entry.marker);
  if (!marker) return null;
  const base = toBaseUnit(marker, entry.value, entry.unit);
  const hasLabRange = entry.labMin !== undefined || entry.labMax !== undefined;
  const useLab = marker.dependsOnLab && hasLabRange;
  const bands = useLab
    ? labBands(entry, marker)
    : person.age >= ADULT_AGE
      ? (marker.bands?.(person) ?? [])
      : [];
  return {
    bands,
    band: bands.find(({ below }) => base < below) ?? null,
    base,
    source: bands.length === 0 ? null : useLab ? 'labor' : 'leitlinie',
  };
}
