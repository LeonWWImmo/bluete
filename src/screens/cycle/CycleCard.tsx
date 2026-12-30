import { cycleStatus, PHASE_FOOD, type CycleDay } from '../../domain/cycle';
import { hrefFor } from '../../router';
import { Icon } from '../../ui/Icon';

/** Kurzer Stand im Bereich Körper, eingetragen wird im Garten. */
export function CycleCard({ days, today }: { days: readonly CycleDay[]; today: string }) {
  const status = cycleStatus(days, today);
  return (
    <a className="cycle-card" href={hrefFor('garten', 'zyklus')}>
      <span>
        <b>
          {status ? `Zyklustag ${status.cycleDay}: ${PHASE_FOOD[status.phase].label}` : 'Zyklus'}
        </b>
        {status
          ? PHASE_FOOD[status.phase].text
          : 'Trag deine letzte Periode ein, dann passen sich die Vorschläge an.'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}
