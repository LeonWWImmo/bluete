import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { allGuests } from '../../data/repository';
import { findGuest } from '../../domain/guests';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { updateGuests } from '../../services/guests';
import { Icon } from '../../ui/Icon';

/** Nachgezählt wird erst, wenn der Tag schon lange zu sehen ist. */
const CALM_MS = 2500;

/** Meldet auf "Heute", wenn im Garten jemand Neues eingezogen ist. */
export function GardenNews({ trigger }: { trigger: unknown }) {
  const person = usePerson();
  const guests = useLiveQuery(allGuests) ?? [];
  useEffect(() => {
    const timer = window.setTimeout(() => void updateGuests(person), CALM_MS);
    return () => window.clearTimeout(timer);
  }, [person, trigger]);

  const unseen = guests.filter(({ seen }) => !seen);
  if (unseen.length === 0) return null;
  return (
    <a className="notice" href={hrefFor('garten')}>
      <Icon name="garden" size={24} />
      <span>
        <b>
          {unseen.length === 1
            ? `Neu im Garten: ${findGuest(unseen[0].id)?.name ?? 'ein Tier'}`
            : `${unseen.length} Tiere sind eingezogen`}
        </b>
        Schau vorbei und sag Hallo
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}
