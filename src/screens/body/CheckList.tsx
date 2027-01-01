import { useMemo } from 'react';
import { neutralNote } from '../../domain/conditions';
import { checkValue, type Average, type Check, type CheckState } from '../../domain/health';
import { LIMIT_KEYS, VALUE_INFO, type NutrientTotals, type ValueKey } from '../../domain/nutrients';
import { formatAmount } from '../../domain/amounts';
import { sourcesOf } from '../../domain/sources';
import { usePerson } from '../../hooks/usePerson';
import { formatNumber, formatPercent } from '../../ui/format';

const STATE_TEXT: Record<'need' | 'limit', Record<CheckState, string>> = {
  need: { gut: 'gut', knapp: 'knapp', schlecht: 'zu wenig', unklar: 'unsicher', info: '' },
  limit: { gut: 'gut', knapp: 'etwas viel', schlecht: 'zu viel', unklar: 'unsicher', info: '' },
};

export const describeState = ({ isLimit, state }: Check) =>
  STATE_TEXT[isLimit ? 'limit' : 'need'][state];

/** Ein Satz für die Übersicht, das Wichtigste zuerst. */
export function summarize(checks: readonly Check[]): string {
  const problems = [
    ...checks.filter(({ state }) => state === 'schlecht'),
    ...checks.filter(({ state }) => state === 'knapp'),
  ];
  if (problems.length > 0) {
    return problems
      .slice(0, 2)
      .map((check) => `${VALUE_INFO[check.key].label} ${describeState(check)}`)
      .join(', ');
  }
  const unclear = checks.find(({ state }) => state === 'unklar');
  return unclear ? `${VALUE_INFO[unclear.key].label} unsicher` : 'Gut versorgt';
}

function Sources({ nutrient, target }: { nutrient: ValueKey; target: number }) {
  const sources = useMemo(() => sourcesOf(nutrient), [nutrient]);
  if (sources.length === 0 || target <= 0) return null;
  return (
    <p className="check-sources">
      {'Eine Portion deckt: '}
      {sources
        .map(({ id, name, grams, amount }) =>
          `${name.split(',')[0]} (${formatAmount({ foodId: id, name, grams })}) ${formatPercent(amount / target)}`.replaceAll(
            ' ',
            '\u00a0',
          ),
        )
        .join(', ')}
    </p>
  );
}

interface CheckListProps {
  keys: readonly ValueKey[];
  average: Average | null;
  targets: NutrientTotals;
}

/** Nährstoffe mit Durchschnitt, Bedarf und guten Quellen, falls etwas fehlt. */
export function CheckList({ keys, average, targets }: CheckListProps) {
  const { neutral } = usePerson().rules;
  return (
    <ul className="checks">
      {keys.map((key) => {
        const { label, unit } = VALUE_INFO[key];
        const check = average && checkValue(key, average, targets, neutral);
        const isNeutral = neutral.includes(key);
        const target = targets[key];
        const needsSources =
          !isNeutral && (!check || (!check.isLimit && !['gut', 'info'].includes(check.state)));
        return (
          <li key={key}>
            <div className="check-title">
              <b>{label}</b>
              {check && check.state !== 'info' && (
                <strong data-state={check.state}>{describeState(check)}</strong>
              )}
            </div>
            {check && target > 0 && (
              <progress
                value={Math.min(1, check.share)}
                aria-label={label}
                data-state={check.isLimit && check.share > 1 ? 'schlecht' : undefined}
              />
            )}
            <p>
              {check && `${formatNumber(check.amount)} ${unit} pro Tag`}
              {check && target > 0 && ', '}
              {target > 0 &&
                `${LIMIT_KEYS.includes(key) ? 'höchstens' : 'Bedarf'} ${formatNumber(target)} ${unit}`}
              {isNeutral && `. ${neutralNote(key)}`}
              {check?.state === 'unklar' && '. Bei vielen Zutaten fehlt der Wert'}
            </p>
            {needsSources && <Sources nutrient={key} target={target} />}
          </li>
        );
      })}
    </ul>
  );
}
