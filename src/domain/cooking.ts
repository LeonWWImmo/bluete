/** Zeiten unter einer Minute oder über Nacht brauchen keinen Wecker. */
const DURATION =
  /(\d+)(?:[.,](\d))?(?:\s*(?:bis|–|-)\s*\d+)?\s*(Minuten?|Min\b\.?|Stunden?|Std\b\.?|h\b)/i;
const MAX_MINUTES = 240;

/** Dauer in Minuten, die in einem Schritt genannt wird. Bei "50 bis 60" gilt die kürzere. */
export function minutesIn(step: string): number | null {
  const [, whole, tenth = '0', unit] = DURATION.exec(step) ?? [];
  if (!whole) return null;
  const amount = Number(`${whole}.${tenth}`);
  const minutes = Math.round(/^(?:S|h)/i.test(unit) ? amount * 60 : amount);
  return minutes >= 1 && minutes <= MAX_MINUTES ? minutes : null;
}

const LONG_LINE = 160;
const NUMBERING = /^\s*(?:(?:Schritt|Step)\s*)?\d{1,2}\s*[.):]\s+/i;

/** Teilt eine eingetippte oder gelesene Zubereitung in Schritte. */
export function splitSteps(text: string): string[] {
  const lines = text
    .split('\n')
    .map((line) => line.replace(NUMBERING, '').trim())
    .filter(Boolean);
  if (lines.length !== 1 || lines[0].length <= LONG_LINE) return lines;
  // Ein einziger Absatz: je zwei Sätze ergeben einen Schritt.
  const sentences = lines[0].split(/(?<=[a-zäöüß)][.!])\s+(?=[A-ZÄÖÜ])/u);
  return Array.from({ length: Math.ceil(sentences.length / 2) }, (_, index) =>
    sentences.slice(index * 2, index * 2 + 2).join(' '),
  );
}

export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
}
