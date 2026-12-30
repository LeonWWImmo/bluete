import type { MarkerId } from './bloodMarkers';
import type { Sex } from './needs';
import type { ValueKey } from './nutrients';

export type ThemeId =
  | 'schilddruese'
  | 'sexualhormone'
  | 'stress'
  | 'blutzucker'
  | 'saettigung'
  | 'schlaf'
  | 'calcium'
  | 'blutbildung'
  | 'blutfette'
  | 'blutdruck'
  | 'energie'
  | 'knochen'
  | 'abwehr';

export type ThemeKind = 'hormon' | 'koerper';

export interface Theme {
  id: ThemeId;
  kind: ThemeKind;
  label: string;
  /** Kurz genug für die Beschriftung am Blütenblatt. */
  petalLabel: string;
  /** Bei Frauen und Männern steht ein anderes Hormon im Vordergrund. */
  forWomen?: { label: string; petalLabel: string };
  intro: string;
  /**
   * Was der Nährstoff hier tut. Der Wortlaut folgt wo möglich den in der EU und der Schweiz
   * zugelassenen Aussagen (Verordnung (EU) 432/2012), bei Ballaststoffen und Fetten der DGE und
   * der WHO, sonst dem Lehrbuchwissen über den Aufbau der Hormone.
   */
  roles: readonly (readonly [key: ValueKey, role: string])[];
  /** Blutwerte, die zeigen, wie es wirklich steht. */
  markers: readonly MarkerId[];
  /** Was ausser Nährstoffen zählt. */
  habit: string;
  habitForWomen?: string;
}

