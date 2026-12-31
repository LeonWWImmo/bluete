import { useState } from 'react';
import type { BakeOffer } from '../../domain/baking';
import { useBakeOffers } from '../../hooks/useBakeOffers';
import { usePerson } from '../../hooks/usePerson';
import { useSavedBakes } from '../../hooks/useSavedBakes';
import { useScrollMemory } from '../../hooks/useScrollMemory';
import { useShortages } from '../../hooks/useShortages';
import { hrefFor, navigate } from '../../router';
import { BackButton } from '../../ui/controls';
import { formatList } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { MoreInfo } from '../../ui/MoreInfo';
import { NEW_RECIPE } from '../recipes/RecipeScreen';
import { BakeBoard } from './BakeBoard';

const PROTEIN_G = 8;
const QUICK_MINUTES = 45;
const proteinOf = ({ delivers }: BakeOffer, target: number) =>
  (delivers.find(({ key }) => key === 'protein')?.share ?? 0) * target;

const FILTERS = [
  ['alle', 'Alle'],
  ['gemerkt', 'Gemerkt'],
  ['suess', 'Süss'],
  ['salzig', 'Salzig'],
  ['schnell', 'Schnell'],
  ['eiweiss', 'Viel Eiweiss'],
] as const;
type Filter = (typeof FILTERS)[number][0];

/** Nach einem Rezept steht die Auswahl wieder so da wie vorher. */
const remembered: { filter: Filter } = { filter: 'alle' };

/** Backideen als Pinnwand, geordnet nach dem, was zuletzt gefehlt hat. */
export function BakingScreen() {
  const { targets } = usePerson();
  const [filter, setFilter] = useState(remembered.filter);
  const scroll = useScrollMemory('backen');
  const short = useShortages();
  const saved = useSavedBakes();

  const isShown = (offer: BakeOffer) => {
    switch (filter) {
      case 'alle':
        return true;
      case 'gemerkt':
        return saved.includes(offer.bake.id);
      case 'schnell':
        return offer.bake.minutes <= QUICK_MINUTES;
      case 'eiweiss':
        return proteinOf(offer, targets.protein) >= PROTEIN_G;
      default:
        return offer.bake.kind === filter;
    }
  };
  const offers = useBakeOffers().filter(isShown);
  const surprise = () => {
    const { bake } = offers[Math.floor(Math.random() * offers.length)];
    navigate('backen', bake.id);
  };

  return (
    <main className="screen baking detail" ref={scroll}>
      <header className="toolbar">
        <BackButton />
        <button
          type="button"
          className="surprise"
          disabled={offers.length === 0}
          onClick={surprise}
        >
          <Icon name="shuffle" size={20} />
          Überrasch mich
        </button>
      </header>
      <h1>Backideen</h1>
      {short.length > 0 && (
        <p>Zuoberst, was füllt: {formatList(short.map(({ label }) => label))}.</p>
      )}
      <div className="chips filter-row" role="group" aria-label="Auswahl">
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
        <p className="empty">
          {filter === 'gemerkt'
            ? 'Tippe bei einem Rezept auf das Herz, dann findest du es hier wieder.'
            : 'Dazu passt nichts, was du verträgst. Versuch eine andere Auswahl.'}
        </p>
      )}
      <BakeBoard label="Rezepte" offers={offers} />
      <a className="button quiet" href={hrefFor('rezept', NEW_RECIPE)}>
        Rezept von Pinterest speichern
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
