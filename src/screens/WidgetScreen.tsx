import { useEffect, useState } from 'react';
import { useWidgetQuery } from '../hooks/useWidgetQuery';
import {
  disconnectWidget,
  phoneOf,
  sendToWidget,
  useSentToWidget,
  WIDGET_MISSING,
} from '../services/widget';
import { SCRIPT_NAME } from '../domain/widget';
import { BackButton } from '../ui/controls';
import { MoreInfo } from '../ui/MoreInfo';
import { showToast } from '../ui/toastStore';
import script from '../widget/bluete.js?raw';

const APK = 'https://github.com/LeonWWImmo/bluete/releases/download/widget-1.1/bluete-widget.apk';
const SCRIPTABLE = 'https://apps.apple.com/ch/app/scriptable/id1405459188';

function AndroidSteps({ onConnect }: { onConnect: () => void }) {
  return (
    <ol className="steps">
      <li>
        <h2>Zusatz-App laden</h2>
        <p>
          Tippe nach dem Laden auf die Datei und erlaube einmal, Apps aus dem Browser zu
          installieren.
        </p>
        <a className="button" href={APK}>
          Widget-App laden
        </a>
      </li>
      <li>
        <h2>Verbinden</h2>
        <p>Danach erneuert sich das Widget, sobald du etwas einträgst.</p>
        <button type="button" className="button" onClick={onConnect}>
          Verbinden
        </button>
      </li>
      <li>
        <h2>Auf den Startbildschirm</h2>
        <p>Tippe in der Widget-App auf «Auf den Startbildschirm».</p>
      </li>
    </ol>
  );
}

function IphoneSteps({ onConnect }: { onConnect: () => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      showToast({ text: 'Skript kopiert' });
    } catch {
      showToast({ text: 'Kopieren ging nicht, versuch es nochmals' });
    }
  };
  return (
    <ol className="steps">
      <li>
        <h2>Scriptable laden</h2>
        <p>Apple lässt Web-Apps keine Widgets anbieten. Diese Gratis-App zeigt es stattdessen.</p>
        <a className="button quiet" href={SCRIPTABLE} target="_blank" rel="noopener noreferrer">
          Im App Store öffnen
        </a>
      </li>
      <li>
        <h2>Skript einfügen</h2>
        <p>
          Kopieren, in Scriptable auf + tippen und einfügen. Das Skript muss genau{' '}
          <b>{SCRIPT_NAME}</b> heissen.
        </p>
        <button type="button" className="button" onClick={() => void copy()}>
          Skript kopieren
        </button>
        <a className="button quiet" href="scriptable:///add">
          Scriptable öffnen
        </a>
      </li>
      <li>
        <h2>Verbinden</h2>
        <p>Scriptable öffnet sich und zeigt deine Blüte.</p>
        <button type="button" className="button" onClick={onConnect}>
          Verbinden
        </button>
      </li>
      <li>
        <h2>Auf den Startbildschirm</h2>
        <p>
          Startbildschirm lange halten, «Bearbeiten», «Widget hinzufügen», Scriptable wählen. Dann
          das Widget lange halten, «Widget bearbeiten» und bei Script {SCRIPT_NAME} wählen.
        </p>
      </li>
    </ol>
  );
}

/** Scriptable kann den Hintergrund erst ab dieser Version weglassen. */
const IOS_NOTE = {
  title: 'Durchsichtiger Hintergrund',
  text: 'Ab iOS 27.2 steht nur die Blume auf dem Startbildschirm. Ältere iPhones zeigen dahinter Weiss oder Schwarz.',
};

const UPDATE_NOTE = {
  title: 'Du hast das Widget schon?',
  text: 'Seit Blüte 1.7.0 steht nur noch die Blume da. Android: Widget-App nochmals laden und darüber installieren. iPhone: Skript kopieren und den alten Text in Scriptable damit ersetzen.',
};

const INSTALL_NOTE = {
  title: 'Warnung beim Installieren',
  text: 'Android warnt bei jeder App, die nicht aus dem Play Store kommt. Die Widget-App braucht keine Berechtigungen und geht nicht ins Internet.',
};

/** Führt durch das Einrichten. Der Weg hängt vom Handy ab. */
export function WidgetScreen({ hint }: { hint?: string }) {
  const phone = phoneOf();
  const sent = useSentToWidget();
  const query = useWidgetQuery();
  const [isMissing] = useState(hint === WIDGET_MISSING);
  useEffect(() => {
    if (isMissing) disconnectWidget();
  }, [isMissing]);
  const connect = () => {
    if (query) sendToWidget(query, true);
  };
  return (
    <main className="screen needs detail widget">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Widget</h1>
      <p>Deine Tagesblüte auf dem Startbildschirm.</p>
      {isMissing && sent === null && (
        <p className="training-limit" role="alert">
          Die Widget-App ist nicht installiert. Lade sie zuerst und tippe dann auf «Verbinden».
        </p>
      )}
      {phone === 'android' && <AndroidSteps onConnect={connect} />}
      {phone === 'iphone' && <IphoneSteps onConnect={connect} />}
      {phone === 'computer' && <p>Öffne diese Seite auf dem Handy, dort richtest du es ein.</p>}
      {sent !== null && (
        <button type="button" className="text-button" onClick={disconnectWidget}>
          Verbindung trennen
        </button>
      )}
      <MoreInfo
        notes={[
          UPDATE_NOTE,
          ...(phone === 'android' ? [INSTALL_NOTE] : []),
          ...(phone === 'iphone' ? [IOS_NOTE] : []),
          {
            title: 'Wann es sich erneuert',
            text:
              phone === 'iphone'
                ? 'Nach neuen Einträgen steht auf «Heute» der Knopf «Widget erneuern». Von selbst lässt es das iPhone nicht zu. Danach kann es einige Minuten dauern. Um Mitternacht beginnt die Blüte von vorne.'
                : 'Kurz nach jedem Eintrag. Um Mitternacht beginnt die Blüte von vorne.',
          },
          {
            title: 'Deine Daten',
            text: 'Ans Widget gehen nur die Prozente der Blätter, die Kalorien und beim Training das Eiweiss. Alles bleibt auf deinem Handy.',
          },
        ]}
      />
    </main>
  );
}
