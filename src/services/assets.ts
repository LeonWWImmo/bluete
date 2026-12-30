/**
 * Adresse einer Datei aus `public/`. Die App liegt je nach Ort unter `/` oder unter `/bluete/`,
 * deshalb zählt immer der Ort der Seite.
 */
export const assetUrl = (path: string) => new URL(path, document.baseURI).href;
