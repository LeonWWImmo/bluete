import type { ReactNode } from 'react';
import type { Note } from '../domain/conditions';
import { Icon } from './Icon';

/**
 * Erklärungen und Quellen, zugeklappt am Ende einer Seite. Warnungen und alles, was gerade zu tun
 * ist, gehören nicht hierher, sondern sichtbar auf die Seite.
 */
export function MoreInfo({ notes, children }: { notes: readonly Note[]; children?: ReactNode }) {
  if (notes.length === 0 && !children) return null;
  return (
    <details className="more-info">
      <summary>
        Mehr Infos
        <Icon name="forward" size={18} />
      </summary>
      {children}
      {notes.map(({ title, text }) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </section>
      ))}
    </details>
  );
}
