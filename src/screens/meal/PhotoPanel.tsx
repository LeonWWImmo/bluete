import { updateMeal } from '../../data/repository';
import type { Meal } from '../../domain/meals';
import { addPart, isOnPlate, plateTitle, removePart, type PlatePart } from '../../domain/plate';
import { useRecognition } from '../../hooks/useRecognition';
import { UNTITLED_MEAL } from '../../services/capture';
import { ModelInstaller } from '../../ui/ModelInstaller';

/** Fragt nach, was auf dem Foto ist. Jeder Begriff ist ein Schalter, Sicheres ist schon an. */
export function PhotoPanel({ meal }: { meal: Meal }) {
  const recognition = useRecognition(meal.id);
  const { id, items, title } = meal;
  const hasItems = items.length > 0;
  const guesses = recognition.state === 'done' ? recognition.guesses : [];
  const known = recognition.state === 'done' ? recognition.known : null;

  const toggle = (part: PlatePart) => {
    const next = isOnPlate(items, part) ? removePart(items, part) : addPart(items, part);
    // Ein selbst gewählter Name bleibt stehen.
    const isAutoTitle = title === UNTITLED_MEAL || title === plateTitle(items, guesses);
    void updateMeal(id, {
      items: next,
      ...(isAutoTitle && { title: next.length > 0 ? plateTitle(next, guesses) : UNTITLED_MEAL }),
    });
  };

  return (
    <section className="open-state">
      <b>{hasItems ? 'Stimmt das so?' : 'Was ist drauf?'}</b>
      {recognition.state === 'working' && (
        <p role="status">Dein Essen wird erkannt, das dauert ein paar Sekunden.</p>
      )}
      {recognition.state === 'failed' && (
        <p>Das Foto liess sich nicht auswerten. Ergänze die Zutaten selbst.</p>
      )}
      {recognition.state === 'not-installed' && (
        <>
          <p>Dein Handy kann Essen selbst erkennen, kostenlos und ohne Netz.</p>
          <ModelInstaller onInstalled={recognition.retry} />
        </>
      )}
      {known && title !== known.title && (
        <div className="chips">
          <button type="button" onClick={() => void updateMeal(id, known)}>
            {known.title}
            <small>wie letztes Mal</small>
          </button>
        </div>
      )}
      {guesses.length > 0 && (
        <>
          <p>Tippe an, was dabei ist. Die Mengen passt du unten an.</p>
          <div className="chips" role="group" aria-label="Erkannt">
            {guesses.map((guess) => (
              <button
                key={guess.name}
                type="button"
                aria-pressed={isOnPlate(items, guess)}
                onClick={() => toggle(guess)}
              >
                {guess.name}
              </button>
            ))}
          </div>
        </>
      )}
      {hasItems && (
        <button
          type="button"
          className="button"
          onClick={() => void updateMeal(id, { status: 'ready' })}
        >
          Passt
        </button>
      )}
    </section>
  );
}
