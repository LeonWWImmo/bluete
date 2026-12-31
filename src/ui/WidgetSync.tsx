import { useEffect } from 'react';
import { useWidgetQuery } from '../hooks/useWidgetQuery';
import { phoneOf, sendToWidget, useSentToWidget } from '../services/widget';
import { Icon } from './Icon';

/** Erst senden, wenn sich eine Weile nichts mehr ändert. */
const CALM_MS = 1200;

/**
 * Hält das Widget aktuell. Android nimmt die Werte unbemerkt entgegen. Das iPhone wechselt dafür
 * sichtbar zu Scriptable, darum entscheidet dort ein Knopf.
 */
export function WidgetSync() {
  const sent = useSentToWidget();
  const query = useWidgetQuery();
  const isOld = sent !== null && query !== undefined && query !== sent;
  const isAndroid = phoneOf() === 'android';

  useEffect(() => {
    if (!isOld || !isAndroid) return;
    const send = () => sendToWidget(query);
    const timer = window.setTimeout(() => {
      // Nur kurz nach einem Tipp lässt der Browser die Übergabe zu, sonst beim nächsten.
      if (navigator.userActivation.isActive) send();
      else document.addEventListener('click', send, { once: true });
    }, CALM_MS);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', send);
    };
  }, [isOld, isAndroid, query]);

  if (!isOld || isAndroid) return null;
  return (
    <button type="button" className="notice" onClick={() => sendToWidget(query)}>
      <Icon name="switch" size={24} />
      <span>
        <b>Widget erneuern</b>
        Öffnet kurz Scriptable
      </span>
      <Icon name="forward" size={18} />
    </button>
  );
}
