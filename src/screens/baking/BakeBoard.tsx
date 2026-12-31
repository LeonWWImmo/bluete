import { cardHeight, PICTURE_WIDTH } from '../../data/bakePictures';
import { toggleSavedBake } from '../../data/repository';
import type { Bake, BakeOffer } from '../../domain/baking';
import { VALUE_INFO } from '../../domain/nutrients';
import { useSavedBakes } from '../../hooks/useSavedBakes';
import { hrefFor } from '../../router';
import { Board } from '../../ui/Board';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { BakePicture } from './BakePicture';

export function HeartButton({ bake: { id, title }, isSaved }: { bake: Bake; isSaved: boolean }) {
  return (
    <button
      type="button"
      className="heart"
      aria-label={`${title} merken`}
      aria-pressed={isSaved}
      onClick={() => void toggleSavedBake(id)}
    >
      <Icon name="body" size={22} />
    </button>
  );
}

const MAX_FILLS = 2;
/** Platz für Titel und Zeile darunter, in Kartenbreiten. */
const TEXT_HEIGHT = 0.42;

export const bakeCardHeight = (id: string) => cardHeight(id) / PICTURE_WIDTH + TEXT_HEIGHT;

export function BakeCard({ offer, isSaved }: { offer: BakeOffer; isSaved: boolean }) {
  const { bake, kcal, fills } = offer;
  return (
    <article className="pin">
      <a href={hrefFor('backen', bake.id)}>
        <BakePicture bake={bake} isCard />
        <b>{bake.title}</b>
        <small>
          {fills.length > 0
            ? `Füllt ${fills
                .slice(0, MAX_FILLS)
                .map((key) => VALUE_INFO[key].label)
                .join(' und ')}`
            : `${formatNumber(kcal)} kcal pro ${bake.piece}`}
        </small>
      </a>
      <HeartButton bake={bake} isSaved={isSaved} />
    </article>
  );
}

export function BakeBoard({ label, offers }: { label: string; offers: readonly BakeOffer[] }) {
  const saved = useSavedBakes();
  return (
    <Board
      label={label}
      items={offers}
      keyOf={({ bake }) => bake.id}
      heightOf={({ bake }) => bakeCardHeight(bake.id)}
    >
      {(offer) => <BakeCard offer={offer} isSaved={saved.includes(offer.bake.id)} />}
    </Board>
  );
}
