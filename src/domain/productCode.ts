/** Prüfziffer nach GS1, gleich für EAN-8, UPC-A, EAN-13 und GTIN-14. */
export function hasValidChecksum(code: string): boolean {
  if (!/^\d+$/.test(code)) return false;
  const digits = [...code].reverse().map(Number);
  const sum = digits.reduce((total, digit, index) => total + digit * (index % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}

const LENGTHS = [8, 12, 13, 14];

/** Nummern, die man eintippen oder scannen kann. */
export const isProductCode = (code: string) =>
  LENGTHS.includes(code.length) && hasValidChecksum(code);

/** Eine GTIN mit 14 Stellen ist auf Einzelprodukten eine EAN-13 mit einer Null davor. */
const shorten = (code: string) => code.replace(/^0(?=\d{13}$)/, '');

/**
 * QR-Codes auf Verpackungen enthalten die Nummer als GS1-Adresse (/01/0761…), als Feld "(01)0761…"
 * oder als eigenen Teil in einem Link des Herstellers.
 */
const PATTERNS = [
  /\/01\/(\d{8,14})(?=[/?#]|$)/,
  /[?&](?:gtin|ean|barcode)=(\d{8,14})(?=[&#]|$)/i,
  /\(01\)(\d{14})/,
  /^\W?01(\d{14})/,
  /\/(\d{13})(?=[/?#.]|$)/,
];

/** Produktnummer aus dem Inhalt eines Codes, `null` wenn keine gültige darin steht. */
export function extractProductCode(text: string): string | null {
  const plain = text.trim();
  if (/^\d{8,14}$/.test(plain)) return isProductCode(plain) ? shorten(plain) : null;
  for (const pattern of PATTERNS) {
    const code = plain.match(pattern)?.[1];
    if (code && isProductCode(code)) return shorten(code);
  }
  return null;
}
