const photos = import.meta.glob<string>('/testfotos/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const codes = import.meta.glob<string>('/testfotos/codes/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

interface TestPhotosProps {
  kind: 'foto' | 'code';
  onPick: (photo: Blob) => void;
}

/** Leiste mit den Bildern aus testfotos/, damit sich die App am Computer testen lässt. */
export default function TestPhotos({ kind, onPick }: TestPhotosProps) {
  const pick = async (url: string) => onPick(await (await fetch(url)).blob());
  return (
    <div className="test-photos" role="group" aria-label="Testfotos">
      {Object.entries(kind === 'foto' ? photos : codes).map(([path, url]) => (
        <button key={path} type="button" onClick={() => void pick(url)}>
          <img src={url} alt={path.replace(/^.*\/|\.jpg$/g, '')} loading="lazy" />
        </button>
      ))}
    </div>
  );
}
