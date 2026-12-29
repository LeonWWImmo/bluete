import { hrefFor, type Screen } from '../router';
import { Icon, type IconName } from './Icon';

const TABS: readonly [screen: Screen, icon: IconName, label: string][] = [
  ['heute', 'home', 'Heute'],
  ['essen', 'list', 'Essen'],
  ['aufnehmen', 'camera', 'Essen aufnehmen'],
  ['garten', 'garden', 'Garten'],
  ['bedarf', 'person', 'Bedarf'],
];

export function Nav({ current }: { current: Screen }) {
  return (
    <nav className="nav" aria-label="Hauptmenü">
      {TABS.map(([screen, icon, label]) =>
        screen === 'aufnehmen' ? (
          <a key={screen} href={hrefFor(screen)} className="nav-capture" aria-label={label}>
            <Icon name={icon} size={26} />
          </a>
        ) : (
          <a
            key={screen}
            href={hrefFor(screen)}
            aria-current={screen === current ? 'page' : undefined}
          >
            <Icon name={icon} />
            {label}
          </a>
        ),
      )}
    </nav>
  );
}
