import type { ValueKey } from './nutrients';

export interface Conditions {
  /** Sichelzellkrankheit festgestellt. Die blosse Anlage (Träger) ändert nichts am Bedarf. */
  sickleCell?: boolean;
  /** Regelmässige Transfusionen oder bekannte Eisenüberladung. */
  ironOverload?: boolean;
  /** Nierenkrankheit: Dann bestimmt die Praxis Eiweiss, Kalium und Trinkmenge. */
  kidneys?: boolean;
  /** Trinkziel aus der Praxis, geht allem anderen vor. */
  drinkMl?: number;
}

export const hasSickleCellDisease = ({ sickleCell }: Conditions = {}) => sickleCell === true;

export interface Note {
  title: string;
  text: string;
}

/** Was eine Besonderheit an der Rechnung ändert. Ohne Besonderheit gilt `STANDARD`. */
export interface Rules {
  /** Faktor auf den Grundumsatz. */
  basalFactor: number;
  proteinPerKg: number;
  /** Mindestens so viel vom Nährstoff pro Tag. */
  atLeast: Partial<Record<ValueKey, number>>;
  /** Nährstoffe, die bei Vorschlägen etwas mehr zählen. */
  emphasis: readonly ValueKey[];
  /** Werden gezeigt, aber nie als Lücke gemeldet und nie gezielt empfohlen. */
  neutral: readonly ValueKey[];
  drinkMl: number;
  notes: readonly Note[];
}

const USUAL_PROTEIN = 1.6;
/** SGE: ein bis zwei Liter Getränke pro Tag. */
const USUAL_DRINK_ML = 1500;

/**
 * Sichelzellkrankheit. Quellen, abgerufen im Dezember 2026:
 * Sickle Cell Society, Standards for Clinical Care of Adults with SCD in the UK, 2. Ausgabe 2018:
 *   3 bis 4 Liter trinken (Kap. 11), Eisen nur bei bestätigtem Mangel (Kap. 4), Vitamin D 1500 bis
 *   2000 IE und jährlich messen (Kap. 3), Folat aus guter Mischkost, mehr Umsatz als üblich (Kap. 3),
 *   erhöhter Eiweiss- und Energiebedarf ohne festgelegte Zahl (Kap. 4), ab 38 °C in die Praxis.
 * Ruheumsatz bei HbSS rund 19 % höher: Singhal et al., Am J Clin Nutr 1993 (20 Personen).
 * Alkohol, Kälte, Anstrengung: NHS, geprüft September 2026.
 *
 * Eigene, vorsichtige Annahmen, weil es dafür keine offiziellen Werte gibt: nur 10 % mehr
 * Grundumsatz, 1,2 g Eiweiss pro kg (über dem üblichen Bedarf von 0,8, aber schonender für die
 * Nieren als die 1,6 g für Sport), 400 µg Folat, Zink wie bei hoher Phytatzufuhr (DGE).
 */
const SICKLE_BASAL_FACTOR = 1.1;
const SICKLE_PROTEIN = 1.2;
const SICKLE_DRINK_ML = 3000;
const KIDNEY_PROTEIN = 0.8;

const IRON_NOTE: Note = {
  title: 'Eisen nicht auffüllen',
  text: 'Eisentabletten nur, wenn ein Mangel gemessen ist. Durch Transfusionen sammelt sich oft zu viel Eisen an. Die App zeigt Eisen, zählt es aber nicht als Lücke.',
};

const SICKLE_NOTES: readonly Note[] = [
  {
    title: 'Viel trinken, über den Tag verteilt',
    text: 'Die Nieren halten Wasser schlechter zurück, und Flüssigkeitsmangel kann eine Schmerzkrise auslösen. Mehr bei Hitze, Fieber, Sport und im Flugzeug.',
  },
  IRON_NOTE,
  {
    title: 'Genug essen',
    text: 'Der Körper bildet ständig neues Blut und braucht dafür mehr Energie, Eiweiss und Folat. Bei ungewolltem Gewichtsverlust früh in die Praxis.',
  },
  {
    title: 'Vitamin D messen lassen',
    text: 'Ein Mangel ist bei Sichelzellkrankheit häufig. Einmal im Jahr prüfen, ein Präparat nach dem Ergebnis.',
  },
  {
    title: 'Alkohol besser weglassen',
    text: 'Er entzieht Wasser und erhöht das Risiko für eine Krise. Auch Kälte und starke Anstrengung können sie auslösen.',
  },
];

