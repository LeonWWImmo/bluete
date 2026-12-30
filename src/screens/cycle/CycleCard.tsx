import { cycleStatus, PHASE_FOOD, phaseText, type CycleDay } from '../../domain/cycle';
import type { ValueKey } from '../../domain/nutrients';
import { hrefFor } from '../../router';
import { Icon } from '../../ui/Icon';

/** Kurzer Stand im Bereich Körper, eingetragen wird im Garten. */
interface CycleCardProps {
  days: readonly CycleDay[];
  today: string;
  neutral: readonly ValueKey[];
}

export function CycleCard({ days, today, neutral }: CycleCardProps) {
  const status = cycleStatus(days, today);
  return (
    <a className="cycle-card" href={hrefFor('garten', 'zyklus')}>
      <span>
        <b>
          {status ? `Zyklustag ${status.cycleDay}: ${PHASE_FOOD[status.phase].label}` : 'Zyklus'}
        </b>
        {status
          ? phaseText(status.phase, neutral)
          : 'Trag deine letzte Periode ein, dann passen sich die Vorschläge an.'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}
