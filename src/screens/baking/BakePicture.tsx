import { useState } from 'react';
import type { Bake } from '../../domain/baking';

/** Ohne Netz fehlt das Bild vielleicht noch, dann steht der Anfangsbuchstabe da. */
export function BakePicture({ bake: { id, title } }: { bake: Bake }) {
  const [isMissing, setIsMissing] = useState(false);
  return (
    <span className="bake-picture">
      {isMissing ? (
        title.slice(0, 1)
      ) : (
        <img
          src={`backen/${id}.webp`}
          alt=""
          width={640}
          height={480}
          loading="lazy"
          onError={() => setIsMissing(true)}
        />
      )}
    </span>
  );
}
