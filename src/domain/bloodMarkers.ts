import { hasSickleCellDisease, type Conditions } from './conditions';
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
  | 'crp'
  | 'haematokrit'
  | 'erythrozyten'
  | 'mcv'
  | 'mch'
  | 'mchc'
  | 'rdw'
  | 'retikulozyten'
  | 'retikulozytenAbs'
  | 'hbs'
  | 'hbf'
  | 'leukozyten'
  | 'neutrophile'
  | 'lymphozyten'
  | 'thrombozyten'
  | 'ldh'
  | 'bilirubin'
  | 'haptoglobin'
  | 'transferrin'
  | 'kreatinin'
  | 'egfr'
  | 'alat';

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
  conditions?: Conditions;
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
  /** Nährstoffe, auf die es beim Essen ankommt. Nie einer, der gerade zu viel ist. */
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
  /** Bei Sichelzellkrankheit dauerhaft auf dieser Seite ausserhalb des üblichen Bereichs. */
  usualInSickleCell?: Side;
  /** Jenseits davon ist es auch bei Sichelzellkrankheit nicht mehr üblich. */
  sickleAlarm?: number;
  /** Stellen, auf die umgerechnete Werte gerundet werden, bevor eine Grenze zählt. */
  decimals?: number;
  /** Hinweis, der nur für bestimmte Personen gilt. */
  noteFor?: (person: Person) => string | undefined;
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
const isSickle = ({ conditions = {} }: Person) => hasSickleCellDisease(conditions);

/** Schlichter Normalbereich mit einem Satz für jede Seite. */
const normal = (min: number, max: number, low: string, high: string): readonly Band[] => [
  { below: min, level: 'beobachten', side: 'tief', text: low },
  { below: max * (1 + Number.EPSILON * 4), level: 'gut', text: 'Im normalen Bereich.' },
  above('beobachten', high, 'hoch'),
];

/**
 * Ferritin bei Sichelzellkrankheit: Entzündung und Transfusionen heben den Wert, ein normaler Wert
 * schliesst einen Mangel nicht aus. Ab 1000 wird die Leber auf Eisen untersucht (UK-Standards 2018).
 */
const SICKLE_FERRITIN: readonly Band[] = [
  {
    below: 30,
    level: 'abklaeren',
    side: 'tief',
    text: 'Spricht für einen Eisenmangel. Besprich das in der Praxis, bevor du Eisen nimmst.',
  },
  { below: 300, level: 'gut', text: 'Kein Hinweis auf zu viel Eisen.' },
  {
    below: 1000,
    level: 'beobachten',
    side: 'hoch',
    text: 'Bei Sichelzellkrankheit häufig, durch Entzündung oder Transfusionen. Entscheidend ist der Verlauf.',
  },
  above(
    'abklaeren',
    'Bleibt der Wert so hoch, gehört die Leber auf zu viel Eisen untersucht.',
    'hoch',
  ),
];

/** Übliche Werte im stabilen Zustand: HbSS 60 bis 90 g/l, bei HbSC höher (UK-Standards 2018). */
const SICKLE_HAEMOGLOBIN: readonly Band[] = [
  {
    below: 60,
    level: 'abklaeren',
    side: 'tief',
    text: 'Tiefer als bei Sichelzellkrankheit üblich. Melde dich heute noch in der Praxis.',
  },
  {
    below: 90,
    level: 'gut',
    text: 'Für Sichelzellkrankheit im üblichen Bereich. Entscheidend ist dein eigener Normalwert. Bei der milderen Form HbSC wäre das zu tief, dann melde dich in der Praxis.',
  },
  {
    below: 110,
    level: 'gut',
    text: 'Für Sichelzellkrankheit im üblichen Bereich. Entscheidend ist dein eigener Normalwert.',
  },
  above(
    'beobachten',
    'Höher als meist üblich. Bei milden Formen ist das normal, sonst besprich es in der Praxis.',
    'hoch',
  ),
];

/**
 * Das grosse Blutbild und was dazugehört. Bereiche für Erwachsene: gesundheit.gv.at, abgerufen im
 * Dezember 2026. Alle hängen vom Labor ab, darum geht der Bereich vom Befund vor. Untergrenzen für
 * Neutrophile und Blutplättchen unter Hydroxycarbamid: UK-Standards 2018, Kapitel 19.
 */
