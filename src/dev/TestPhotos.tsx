const photos = Object.entries(
  import.meta.glob<string>('/testfotos/*.jpg', { eager: true, query: '?url', import: 'default' }),
);

/** Leiste mit den Bildern aus testfotos/, damit sich die App am Computer testen lässt. */
export default function TestPhotos({ onPick }: { onPick: (photo: Blob) => void }) {
  const pick = async (url: string) => onPick(await (await fetch(url)).blob());
  return (
    <div className="test-photos" role="group" aria-label="Testfotos">
      {photos.map(([path, url]) => (
        <button key={path} type="button" onClick={() => void pick(url)}>
          <img src={url} alt={path.replace(/^.*\/|\.jpg$/g, '')} />
        </button>
      ))}
    </div>
  );
}
