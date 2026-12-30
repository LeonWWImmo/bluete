import {
  rateLatest,
  type BloodValue,
  type Level,
  type Marker,
  type Person,
} from '../../domain/bloodMarkers';
import { formatShortDate, parseDay } from '../../domain/days';
import { hrefFor } from '../../router';
import { formatMeasured } from '../../ui/format';
import { Icon } from '../../ui/Icon';

export const LEVEL_TEXT: Record<Level, string> = {
  gut: 'gut',
  beobachten: 'beobachten',
  abklaeren: 'abklären',
};

interface MarkerRowProps {
  marker: Marker;
  /** Alle Blutwerte, der neueste zuerst. */
  values: readonly BloodValue[];
  person: Person;
}

export function MarkerRow({ marker, values, person }: MarkerRowProps) {
  const own = values.filter((value) => value.marker === marker.id).reverse();
  const latest = own.at(-1);
  const band = rateLatest(own, person)?.band;
  return (
    <a className="body-row" data-empty={!latest || undefined} href={hrefFor('blutwert', marker.id)}>
      <span>
        <b>{marker.label}</b>
        {latest && formatShortDate(parseDay(latest.day))}
      </span>
      {latest && (
        <span className="marker-value">
          <b>
            {formatMeasured(latest.value)} {latest.unit}
          </b>
          {band && (
            <strong data-level={band.level}>
              {band.side && `${band.side}, `}
              {LEVEL_TEXT[band.level]}
            </strong>
          )}
        </span>
      )}
      <Icon name={latest ? 'forward' : 'plus'} size={18} />
    </a>
  );
}

/** Neuester Wert je Marker. Erwartet die Werte mit dem neuesten zuerst. */
export function latestByMarker(values: readonly BloodValue[]): Map<string, BloodValue> {
  const latest = new Map<string, BloodValue>();
  for (const value of values) if (!latest.has(value.marker)) latest.set(value.marker, value);
  return latest;
}
