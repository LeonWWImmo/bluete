import { haemoglobinDrop, type BloodValue, type Person } from '../../domain/bloodMarkers';
import { usePerson } from '../../hooks/usePerson';
import { formatRounded } from '../../ui/format';

const dropOf = (values: readonly BloodValue[], person: Person) =>
  haemoglobinDrop(
    [...values].sort((a, b) => a.day.localeCompare(b.day)),
    person,
  );

/** Warnt, wenn Hämoglobin deutlich unter den eigenen Normalwert gefallen ist. */
export function DropAlert({ values }: { values: readonly BloodValue[] }) {
  const { person } = usePerson();
  const drop = dropOf(values, person);
  if (!drop) return null;
  return (
    <section className="emergency" role="alert">
      <h2>Hämoglobin stark gefallen</h2>
      <p>
        {formatRounded(drop.drop)} g/l unter deinem üblichen Wert von {formatRounded(drop.usual)}{' '}
        g/l. Ist der Befund frisch, melde dich heute noch in der Praxis oder im Spital.
      </p>
    </section>
  );
}
