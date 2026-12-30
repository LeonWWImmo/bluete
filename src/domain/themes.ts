import type { MarkerId } from './bloodMarkers';
import type { ValueKey } from './nutrients';

export type ThemeId =
  | 'schilddruese'
  | 'sexualhormone'
  | 'stress'
  | 'blutbildung'
  | 'blutfette'
  | 'blutzucker'
  | 'blutdruck'
  | 'energie'
  | 'knochen'
  | 'abwehr';

export interface Theme {
  id: ThemeId;
  label: string;
  intro: string;
  /**
   * Was der Nährstoff hier tut. Der Wortlaut folgt den in der EU und der Schweiz zugelassenen
   * Aussagen (Verordnung (EU) 432/2012), bei Ballaststoffen und Fetten der DGE und der WHO.
   */
  roles: readonly (readonly [key: ValueKey, role: string])[];
  /** Was ausser Nährstoffen zählt. */
  habit: string;
  habitForWomen?: string;
  markers: readonly MarkerId[];
}

export const THEMES: readonly Theme[] = [
  {
    id: 'schilddruese',
    label: 'Schilddrüse',
    intro: 'Ihre Hormone steuern, wie viel Energie dein Körper verbraucht.',
    roles: [
      ['I', 'Baustein der Schilddrüsenhormone'],
      ['Se', 'trägt zur normalen Funktion der Schilddrüse bei'],
    ],
    habit:
      'Koch mit jodiertem Salz und wähle Brot, das damit gebacken ist. Hoch dosiertes Jod kann der Schilddrüse schaden, nimm es nur nach Absprache.',
    markers: ['tsh', 'ft4'],
  },
  {
    id: 'sexualhormone',
    label: 'Sexualhormone',
    intro: 'Testosteron und Östrogen beeinflussen Muskeln, Knochen, Stimmung und Fruchtbarkeit.',
    roles: [
      ['Zn', 'trägt zu einem normalen Testosteronspiegel bei'],
      ['B6', 'hilft, die Hormontätigkeit zu regulieren'],
      ['B5', 'wird für den Aufbau von Steroidhormonen gebraucht'],
    ],
    habit: 'Iss genug: Wer viel trainiert und lange zu wenig isst, kann den Hormonhaushalt stören.',
    habitForWomen: 'Bleibt die Periode ungewollt aus, gehört das abgeklärt.',
    markers: ['testosteron', 'oestradiol', 'prolaktin'],
  },
  {
    id: 'stress',
    label: 'Stress und Nerven',
    intro: 'Das Nervensystem und das Stresshormon Cortisol bestimmen, wie gut du dich erholst.',
    roles: [
      ['Mg', 'trägt zur normalen Funktion des Nervensystems bei'],
      ['B12', 'trägt zur normalen Funktion des Nervensystems bei'],
      ['C', 'trägt zur normalen Funktion des Nervensystems bei'],
    ],
    habit: 'Cortisol hängt vor allem von Schlaf, Belastung und Tageszeit ab, weniger vom Essen.',
    markers: ['cortisol', 'magnesium'],
  },
  {
    id: 'blutbildung',
    label: 'Blutbildung',
    intro: 'Rote Blutkörperchen tragen den Sauerstoff. Fehlt ein Baustein, wirst du müde.',
    roles: [
      ['Fe', 'Baustein von Hämoglobin und roten Blutkörperchen'],
      ['B12', 'nötig für die Bildung roter Blutkörperchen'],
      ['B9', 'nötig für die Blutbildung'],
      ['B6', 'hilft bei der Bildung roter Blutkörperchen'],
    ],
    habit:
      'Trink Kaffee und Tee mit Abstand zum Essen, sie hemmen die Aufnahme von Eisen. Saures wie Früchte oder Sauerkraut fördert sie.',
    markers: ['ferritin', 'haemoglobin', 'b12', 'holotc', 'folat'],
  },
  {
    id: 'blutfette',
    label: 'Blutfette',
    intro:
      'LDL-Cholesterin lagert sich in den Gefässen ab. Die Wahl der Fette wirkt direkt darauf.',
    roles: [
      ['satFat', 'weniger davon hilft, das Cholesterin normal zu halten'],
      ['fiber', 'aus Hafer und Hülsenfrüchten binden sie Cholesterin'],
      ['ala', 'hilft, das Cholesterin normal zu halten'],
      ['omega3', 'gut für das Herz'],
    ],
    habit: 'Ersetze Butter, Rahm und Wurst öfter durch Rapsöl, Nüsse und Fisch.',
    markers: ['ldl', 'hdl', 'triglyceride'],
  },
  {
    id: 'blutzucker',
    label: 'Blutzucker',
    intro:
      'Insulin hält den Blutzucker stabil. Je gleichmässiger er ist, desto leichter fällt das.',
    roles: [['fiber', 'lassen den Blutzucker langsamer steigen']],
    habit:
      'Bewegung nach dem Essen senkt den Blutzucker. Süsse Getränke treiben ihn am schnellsten hoch.',
    markers: ['hba1c', 'glukose'],
  },
  {
    id: 'blutdruck',
    label: 'Blutdruck',
    intro: 'Zu hoher Druck schadet Herz und Nieren, lange ohne dass man es merkt.',
    roles: [
      ['salt', 'weniger davon hilft, den Blutdruck normal zu halten'],
      ['K', 'hilft, den Blutdruck normal zu halten'],
    ],
    habit:
      'Das meiste Salz steckt in Brot, Käse, Wurst und Fertigem. Alkohol erhöht den Blutdruck.',
    markers: [],
  },
  {
    id: 'energie',
    label: 'Energie und Muskeln',
    intro: 'Aus Essen wird Kraft. Dafür braucht es Eiweiss und die richtigen Helfer.',
    roles: [
      ['protein', 'erhält Muskeln und baut sie auf'],
      ['Mg', 'trägt zur normalen Funktion der Muskeln bei'],
      ['B1', 'trägt zum Energiestoffwechsel bei'],
      ['B2', 'trägt zum Energiestoffwechsel bei'],
      ['B3', 'trägt zum Energiestoffwechsel bei'],
    ],
    habit: 'Verteil das Eiweiss auf mehrere Mahlzeiten und gib den Muskeln regelmässig einen Reiz.',
    markers: ['magnesium'],
  },
  {
    id: 'knochen',
    label: 'Knochen',
    intro: 'Sie werden ein Leben lang umgebaut und brauchen Nachschub.',
    roles: [
      ['Ca', 'Baustein der Knochen'],
      ['D', 'nötig, damit Calcium in die Knochen kommt'],
      ['protein', 'trägt zur Erhaltung der Knochen bei'],
    ],
    habit: 'Vitamin D bildet vor allem die Haut an der Sonne, im Winter reicht das hier kaum.',
    markers: ['vitaminD'],
  },
  {
    id: 'abwehr',
    label: 'Abwehr',
    intro: 'Das Immunsystem erneuert laufend Zellen und reagiert empfindlich auf Lücken.',
    roles: [
      ['C', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['D', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['Zn', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['Se', 'trägt zur normalen Funktion des Immunsystems bei'],
      ['A', 'trägt zur normalen Funktion des Immunsystems bei'],
    ],
    habit: 'Schlaf und Bewegung zählen hier mindestens so viel wie einzelne Vitamine.',
    markers: ['crp'],
  },
];

export const THEME_GROUPS: readonly (readonly [label: string, ids: readonly ThemeId[]])[] = [
  ['Hormone', ['schilddruese', 'sexualhormone', 'stress']],
  ['Blut und Gefässe', ['blutbildung', 'blutfette', 'blutzucker', 'blutdruck']],
  ['Kraft und Schutz', ['energie', 'knochen', 'abwehr']],
];

export const findTheme = (id: string | undefined) => THEMES.find((theme) => theme.id === id);
