import { cycleStatus, PHASE_FOOD, type CycleDay } from '../../domain/cycle';
import { formatDate, parseDay } from '../../domain/days';
import { hrefFor } from '../../router';
import { Icon } from '../../ui/Icon';

/** Kurzer Stand im Bereich Körper, eingetragen wird im Garten. */
interface CycleCardProps {
  days: readonly CycleDay[];
  today: string;
}

export function CycleCard({ days, today }: CycleCardProps) {
  const status = cycleStatus(days, today);
  return (
    <a className="cycle-card" href={hrefFor('garten', 'zyklus')}>
      <span>
        <b>
          {status ? `Zyklustag ${status.cycleDay}: ${PHASE_FOOD[status.phase].label}` : 'Zyklus'}
        </b>
        {status
          ? status.phase === 'faellig'
            ? 'Periode wird erwartet'
            : `Nächste Periode etwa am ${formatDate(parseDay(status.nextStart))}`
          : 'Trag deine letzte Periode ein, dann passen sich die Vorschläge an.'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}
