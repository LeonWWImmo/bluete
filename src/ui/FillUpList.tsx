import type { FillUp } from '../domain/fillUp';
import { VALUE_INFO } from '../domain/nutrients';
import { logMeal } from '../services/logMeal';
import { describeDelivers } from './delivers';
import { formatList, formatPercent } from './format';
import { Icon } from './Icon';

const MAX_OPEN = 3;

/** Lebensmittel, die zusammen auffüllen, was noch fehlt. Ein Tipp trägt sie ein. */
export function FillUpList({ title, fill }: { title: string; fill: FillUp }) {
  const { offers, before, after, open } = fill;
  if (offers.length === 0) return null;
  const isFull = formatPercent(after) === formatPercent(1);
  return (
    <section className="fill-up">
      <h3>{title}</h3>
      <ul>
        {offers.map(({ group, item, delivers }) => (
          <li key={group.id}>
            <span>
              <b>
                {group.label}, {item.grams} g
              </b>
              {describeDelivers(delivers)}
            </span>
            <button
              type="button"
              className="round-button"
              aria-label={`${group.label} eintragen`}
              onClick={() => void logMeal(group.label, [item])}
            >
              <Icon name="plus" />
            </button>
          </li>
        ))}
      </ul>
      <p>
        {offers.length === 1 ? 'Damit' : 'Alles zusammen'}: von {formatPercent(before)} auf{' '}
        <b>{formatPercent(after)}</b>.
        {!isFull &&
          open.length > 0 &&
          ` Dann fehlt noch etwas ${formatList(open.slice(0, MAX_OPEN).map((key) => VALUE_INFO[key].label))}.`}
        {open.includes('D') && ' Vitamin D kommt vor allem von der Sonne.'}
      </p>
    </section>
  );
}
