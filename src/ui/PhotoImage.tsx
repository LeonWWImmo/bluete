import { useCallback } from 'react';
import { photoBlob, type Photo } from '../data/db';

interface PhotoImageProps {
  photo: Photo;
  alt: string;
}

/** Zeigt ein gespeichertes Foto und gibt den Speicher beim Entfernen wieder frei. */
export function PhotoImage({ photo, alt }: PhotoImageProps) {
  const attach = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) return;
      const url = URL.createObjectURL(photoBlob(photo));
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [photo],
  );
  return <img ref={attach} alt={alt} />;
}