export const THEMES: readonly Theme[] = [
  {
    id: 'schilddruese',
    kind: 'hormon',
    label: 'Schilddrüsenhormone',
    petalLabel: 'Schilddrüse',
    intro: 'T3 und T4 steuern, wie viel Energie dein Körper verbraucht.',
    roles: [
      ['I', 'Baustein von T3 und T4'],
      ['Se', 'nötig, um T4 in das aktive T3 umzuwandeln'],
    ],
    markers: ['tsh', 'ft4'],
    habit:
      'Koch mit jodiertem Salz und wähle Brot, das damit gebacken ist. Hoch dosiertes Jod kann der Schilddrüse schaden, nimm es nur nach Absprache.',
  },
  {
    id: 'sexualhormone',
    kind: 'hormon',
    label: 'Testosteron',
    petalLabel: 'Testosteron',
    forWomen: { label: 'Östrogen und Progesteron', petalLabel: 'Östrogen' },
    intro: 'Die Sexualhormone beeinflussen Muskeln, Knochen, Stimmung und Fruchtbarkeit.',
    roles: [
      ['kcal', 'bei zu wenig Energie fährt der Körper diese Hormone herunter'],
      ['Zn', 'trägt zu einem normalen Testosteronspiegel und zur Fruchtbarkeit bei'],
      ['B6', 'hilft, die Hormontätigkeit zu regulieren'],
      ['B5', 'wird für den Aufbau von Steroidhormonen gebraucht'],
    ],
    markers: ['testosteron', 'oestradiol', 'prolaktin'],
    habit: 'Iss genug: Wer viel trainiert und lange zu wenig isst, kann den Hormonhaushalt stören.',
    habitForWomen: 'Bleibt die Periode ungewollt aus, gehört das abgeklärt.',
  },
  {
    id: 'stress',
    kind: 'hormon',
    label: 'Cortisol und Adrenalin',
    petalLabel: 'Cortisol',
    intro: 'Die Stresshormone halten dich wach und leistungsfähig. Danach braucht es Erholung.',
    roles: [
      ['B5', 'wird für den Aufbau von Cortisol gebraucht'],
      ['C', 'nötig, um Adrenalin zu bilden'],
      ['Mg', 'trägt zur normalen Funktion des Nervensystems bei'],
    ],
    markers: ['cortisol'],
    habit: 'Cortisol hängt vor allem von Schlaf, Belastung und Tageszeit ab, weniger vom Essen.',
  },
  {
    id: 'schlaf',
    kind: 'hormon',
    label: 'Serotonin und Melatonin',
    petalLabel: 'Schlaf',
    intro: 'Serotonin wirkt auf die Stimmung. Daraus entsteht nachts Melatonin für den Schlaf.',
    roles: [
      ['protein', 'liefert Tryptophan, den Ausgangsstoff'],
      ['B6', 'nötig, um daraus Serotonin zu bilden'],
      ['Mg', 'trägt zur normalen psychischen Funktion bei'],
    ],
    markers: [],
    habit: 'Tageslicht am Morgen und Dunkelheit am Abend steuern Melatonin stärker als das Essen.',
  },
  {
    id: 'blutzucker',
    kind: 'hormon',
    label: 'Insulin',
    petalLabel: 'Insulin',
    intro: 'Insulin bringt den Zucker aus dem Blut in die Zellen.',
    roles: [
      ['fiber', 'lassen den Blutzucker langsamer steigen'],
      ['protein', 'bremst den Anstieg, wenn es mit auf dem Teller ist'],
    ],
    markers: ['glukose', 'hba1c'],
    habit:
      'Bewegung nach dem Essen senkt den Blutzucker. Süsse Getränke treiben ihn am schnellsten hoch.',
  },
  {
    id: 'saettigung',
    kind: 'hormon',
    label: 'Hunger und Sättigung',
    petalLabel: 'Sättigung',
    intro: 'Ghrelin macht hungrig. GLP-1, PYY und Leptin melden, dass es reicht.',
    roles: [
      ['protein', 'löst die Sättigungssignale am stärksten aus'],
      ['fiber', 'halten länger satt'],
      ['kcal', 'zu wenig Energie lässt Ghrelin steigen'],
    ],
    markers: [],
    habit: 'Zu wenig Schlaf macht hungriger. Iss langsam, das Signal braucht etwa 20 Minuten.',
  },
  {
    id: 'calcium',
    kind: 'hormon',
    label: 'Vitamin D und Parathormon',
    petalLabel: 'Vitamin D',
    intro: 'Vitamin D wirkt wie ein Hormon. Zusammen mit dem Parathormon hält es Calcium im Lot.',
    roles: [
      ['D', 'Vorstufe des aktiven Hormons'],
      ['Ca', 'bei zu wenig steigt das Parathormon und holt es aus den Knochen'],
      ['Mg', 'nötig, um Vitamin D zu aktivieren'],
    ],
    markers: ['vitaminD'],
    habit: 'Vitamin D bildet vor allem die Haut an der Sonne, im Winter reicht das hier kaum.',
  },
  {
    id: 'blutbildung',
    kind: 'koerper',
    label: 'Blutbildung',
    petalLabel: 'Blut',
    intro: 'Rote Blutkörperchen tragen den Sauerstoff. Fehlt ein Baustein, wirst du müde.',
    roles: [
      ['Fe', 'Baustein von Hämoglobin und roten Blutkörperchen'],
      ['B12', 'nötig für die Bildung roter Blutkörperchen'],
      ['B9', 'nötig für die Blutbildung'],
      ['B6', 'hilft bei der Bildung roter Blutkörperchen'],
    ],
    markers: ['haemoglobin', 'ferritin', 'b12', 'folat'],
    habit:
      'Trink Kaffee und Tee mit Abstand zum Essen, sie hemmen die Aufnahme von Eisen. Saures wie Früchte oder Sauerkraut fördert sie.',
  },
  {
    id: 'blutfette',
    kind: 'koerper',
    label: 'Blutfette',
    petalLabel: 'Blutfette',
    intro:
      'LDL-Cholesterin lagert sich in den Gefässen ab. Die Wahl der Fette wirkt direkt darauf.',
    roles: [
      ['satFat', 'weniger davon hilft, das Cholesterin normal zu halten'],
      ['fiber', 'aus Hafer und Hülsenfrüchten binden sie Cholesterin'],
      ['ala', 'hilft, das Cholesterin normal zu halten'],
      ['omega3', 'gut für das Herz'],
    ],
    markers: ['ldl', 'hdl', 'triglyceride'],
    habit: 'Ersetze Butter, Rahm und Wurst öfter durch Rapsöl, Nüsse und Fisch.',
  },
  {
    id: 'blutdruck',
    kind: 'koerper',
    label: 'Blutdruck',
    petalLabel: 'Blutdruck',
    intro: 'Zu hoher Druck schadet Herz und Nieren, lange ohne dass man es merkt.',
    roles: [
      ['salt', 'weniger davon hilft, den Blutdruck normal zu halten'],
      ['K', 'hilft, den Blutdruck normal zu halten'],
    ],
    markers: [],
    habit:
      'Das meiste Salz steckt in Brot, Käse, Wurst und Fertigem. Alkohol erhöht den Blutdruck.',
  },
  {
    id: 'energie',
    kind: 'koerper',
    label: 'Energie und Muskeln',
    petalLabel: 'Muskeln',
    intro: 'Aus Essen wird Kraft. Dafür braucht es Eiweiss und die richtigen Helfer.',
    roles: [
      ['protein', 'erhält Muskeln und baut sie auf'],
      ['Mg', 'trägt zur normalen Funktion der Muskeln bei'],
      ['B1', 'trägt zum Energiestoffwechsel bei'],
      ['B2', 'trägt zum Energiestoffwechsel bei'],
      ['B3', 'trägt zum Energiestoffwechsel bei'],
    ],
    markers: ['magnesium'],
    habit: 'Verteil das Eiweiss auf mehrere Mahlzeiten und gib den Muskeln regelmässig einen Reiz.',
  },
  {
    id: 'knochen',
    kind: 'koerper',
    label: 'Knochen',
    petalLabel: 'Knochen',
    intro: 'Sie werden ein Leben lang umgebaut und brauchen Nachschub.',
    roles: [
      ['Ca', 'Baustein der Knochen'],
      ['D', 'nötig, damit Calcium in die Knochen kommt'],
      ['protein', 'trägt zur Erhaltung der Knochen bei'],
    ],
    markers: ['vitaminD'],
    habit: 'Gehen, Treppen und Krafttraining halten Knochen fest.',
  },
  {
    id: 'abwehr',
    kind: 'koerper',
    label: 'Abwehr',
    petalLabel: 'Abwehr',
    intro: 'Das Immunsystem erneuert laufend Zellen und reagiert empfindlich auf Lücken.',
    roles: [
      ['C', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['D', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['Zn', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['Se', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['A', 'trägt zur normalen Funktion des Immunsystems bei'],
    ],
    markers: ['leukozyten', 'crp'],
    habit: 'Schlaf und Bewegung zählen hier mindestens so viel wie einzelne Vitamine.',
  },
];

export const findTheme = (id: string | undefined) => THEMES.find((theme) => theme.id === id);

/** Beschriftung passend zur Person. */
export const labelsOf = ({ label, petalLabel, forWomen }: Theme, sex: Sex) =>
  sex === 'w' && forWomen ? forWomen : { label, petalLabel };

const ONLY_WOMEN: readonly MarkerId[] = ['oestradiol'];
const ONLY_MEN: readonly MarkerId[] = ['testosteron'];
export const markersOf = ({ id, markers }: Theme, sex: Sex) =>
  id === 'sexualhormone'
    ? markers.filter((marker) => !(sex === 'w' ? ONLY_MEN : ONLY_WOMEN).includes(marker))
    : markers;
