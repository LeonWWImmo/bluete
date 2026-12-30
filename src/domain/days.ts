const pad = (value: number) => String(value).padStart(2, '0');

/** Lokaler Kalendertag, nicht UTC: Ein Snack um 00:30 gehört zum neuen Tag. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function parseDay(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export const isDayKey = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && dayKey(parseDay(text)) === text;

/** Zeitpunkt für einen Eintrag: heute jetzt, an vergangenen Tagen mittags. */
export function timeOnDay(day: string, now = new Date()): number {
  if (day >= dayKey(now)) return now.getTime();
  return parseDay(day).setHours(12);
}

export function shiftDay(day: string, offset: number): string {
  const date = parseDay(day);
  date.setDate(date.getDate() + offset);
  return dayKey(date);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);

export interface MonthGrid {
  days: string[];
  /** Leere Felder vor dem 1., Woche beginnt am Montag. */
  leadingBlanks: number;
}

export function monthGrid(year: number, month: number): MonthGrid {
  const count = new Date(year, month + 1, 0).getDate();
  return {
    days: Array.from({ length: count }, (_, index) => dayKey(new Date(year, month, index + 1))),
    leadingBlanks: (new Date(year, month, 1).getDay() + 6) % 7,
  };
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('de-CH', options);
  return (value: Date | number) => formatter.format(value);
};

export const formatWeekday = format({ weekday: 'long' });
export const formatDate = format({ day: 'numeric', month: 'long' });
export const formatMonth = format({ month: 'long', year: 'numeric' });
export const formatShortDate = format({ day: 'numeric', month: 'short', year: 'numeric' });
export const formatLongDate = format({ day: 'numeric', month: 'long', year: 'numeric' });
export const formatTime = format({ hour: '2-digit', minute: '2-digit' });
