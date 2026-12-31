import credits from './bakeCredits.json';

interface Credit {
  author: string;
  licence: string;
  page: string;
  height?: number;
}

export const PICTURE_WIDTH = 640;
const USUAL_HEIGHT = 480;
/** Bilder im Querformat bekommen auf der Pinnwand verschiedene Ausschnitte. */
const CARD_HEIGHTS = [500, 640, 740];

export const creditOf = (id: string) => (credits as Record<string, Credit | undefined>)[id];

export const pictureHeight = (id: string) => creditOf(id)?.height ?? USUAL_HEIGHT;

/** Höhe auf der Pinnwand, immer dieselbe für dasselbe Rezept. */
export function cardHeight(id: string): number {
  const height = pictureHeight(id);
  if (height > 500) return height;
  const sum = [...id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return CARD_HEIGHTS[sum % CARD_HEIGHTS.length];
}
