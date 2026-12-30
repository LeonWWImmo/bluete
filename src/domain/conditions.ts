import type { ValueKey } from './nutrients';

/**
 * Formen der Sichelzellkrankheit. `ss` steht für HbSS und HbS/β0, `sc` für HbSC und HbS/β+.
 * `traeger` ist keine Krankheit, nur eine der beiden Anlagen ist verändert.
 */
export type SickleCell = 'traeger' | 'ss' | 'sc' | 'unbekannt';

export interface Conditions {
  sickleCell?: SickleCell;
  /** Regelmässige Transfusionen oder bekannte Eisenüberladung. */
  ironOverload?: boolean;
  /** Nierenkrankheit: Dann bestimmt die Praxis Eiweiss und Trinkmenge. */
  kidneys?: boolean;
  /** Trinkziel aus der Praxis, geht allem anderen vor. */
  drinkMl?: number;
}

export const SICKLE_CELL_LABELS: Record<SickleCell, string> = {
  ss: 'HbSS oder HbS/β0',
  sc: 'HbSC oder HbS/β+',
  unbekannt: 'Weiss ich nicht',
  traeger: 'Nur Träger (HbAS)',
};

export const hasSickleCellDisease = ({ sickleCell }: Conditions) =>
  sickleCell !== undefined && sickleCell !== 'traeger';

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
const CARRIER_DRINK_ML = 2000;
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

/** Steht zuoberst, damit es niemand suchen muss. */
export const sickleEmergency = (sex: 'm' | 'w'): Note => ({
  title: 'Sofort Hilfe holen (Schweiz 144)',
  text: 'Fieber ab 38 °C, starke Schmerzen, Brustschmerz oder Atemnot, plötzliche Schwäche, Seh- oder Sprachstörung, starke Blässe'.concat(
    sex === 'm' ? ', eine schmerzhafte Erektion.' : '.',
  ),
});

const CARRIER_NOTES: readonly Note[] = [
  {
    title: 'Kein besonderer Bedarf',
    text: 'Mit der Anlage allein brauchst du nicht mehr Nährstoffe als andere, und die meisten haben keine Beschwerden.',
  },
  {
    title: 'Trinken bei Sport, Hitze und in der Höhe',
    text: 'Dann kann Flüssigkeitsmangel auch bei Trägern Probleme machen. Trink vorher, dabei und danach.',
  },
];

export function rulesFor(conditions: Conditions = {}): Rules {
  const { sickleCell, ironOverload, kidneys, drinkMl } = conditions;
  const isSick = hasSickleCellDisease(conditions);
  const isCarrier = sickleCell === 'traeger';
  // HbSC und HbS/β+ verlaufen meist milder, dort ist kein höherer Ruheumsatz belegt.
  const hasFastTurnover = isSick && sickleCell !== 'sc';
  return {
    basalFactor: hasFastTurnover ? SICKLE_BASAL_FACTOR : 1,
    proteinPerKg: kidneys ? KIDNEY_PROTEIN : isSick ? SICKLE_PROTEIN : USUAL_PROTEIN,
    atLeast: isSick ? { B9: 400, D: 40, Zn: 10 } : {},
    emphasis: isSick ? ['B9', 'Zn', 'Mg', 'omega3'] : [],
    neutral: isSick || ironOverload ? ['Fe'] : [],
    drinkMl:
      drinkMl ??
      (isSick && !kidneys ? SICKLE_DRINK_ML : isCarrier ? CARRIER_DRINK_ML : USUAL_DRINK_ML),
    notes: [
      ...(isSick ? SICKLE_NOTES : isCarrier ? CARRIER_NOTES : []),
      ...(ironOverload && !isSick ? [IRON_NOTE] : []),
      ...(kidneys
        ? [
            {
              title: 'Nieren',
              text: 'Wie viel du trinken sollst und ob Eiweiss, Salz oder Kalium begrenzt sind, sagt dir die Praxis. Trag das Trinkziel unten ein. Schmerzmittel wie Ibuprofen vorher absprechen.',
            },
          ]
        : []),
    ],
  };
}

/** Weniger Gewicht als vor einigen Monaten, ohne es zu wollen (NICE: Risiko für Mangelernährung). */
export const LOSS_ALERT = { days: 180, share: 0.05 };
