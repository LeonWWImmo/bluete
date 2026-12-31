import { useState } from 'react';
import { cardHeight, pictureHeight, PICTURE_WIDTH } from '../../data/bakePictures';
import type { Bake } from '../../domain/baking';

interface BakePictureProps {
  bake: Bake;
  /** Auf der Pinnwand zählt der Ausschnitt, auf der Rezeptseite das ganze Bild. */
  isCard?: boolean;
}

/** Ohne Netz fehlt das Bild vielleicht noch, dann steht der Anfangsbuchstabe da. */
export function BakePicture({ bake: { id, title }, isCard }: BakePictureProps) {
  const [isMissing, setIsMissing] = useState(false);
  const height = isCard ? cardHeight(id) : pictureHeight(id);
  return (
    <span className="bake-picture" style={{ aspectRatio: `${PICTURE_WIDTH} / ${height}` }}>
      {isMissing ? (
        title.slice(0, 1)
      ) : (
        <img
          src={`backen/${id}.webp`}
          alt=""
          width={PICTURE_WIDTH}
          height={height}
          loading="lazy"
          decoding="async"
          onError={() => setIsMissing(true)}
        />
      )}
    </span>
  );
}
