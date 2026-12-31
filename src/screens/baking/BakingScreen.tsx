import { useState } from 'react';
import { suggestBakes, type BakeOffer } from '../../domain/baking';
import { usePerson } from '../../hooks/usePerson';
import { useShortages } from '../../hooks/useShortages';
import { hrefFor } from '../../router';
import { BackButton } from '../../ui/controls';
import { describeDelivers } from '../../ui/delivers';
import { formatList, formatNumber } from '../../ui/format';
import { MoreInfo } from '../../ui/MoreInfo';
import { NEW_RECIPE } from '../recipes/RecipeScreen';
import { BakePicture } from './BakePicture';

const PROTEIN_G = 8;
const proteinOf = ({ delivers }: BakeOffer, target: number) =>
  (delivers.find(({ key }) => key === 'protein')?.share ?? 0) * target;

const FILTERS = [
  ['alle', 'Alle'],
  ['suess', 'Süss'],
  ['salzig', 'Salzig'],
  ['eiweiss', 'Viel Eiweiss'],
] as const;
type Filter = (typeof FILTERS)[number][0];

/** Nach einem Rezept steht die Auswahl wieder so da wie vorher. */
const remembered: { filter: Filter } = { filter: 'alle' };

/** Backideen, geordnet nach dem, was zuletzt gefehlt hat. */
export function BakingScreen() {
  const { profile, targets, rules } = usePerson();
  const [filter, setFilter] = useState(remembered.filter);
  const short = useShortages();
  const offers = suggestBakes(
    short.map(({ key }) => key),
    targets,
    { diet: profile.diet, avoided: profile, neutral: rules.neutral },
  ).filter((offer) =>
    filter === 'alle'
      ? true
      : filter === 'eiweiss'
        ? proteinOf(offer, targets.protein) >= PROTEIN_G
        : offer.bake.kind === filter,
  );

  return (
    <main className="screen baking detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Backideen</h1>
      <p>
        {short.length > 0
          ? `Zuletzt oft zu kurz: ${formatList(short.map(({ label }) => label))}.`
          : 'Sobald ein ganzer Tag eingetragen ist, steht zuoberst, was deine Lücken füllt.'}
      </p>
      <div className="chips" role="group" aria-label="Auswahl">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === filter}
            onClick={() => {
              remembered.filter = id;
              setFilter(id);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {offers.length === 0 && (
        <p className="empty">Dazu passt nichts, was du verträgst. Versuch eine andere Auswahl.</p>
      )}
      <ul className="bakes">
        {offers.map(({ bake, kcal, delivers }) => (
          <li key={bake.id}>
            <a href={hrefFor('backen', bake.id)}>
              <BakePicture bake={bake} />
              <b>{bake.title}</b>
              <span>
                1 {bake.piece}: {formatNumber(kcal)} kcal, {describeDelivers(delivers)}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <a className="button quiet" href={hrefFor('rezept', NEW_RECIPE)}>
        Eigenes Rezept von Pinterest speichern
      </a>
      <MoreInfo
        notes={[
          {
            title: 'So wird sortiert',
            text: 'Was dir in den letzten Wochen oft gefehlt hat, zählt am meisten. Verglichen wird bei gleich vielen Kalorien. Was du nicht verträgst oder isst, kommt nicht vor.',
          },
          {
            title: 'Was die Zahlen berücksichtigen',
            text: 'Beim Backen geht ein Teil von Vitamin C, Folat und anderen B-Vitaminen verloren. Die App zieht dafür grob geschätzt etwas ab.',
          },
        ]}
      />
    </main>
  );
}