/** Wie sicher die Rechnung ist und worauf sie beruht. */
export const SICKLE_BACKGROUND: readonly Note[] = [
  {
    title: 'Wie sicher das ist',
    text: 'Sicher belegt sind: viel trinken, Eisen nur bei gemessenem Mangel, Vitamin D prüfen. Für Energie, Eiweiss, Folat und Zink gibt es bei Sichelzellkrankheit keine offiziellen Zahlen. Die App rechnet dort vorsichtig etwas höher, beim Grundumsatz 10 %. Bei der milderen Form HbSC kann das etwas zu viel sein. Was deine Praxis sagt, geht vor.',
  },
  {
    title: 'Quellen',
    text: 'Sickle Cell Society UK, Standards for Clinical Care of Adults (2018). NHS, Living with sickle cell disease (2026). Singhal et al., Am J Clin Nutr (1993).',
  },
];

/** Steht zuoberst, damit es niemand suchen muss. */
export const sickleEmergency = (sex: 'm' | 'w'): Note => ({
  title: 'Sofort Hilfe holen (Schweiz 144)',
  text: 'Fieber ab 38 °C, starke Schmerzen, Brustschmerz oder Atemnot, plötzliche Schwäche, Seh- oder Sprachstörung, starke Blässe'.concat(
    sex === 'm' ? ', eine schmerzhafte Erektion.' : '.',
  ),
});

/** Steht bei einem Nährstoff, der für diese Person nicht aufgefüllt werden soll. */
export const neutralNote = (key: ValueKey) =>
  key === 'K'
    ? 'Bei dir zählt das nicht als Lücke, wie viel Kalium gut ist, sagt die Praxis'
    : 'Bei dir zählt das nicht als Lücke, zusätzliches Eisen nur nach Absprache';

export function rulesFor(conditions: Conditions = {}): Rules {
  const { ironOverload, kidneys, drinkMl } = conditions;
  const isSick = hasSickleCellDisease(conditions);
  return {
    basalFactor: isSick ? SICKLE_BASAL_FACTOR : 1,
    proteinPerKg: kidneys ? KIDNEY_PROTEIN : isSick ? SICKLE_PROTEIN : USUAL_PROTEIN,
    atLeast: isSick ? { B9: 400, D: 40, Zn: 10 } : {},
    emphasis: isSick ? ['B9', 'Zn', 'Mg', 'omega3'] : [],
    neutral: [
      ...(isSick || ironOverload ? (['Fe'] as const) : []),
      ...(kidneys ? (['K'] as const) : []),
    ],
    drinkMl: drinkMl ?? (isSick && !kidneys ? SICKLE_DRINK_ML : USUAL_DRINK_ML),
    notes: [
      ...(isSick ? SICKLE_NOTES : []),
      ...(ironOverload && !isSick ? [IRON_NOTE] : []),
      ...(kidneys
        ? [
            {
              title: 'Nieren',
              text: 'Wie viel du trinken sollst und ob Eiweiss, Salz oder Kalium begrenzt sind, sagt dir die Praxis. Die App zeigt Kalium, zählt es aber nicht als Lücke. Trag das Trinkziel oben ein. Schmerzmittel wie Ibuprofen vorher absprechen.',
            },
          ]
        : []),
    ],
  };
}

/** Weniger Gewicht als vor einigen Monaten, ohne es zu wollen (NICE: Risiko für Mangelernährung). */
export const LOSS_ALERT = { days: 180, share: 0.05 };
