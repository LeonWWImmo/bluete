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
  /** Kurz genug für die Beschriftung am Blütenblatt. */
  petalLabel: string;
  intro: string;
  /**
   * Was der Nährstoff hier tut. Der Wortlaut folgt den in der EU und der Schweiz zugelassenen
   * Aussagen (Verordnung (EU) 432/2012), bei Ballaststoffen und Fetten der DGE und der WHO.
   */
  roles: readonly (readonly [key: ValueKey, role: string])[];
  /** Was ausser Nährstoffen zählt. */
  habit: string;
  habitForWomen?: string;
}

export const THEMES: readonly Theme[] = [
  {
    id: 'schilddruese',
    label: 'Schilddrüse',
    petalLabel: 'Schilddrüse',
    intro: 'Ihre Hormone steuern, wie viel Energie dein Körper verbraucht.',
    roles: [
      ['I', 'Baustein der Schilddrüsenhormone'],
      ['Se', 'trägt zur normalen Funktion der Schilddrüse bei'],
    ],
    habit:
      'Koch mit jodiertem Salz und wähle Brot, das damit gebacken ist. Hoch dosiertes Jod kann der Schilddrüse schaden, nimm es nur nach Absprache.',
  },
  {
    id: 'sexualhormone',
    label: 'Sexualhormone',
    petalLabel: 'Hormone',
    intro: 'Testosteron und Östrogen beeinflussen Muskeln, Knochen, Stimmung und Fruchtbarkeit.',
    roles: [
      ['Zn', 'trägt zu einem normalen Testosteronspiegel bei'],
      ['B6', 'hilft, die Hormontätigkeit zu regulieren'],
      ['B5', 'wird für den Aufbau von Steroidhormonen gebraucht'],
    ],
    habit: 'Iss genug: Wer viel trainiert und lange zu wenig isst, kann den Hormonhaushalt stören.',
    habitForWomen: 'Bleibt die Periode ungewollt aus, gehört das abgeklärt.',
  },
  {
    id: 'stress',
    label: 'Stress und Nerven',
    petalLabel: 'Nerven',
    intro: 'Das Nervensystem und das Stresshormon Cortisol bestimmen, wie gut du dich erholst.',
    roles: [
      ['Mg', 'trägt zur normalen Funktion des Nervensystems bei'],
      ['B12', 'trägt zur normalen Funktion des Nervensystems bei'],
      ['C', 'trägt zur normalen Funktion des Nervensystems bei'],
    ],
    habit: 'Cortisol hängt vor allem von Schlaf, Belastung und Tageszeit ab, weniger vom Essen.',
  },
  {
    id: 'blutbildung',
    label: 'Blutbildung',
    petalLabel: 'Blut',
    intro: 'Rote Blutkörperchen tragen den Sauerstoff. Fehlt ein Baustein, wirst du müde.',
    roles: [
      ['Fe', 'Baustein von Hämoglobin und roten Blutkörperchen'],
      ['B12', 'nötig für die Bildung roter Blutkörperchen'],
      ['B9', 'nötig für die Blutbildung'],
      ['B6', 'hilft bei der Bildung roter Blutkörperchen'],
    ],
    habit:
      'Trink Kaffee und Tee mit Abstand zum Essen, sie hemmen die Aufnahme von Eisen. Saures wie Früchte oder Sauerkraut fördert sie.',
  },
  {
    id: 'blutfette',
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
    habit: 'Ersetze Butter, Rahm und Wurst öfter durch Rapsöl, Nüsse und Fisch.',
  },
  {
    id: 'blutzucker',
    label: 'Blutzucker',
    petalLabel: 'Blutzucker',
    intro:
      'Insulin hält den Blutzucker stabil. Je gleichmässiger er ist, desto leichter fällt das.',
    roles: [['fiber', 'lassen den Blutzucker langsamer steigen']],
    habit:
      'Bewegung nach dem Essen senkt den Blutzucker. Süsse Getränke treiben ihn am schnellsten hoch.',
  },
  {
    id: 'blutdruck',
    label: 'Blutdruck',
    petalLabel: 'Blutdruck',
    intro: 'Zu hoher Druck schadet Herz und Nieren, lange ohne dass man es merkt.',
    roles: [
      ['salt', 'weniger davon hilft, den Blutdruck normal zu halten'],
      ['K', 'hilft, den Blutdruck normal zu halten'],
    ],
    habit:
      'Das meiste Salz steckt in Brot, Käse, Wurst und Fertigem. Alkohol erhöht den Blutdruck.',
  },
  {
    id: 'energie',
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
    habit: 'Verteil das Eiweiss auf mehrere Mahlzeiten und gib den Muskeln regelmässig einen Reiz.',
  },
  {
    id: 'knochen',
    label: 'Knochen',
    petalLabel: 'Knochen',
    intro: 'Sie werden ein Leben lang umgebaut und brauchen Nachschub.',
    roles: [
      ['Ca', 'Baustein der Knochen'],
      ['D', 'nötig, damit Calcium in die Knochen kommt'],
      ['protein', 'trägt zur Erhaltung der Knochen bei'],
    ],
    habit: 'Vitamin D bildet vor allem die Haut an der Sonne, im Winter reicht das hier kaum.',
  },
  {
    id: 'abwehr',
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
    habit: 'Schlaf und Bewegung zählen hier mindestens so viel wie einzelne Vitamine.',
  },
];

export const findTheme = (id: string | undefined) => THEMES.find((theme) => theme.id === id);
