/** Der Speicher ist voll. Die Datenbank verpackt den Fehler je nach Vorgang in einen anderen. */
export function isStorageFull(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('name' in error && error.name === 'QuotaExceededError') return true;
  return 'inner' in error && isStorageFull(error.inner);
}
