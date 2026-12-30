import { useState } from 'react';
import type { FillUp } from '../domain/fillUp';
import type { FoodOffer } from '../domain/foodGroups';
import { VALUE_INFO } from '../domain/nutrients';
import { logMeal } from '../services/logMeal';
import { describeDelivers } from './delivers';
import { formatList, formatPercent } from './format';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const MAX_OPEN = 3;

function OfferRow({
  offer: { group, item, delivers },
  effect,
  onLogged,
}: {
  offer: FoodOffer;
  effect?: string;
  onLogged?: () => void;
}) {
  const log = async () => {
    await logMeal(group.label, [item]);
    onLogged?.();
  };
  return (
    <li>
      <span>
        <b>
          {group.label}, {item.grams} g
        </b>
        {describeDelivers(delivers, effect ? 3 : 2)}
        {effect && <small>{effect}</small>}
      </span>
      <button
        type="button"
        className="round-button"
        aria-label={`${group.label} eintragen`}
        onClick={() => void log()}
      >
        <Icon name="plus" />
      </button>
    </li>
  );
}

/** Lebensmittel, die zusammen auffüllen, was noch fehlt. Ein Tipp trägt sie ein. */
export function FillUpList({ title, fill }: { title: string; fill: FillUp }) {
  const [showOthers, setShowOthers] = useState(false);
  const { offers, others, before, after, open } = fill;
  if (offers.length === 0) return null;
  const isFull = formatPercent(after) === formatPercent(1);
  const close = () => setShowOthers(false);
  return (
    <section className="fill-up">
      <h3>{title}</h3>
      <ul>
        {offers.map((offer) => (
          <OfferRow key={offer.group.id} offer={offer} />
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
      {others.length > 0 && (
        <button type="button" className="link" onClick={() => setShowOthers(true)}>
          Andere Vorschläge
        </button>
      )}
      {showOthers && (
        <Sheet label="Andere Vorschläge" onClose={close}>
          <h2>Andere Vorschläge</h2>
          <p>Was sonst noch auffüllt, das Wirksamste zuerst.</p>
          <div className="fill-up">
            <ul>
              {others.map((offer) => (
                <OfferRow
                  key={offer.group.id}
                  offer={offer}
                  effect={`Allein: von ${formatPercent(before)} auf ${formatPercent(offer.after)}`}
                  onLogged={close}
                />
              ))}
            </ul>
          </div>
          <button type="button" className="button quiet" onClick={close}>
            Schliessen
          </button>
        </Sheet>
      )}
    </section>
  );
}