const BLOOD_COUNT: readonly Marker[] = [
  {
    id: 'haematokrit',
    label: 'Hämatokrit',
    about: 'Anteil der roten Blutkörperchen am Blut.',
    units: [
      { unit: '%', factor: 1 },
      { unit: 'l/l', factor: 100 },
    ],
    plausible: [8, 75],
    dependsOnLab: true,
    usualInSickleCell: 'tief',
    sickleAlarm: 18,
    bands: (person) =>
      normal(
        isMale(person) ? 43 : 38,
        isMale(person) ? 50 : 44,
        'Etwas tief, zusammen mit Hämoglobin beurteilen.',
        'Etwas hoch, oft wegen zu wenig Trinken.',
      ),
  },
  {
    id: 'erythrozyten',
    label: 'Erythrozyten',
    about: 'Zahl der roten Blutkörperchen.',
    units: [
      { unit: 'T/l', factor: 1 },
      { unit: 'Mio/µl', factor: 1 },
    ],
    plausible: [0.8, 9],
    dependsOnLab: true,
    usualInSickleCell: 'tief',
    bands: (person) =>
      normal(
        isMale(person) ? 4.5 : 4,
        isMale(person) ? 5.5 : 5,
        'Etwas tief, zusammen mit Hämoglobin beurteilen.',
        'Etwas hoch, zusammen mit Hämoglobin beurteilen.',
      ),
  },
  {
    id: 'mcv',
    label: 'MCV',
    about: 'Wie gross die roten Blutkörperchen im Schnitt sind.',
    units: [{ unit: 'fl', factor: 1 }],
    plausible: [40, 160],
    dependsOnLab: true,
    bands: () =>
      normal(
        85,
        101,
        'Kleine Blutkörperchen. Häufig fehlt Eisen, manchmal ist es angeboren.',
        'Grosse Blutkörperchen. Häufig fehlt B12 oder Folat, auch Alkohol kann der Grund sein.',
      ),
    noteFor: (person) =>
      isSickle(person)
        ? 'Hydroxycarbamid macht die Blutkörperchen grösser, das ist erwünscht. Steigt MCV ohne dieses Medikament, gehören Folat und B12 gemessen.'
        : undefined,
    low: { text: 'Lass Ferritin mitmessen, bevor du Eisen nimmst.', keys: ['Fe'] },
    high: { text: 'Lass B12 und Folat mitmessen.', keys: ['B12', 'B9'] },
  },
  {
    id: 'mch',
    label: 'MCH',
    about: 'Wie viel Hämoglobin in einem roten Blutkörperchen steckt.',
    units: [{ unit: 'pg', factor: 1 }],
    plausible: [10, 60],
    dependsOnLab: true,
    bands: () =>
      normal(26, 34, 'Tief, wie bei Eisenmangel.', 'Hoch, wie bei B12- oder Folatmangel.'),
  },
  {
    id: 'mchc',
    label: 'MCHC',
    about: 'Wie dicht das Hämoglobin in den Blutkörperchen gepackt ist.',
    units: [
      { unit: 'g/l', factor: 1 },
      { unit: 'g/dl', factor: 10 },
    ],
    plausible: [200, 450],
    dependsOnLab: true,
    bands: () => normal(320, 360, 'Etwas tief.', 'Etwas hoch.'),
  },
  {
    id: 'rdw',
    label: 'RDW',
    about: 'Wie unterschiedlich gross die roten Blutkörperchen sind.',
    units: [{ unit: '%', factor: 1 }],
    plausible: [8, 45],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
  },
  {
    id: 'retikulozyten',
    label: 'Retikulozyten',
    about: 'Junge rote Blutkörperchen. Sie zeigen, wie fleissig das Knochenmark arbeitet.',
    units: [
      { unit: '%', factor: 1 },
      { unit: '‰', factor: 0.1 },
    ],
    plausible: [0, 60],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    bands: (person) =>
      isSickle(person)
        ? [
            {
              below: 1,
              level: 'abklaeren',
              side: 'tief',
              text: 'Auffällig tief: Das Knochenmark kommt nicht nach. Melde dich heute noch in der Praxis.',
            },
            above('gut', 'Erhöht ist hier üblich, der Körper bildet laufend neues Blut.'),
          ]
        : normal(0.5, 1.5, 'Es werden wenig neue gebildet.', 'Es werden viele neue gebildet.'),
  },
  {
    id: 'retikulozytenAbs',
    label: 'Retikulozyten absolut',
    about: 'Zahl der jungen roten Blutkörperchen.',
    units: [{ unit: 'G/l', factor: 1 }],
    plausible: [0, 1000],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
  },
  {
    id: 'hbs',
    label: 'HbS',
    about: 'Anteil des Sichelzell-Hämoglobins.',
    units: [{ unit: '%', factor: 1 }],
    plausible: [0, 100],
    dependsOnLab: true,
    noteFor: () =>
      'Nach Transfusionen sinkt der Anteil. Welches Ziel für dich gilt, legt deine Praxis fest.',
  },
  {
    id: 'hbf',
    label: 'HbF',
    about: 'Hämoglobin aus der Zeit vor der Geburt. Es schützt vor dem Verformen der Zellen.',
    units: [{ unit: '%', factor: 1 }],
    plausible: [0, 100],
    dependsOnLab: true,
    noteFor: () => 'Hier ist mehr meist besser. Hydroxycarbamid kann den Anteil erhöhen.',
  },
  {
    id: 'leukozyten',
    label: 'Leukozyten',
    about: 'Weisse Blutkörperchen, die Zellen der Abwehr.',
    units: [
      { unit: 'G/l', factor: 1 },
      { unit: '/nl', factor: 1 },
      { unit: '/µl', factor: 0.001 },
    ],
    plausible: [0.1, 300],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    sickleAlarm: 20,
    bands: () =>
      normal(4, 10, 'Etwas tief, oft nach einem Infekt.', 'Erhöht, oft bei einem Infekt.'),
  },
  {
    id: 'neutrophile',
    label: 'Neutrophile',
    about: 'Die weissen Blutkörperchen, die Bakterien bekämpfen.',
    units: [
      { unit: 'G/l', factor: 1 },
      { unit: '/µl', factor: 0.001 },
    ],
    plausible: [0, 200],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    bands: () => [
      {
        below: 1,
        level: 'abklaeren',
        side: 'tief',
        text: 'Sehr tief, die Abwehr ist geschwächt. Melde dich heute noch in der Praxis.',
      },
      ...normal(1.9, 8, 'Etwas tief. Nochmals messen lassen.', 'Erhöht, oft bei einem Infekt.'),
    ],
  },
  {
    id: 'lymphozyten',
    label: 'Lymphozyten',
    about: 'Weisse Blutkörperchen, die sich Erreger merken.',
    units: [
      { unit: 'G/l', factor: 1 },
      { unit: '/µl', factor: 0.001 },
    ],
    plausible: [0, 200],
    dependsOnLab: true,
    bands: () => normal(1.2, 3.5, 'Etwas tief.', 'Erhöht, oft bei einem viralen Infekt.'),
  },
  {
    id: 'thrombozyten',
    label: 'Thrombozyten',
    about: 'Blutplättchen, sie stoppen Blutungen.',
    units: [
      { unit: 'G/l', factor: 1 },
      { unit: '/nl', factor: 1 },
      { unit: '/µl', factor: 0.001 },
    ],
    plausible: [1, 3000],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    bands: () => [
      {
        below: 80,
        level: 'abklaeren',
        side: 'tief',
        text: 'Deutlich zu tief, es kann leichter bluten. Melde dich heute noch in der Praxis.',
      },
      ...normal(150, 360, 'Etwas tief. Nochmals messen lassen.', 'Erhöht, oft bei Entzündung.'),
    ],
  },
  {
    id: 'ldh',
    label: 'LDH',
    about: 'Steigt, wenn Zellen zerfallen, zum Beispiel rote Blutkörperchen.',
    units: [{ unit: 'U/l', factor: 1 }],
    plausible: [30, 10000],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    bands: () => normal(125, 248, 'Tief, das hat keine Bedeutung.', 'Erhöht. Der Grund ist offen.'),
  },
  {
    id: 'bilirubin',
    label: 'Bilirubin',
    about: 'Entsteht beim Abbau von Hämoglobin. Viel davon färbt die Augen gelb.',
    units: [
      { unit: 'µmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 17.1 },
    ],
    plausible: [0.5, 900],
    dependsOnLab: true,
    usualInSickleCell: 'hoch',
    bands: () => [
      { below: 17.2, level: 'gut', text: 'Im normalen Bereich.' },
      above('beobachten', 'Erhöht, oft harmlos und vererbt. Lass es einordnen.', 'hoch'),
    ],
    noteFor: (person) =>
      isSickle(person)
        ? 'Ein deutlicher Sprung nach oben kann von Gallensteinen oder einer Krise kommen. Dann gehört es abgeklärt.'
        : undefined,
  },
  {
    id: 'haptoglobin',
    label: 'Haptoglobin',
    about: 'Bindet freies Hämoglobin. Zerfallen viele Blutkörperchen, ist es aufgebraucht.',
    units: [{ unit: 'g/l', factor: 1 }],
    plausible: [0, 10],
    dependsOnLab: true,
    usualInSickleCell: 'tief',
    bands: () => normal(0.3, 2, 'Tief, wie bei Blutabbau.', 'Erhöht, oft bei Entzündung.'),
  },
  {
    id: 'transferrin',
    label: 'Transferrinsättigung',
    about: 'Wie voll die Eisentransporter im Blut sind.',
    units: [{ unit: '%', factor: 1 }],
    plausible: [1, 100],
    dependsOnLab: true,
    bands: () => [
      { below: 16, level: 'beobachten', side: 'tief', text: 'Tief, wie bei Eisenmangel.' },
      { below: 45.001, level: 'gut', text: 'Im normalen Bereich.' },
      above('abklaeren', 'Hoch, das kann zu viel Eisen im Körper bedeuten.', 'hoch'),
    ],
    low: { text: 'Lass Ferritin mitmessen, bevor du Eisen nimmst.', keys: ['Fe'] },
    high: { text: 'Nimm kein zusätzliches Eisen, bis die Ursache klar ist.', keys: [] },
  },
  {
    id: 'kreatinin',
    label: 'Kreatinin',
    about: 'Zeigt, wie gut die Nieren filtern. Mit viel Muskeln ist es etwas höher.',
    units: [
      { unit: 'µmol/l', factor: 1 },
      { unit: 'mg/dl', factor: 88.4 },
    ],
    plausible: [10, 2000],
    decimals: 0,
    dependsOnLab: true,
    bands: (person) =>
      normal(
        44,
        isMale(person) ? 106 : 88,
        'Tief, das ist meist harmlos.',
        'Erhöht. Lass die Nieren prüfen.',
      ),
    noteFor: (person) =>
      isSickle(person)
        ? 'Bei Sichelzellkrankheit bleibt Kreatinin lange tief, auch wenn die Nieren schon leiden. Lass einmal im Jahr auch den Urin auf Eiweiss prüfen.'
        : undefined,
  },
  {
    id: 'egfr',
    label: 'eGFR',
    about: 'Berechnete Filterleistung der Nieren.',
    units: [{ unit: 'ml/min', factor: 1 }],
    plausible: [2, 250],
    bands: () => [
      {
        below: 60,
        level: 'abklaeren',
        side: 'tief',
        text: 'Die Nieren filtern zu wenig. Besprich auch Medikamente wie Ibuprofen.',
      },
      {
        below: 90,
        level: 'beobachten',
        side: 'tief',
        text: 'Leicht vermindert, im Alter häufig.',
      },
      above('gut', 'Die Nieren filtern gut.'),
    ],
  },
  {
    id: 'alat',
    label: 'ALAT (GPT)',
    about: 'Leberwert, steigt bei gereizter Leber.',
    units: [{ unit: 'U/l', factor: 1 }],
    plausible: [1, 10000],
    dependsOnLab: true,
    high: { text: 'Häufige Gründe sind Alkohol, Übergewicht und Medikamente.', keys: ['alcohol'] },
  },
];

const HAEMOLYSIS: readonly MarkerId[] = [
  'hbs',
  'hbf',
  'retikulozytenAbs',
  'ldh',
  'bilirubin',
  'haptoglobin',
];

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
    bands: (person) =>
      isSickle(person)
        ? SICKLE_FERRITIN
        : [
            { below: 15, level: 'abklaeren', side: 'tief', text: 'Der Eisenspeicher ist leer.' },
            {
              below: 30,
              level: 'abklaeren',
              side: 'tief',
              text: 'Eisenmangel, der Speicher ist klein.',
            },
            {
              below: 50,
              level: 'beobachten',
              side: 'tief',
              text: 'Reicht knapp, wenn du gesund bist.',
            },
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
      keys: ['alcohol'],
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
    bands: (person) =>
      isSickle(person)
        ? SICKLE_HAEMOGLOBIN
        : [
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
            above(
              'beobachten',
              'Etwas hoch, oft wegen Höhe, Rauchen oder zu wenig Trinken.',
              'hoch',
            ),
          ],
    low: {
      text: 'Häufig fehlt Eisen, manchmal B12 oder Folat. Lass Ferritin und B12 mitmessen.',
      keys: ['Fe', 'B12', 'B9'],
    },
    noteFor: (person) =>
      isSickle(person)
        ? 'Schreib dir deinen Wert aus einer guten Zeit auf. Fällt Hämoglobin rasch um 20 g/l oder mehr, brauchst du noch am selben Tag Hilfe.'
        : undefined,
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
    decimals: 0,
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
    high: { text: 'Zu viel Vitamin D treibt das Calcium im Blut hoch.', keys: [] },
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
    low: { text: 'Nimm kein zusätzliches Jod und lass fT4 und fT3 messen.', keys: [] },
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
      keys: [],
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
    bands: (person) =>
      isSickle(person)
        ? []
        : [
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
    noteFor: (person) =>
      isSickle(person)
        ? 'Bei Sichelzellkrankheit sagt HbA1c nichts aus: Die roten Blutkörperchen leben zu kurz, der Wert ist fälschlich tief. Nüchternglukose oder Fruktosamin sind besser.'
        : undefined,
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
    decimals: 1,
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
  ...BLOOD_COUNT,
];

/** Reihenfolge wie auf den meisten Befunden. */
export const MARKER_GROUPS: readonly (readonly [label: string, ids: readonly MarkerId[]])[] = [
  [
    'Rotes Blutbild',
    ['haemoglobin', 'haematokrit', 'erythrozyten', 'mcv', 'mch', 'mchc', 'rdw', 'retikulozyten'],
  ],
  ['Weisses Blutbild', ['leukozyten', 'neutrophile', 'lymphozyten', 'thrombozyten']],
  ['Hämoglobin-Formen und Blutabbau', HAEMOLYSIS],
  ['Eisen und Vitamine', ['ferritin', 'transferrin', 'b12', 'holotc', 'folat', 'vitaminD']],
  ['Hormone', ['tsh', 'ft4', 'testosteron', 'oestradiol', 'prolaktin', 'cortisol']],
  ['Fette und Zucker', ['ldl', 'hdl', 'triglyceride', 'hba1c', 'glukose']],
  ['Niere, Leber, Entzündung', ['kreatinin', 'egfr', 'alat', 'magnesium', 'crp']],
];

/** Hängt mit der Sichelzellkrankheit zusammen und steht dort zuoberst, sonst weiter hinten. */
export const groupsFor = (person: Person) =>
  isSickle(person)
    ? MARKER_GROUPS
    : MARKER_GROUPS.map(
        ([label, ids]) =>
          [
            label === 'Hämoglobin-Formen und Blutabbau' ? 'Blutabbau' : label,
            ids.filter((id) => id !== 'hbs' && id !== 'hbf'),
          ] as const,
      );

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

/**
 * Was bei Sichelzellkrankheit dauerhaft abweicht, soll nicht jedes Mal Alarm schlagen, ausser es
 * weicht sehr stark ab. Grenzen: Leukozyten im stabilen Zustand 12,2 ± 3,6 G/l (Antwi-Boasiako et
 * al., J Blood Med 2018, 208 Personen), darüber hinaus mehr als zwei Standardabweichungen.
 * Hämatokrit 18 % entspricht Hämoglobin 60 g/l, der Untergrenze der UK-Standards 2018.
 */
function softened(band: Band, { usualInSickleCell, sickleAlarm }: Marker): Band[] {
  if (!usualInSickleCell || band.side !== usualInSickleCell) return [band];
  const usual: Band = {
    ...band,
    level: 'beobachten',
    text: 'In diese Richtung weicht der Wert bei Sichelzellkrankheit oft dauerhaft ab. Ist er deutlich anders als sonst bei dir oder geht es dir nicht gut, melde dich in der Praxis.',
  };
  if (sickleAlarm === undefined) return [usual];
  const alarm: Band = {
    ...band,
    level: 'abklaeren',
    text: 'Auch für Sichelzellkrankheit ungewöhnlich. Melde dich heute noch in der Praxis.',
  };
  return usualInSickleCell === 'tief'
    ? [{ ...alarm, below: Math.min(sickleAlarm, band.below) }, usual]
    : [{ ...usual, below: sickleAlarm }, alarm];
}

/** 126 mg/dl Glukose sind 7,0 mmol/l und nicht 6,994: Sonst läge der Wert vor der Grenze. */
function roundedBase(marker: Marker, { value, unit }: BloodValue): number {
  const base = toBaseUnit(marker, value, unit);
  const isConverted = unitOf(marker, unit) !== marker.units[0];
  return isConverted && marker.decimals !== undefined
    ? Number(base.toFixed(marker.decimals))
    : base;
}

/** Rascher Abfall, der noch am selben Tag Hilfe braucht (UK-Standards 2018, Kapitel 14). */
const DANGEROUS_DROP = 20;
const VALUES_FOR_USUAL = 5;

/**
 * Vergleicht Hämoglobin mit dem eigenen Normalwert: dem mittleren der letzten Werte davor.
 * Erwartet die Werte nach Datum, den neuesten zuletzt.
 */
export function haemoglobinDrop(
  entries: readonly BloodValue[],
  person: Person,
): { usual: number; drop: number } | null {
  if (!isSickle(person)) return null;
  const marker = findMarker('haemoglobin');
  const values = entries
    .filter((entry) => entry.marker === 'haemoglobin')
    .map(({ value, unit }) => (marker ? toBaseUnit(marker, value, unit) : value));
  const latest = values.at(-1);
  const before = values
    .slice(0, -1)
    .slice(-VALUES_FOR_USUAL)
    .sort((a, b) => a - b);
  if (latest === undefined || before.length === 0) return null;
  const usual = before[Math.floor(before.length / 2)];
  const drop = usual - latest;
  return drop >= DANGEROUS_DROP ? { usual, drop } : null;
}

/** Ein Wert im üblichen Bereich ist trotzdem ein Alarm, wenn er gerade stark gefallen ist. */
const FALLEN: Pick<Band, 'level' | 'side' | 'text'> = {
  level: 'abklaeren',
  side: 'tief',
  text: 'Deutlich unter deinem eigenen Normalwert.',
};

/** Wie `rate`, aber mit Blick auf frühere Werte. Erwartet den neuesten Wert zuletzt. */
export function rateLatest(entries: readonly BloodValue[], person: Person): Rating | null {
  const latest = entries.at(-1);
  const rating = latest ? rate(latest, person) : null;
  if (!rating?.band || !haemoglobinDrop(entries, person)) return rating;
  return { ...rating, band: { ...rating.band, ...FALLEN } };
}

export function rate(entry: BloodValue, person: Person): Rating | null {
  const marker = findMarker(entry.marker);
  if (!marker) return null;
  const base = toBaseUnit(marker, entry.value, entry.unit);
  const hasLabRange = entry.labMin !== undefined || entry.labMax !== undefined;
  // Bei Sichelzellkrankheit wären normale Retikulozyten ein Alarmzeichen, das Labor weiss das nicht.
  const isMisleading = isSickle(person) && marker.id === 'retikulozyten';
  const useLab = marker.dependsOnLab && hasLabRange && !isMisleading;
  const plain = useLab
    ? labBands(entry, marker)
    : person.age >= ADULT_AGE
      ? (marker.bands?.(person) ?? [])
      : [];
  const bands = isSickle(person) ? plain.flatMap((band) => softened(band, marker)) : plain;
  // Der Bereich vom Befund steht in derselben Einheit, dort würde Runden verfälschen.
  const compared = useLab ? base : roundedBase(marker, entry);
  return {
    bands,
    band: bands.find(({ below }) => compared < below) ?? null,
    base,
    source: bands.length === 0 ? null : useLab ? 'labor' : 'leitlinie',
  };
}
