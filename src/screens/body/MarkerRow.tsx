import {
  rate,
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
  latest?: BloodValue;
  person: Person;
}

export function MarkerRow({ marker, latest, person }: MarkerRowProps) {
  const band = latest && rate(latest, person)?.band;
  return (
    <a className="body-row" href={hrefFor('blutwert', marker.id)}>
      <span>
        <b>{marker.label}</b>
        {latest ? formatShortDate(parseDay(latest.day)) : 'noch kein Wert'}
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
