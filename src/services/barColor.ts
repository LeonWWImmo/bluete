/** Grün der Tagesansicht. Gilt, solange ein Bildschirm keine eigene Farbe hat. */
const BASE_COLOR = '#12382c';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/**
 * Färbt die Leisten des Handys oben und unten wie den Bildschirm, damit keine Balken stehen
 * bleiben: die obere über "theme-color", die untere zeigt je nach Handy den Seitenhintergrund.
 */
let last: { screen: Element | null; className?: string } | undefined;

function matchBars(): void {
  const screen = document.querySelector('.screen');
  // Die Farbe zu lesen ist teuer, darum nur, wenn wirklich ein anderer Bildschirm da ist.
  if (last && last.screen === screen && last.className === screen?.className) return;
  last = { screen, className: screen?.className };
  const own = screen ? getComputedStyle(screen).backgroundColor : TRANSPARENT;
  const color = own === TRANSPARENT ? BASE_COLOR : own;
  document.documentElement.style.setProperty('--bars', color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

/** Zieht die Farbe nach, sobald ein anderer Bildschirm erscheint. */
export function watchBars(root: HTMLElement): void {
  matchBars();
  new MutationObserver(matchBars).observe(root, { childList: true, subtree: true });
}
