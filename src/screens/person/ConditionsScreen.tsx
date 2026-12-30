import { useState, type FormEvent } from 'react';
import { changeProfile } from '../../data/repository';
import { AVOIDABLE, type AvoidId } from '../../domain/avoid';
import {
  hasSickleCellDisease,
  SICKLE_CELL_LABELS,
  sickleEmergency,
  type Conditions,
  type Note,
  type SickleCell,
} from '../../domain/conditions';
import { formatLitres } from '../../domain/drinks';
import { usePerson } from '../../hooks/usePerson';
import { BackButton, Segments, Slider } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';

type Status = 'keine' | 'krank' | 'traeger';
const statusOf = ({ sickleCell }: Conditions): Status =>
  sickleCell === undefined ? 'keine' : sickleCell === 'traeger' ? 'traeger' : 'krank';

const DISEASE_TYPES: readonly SickleCell[] = ['ss', 'sc', 'unbekannt'];

interface SwitchProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function Switch({ label, hint, checked, onChange }: SwitchProps) {
  return (
    <label className="switch">
      <span>
        <b>{label}</b>
        {hint}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

const NoteList = ({ notes }: { notes: readonly Note[] }) => (
  <ul className="notes">
    {notes.map(({ title, text }) => (
      <li key={title}>
        <b>{title}</b>
        {text}
      </li>
    ))}
  </ul>
);

function AvoidSection() {
  const { avoid = [], dislikes = [] } = usePerson().profile;
  const [text, setText] = useState('');
  const toggle = (id: AvoidId) =>
    void changeProfile({
      avoid: avoid.includes(id) ? avoid.filter((entry) => entry !== id) : [...avoid, id],
    });
  const add = (event: FormEvent) => {
    event.preventDefault();
    const word = text.trim();
    if (word && !dislikes.includes(word)) void changeProfile({ dislikes: [...dislikes, word] });
    setText('');
  };
  return (
    <section className="body-section">
      <h2>Was du nicht verträgst oder magst</h2>
      <p>Kommt nicht mehr in Vorschlägen vor und ist in der Suche markiert.</p>
      <div className="chips" role="group" aria-label="Unverträglichkeiten">
        {AVOIDABLE.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={avoid.includes(id)}
            onClick={() => toggle(id)}
          >
            {label}
          </button>
        ))}
        {dislikes.map((word) => (
          <button
            key={word}
            type="button"
            aria-pressed="true"
            aria-label={`${word} entfernen`}
            onClick={() =>
              void changeProfile({ dislikes: dislikes.filter((entry) => entry !== word) })
            }
          >
            {word} ×
          </button>
        ))}
      </div>
      <form className="add-line" onSubmit={add}>
        <input
          type="text"
          aria-label="Etwas anderes"
          placeholder="Etwas anderes, z. B. Rosenkohl"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="round-button" aria-label="Hinzufügen">
          <Icon name="plus" />
        </button>
      </form>
      <p className="hint">Die App prüft nur Namen. Bei einer Allergie zählt immer die Packung.</p>
    </section>
  );
}

/** Was eine Person von anderen unterscheidet und wie die App deswegen anders rechnet. */
export function ConditionsScreen() {
  const { profile, rules, targets } = usePerson();
  const emergency = sickleEmergency(profile.sex);
  const conditions = profile.conditions ?? {};
  const isSick = hasSickleCellDisease(conditions);
  const set = (changes: Partial<Conditions>) =>
    void changeProfile({ conditions: { ...conditions, ...changes } });

  return (
    <main className="screen body detail conditions">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Besonderheiten</h1>
      <p>Damit Bedarf, Vorschläge und Blutwerte zu dir passen.</p>

      <section className="body-section">
        <h2>Sichelzellen</h2>
        <Segments<Status>
          label="Sichelzellen"
          options={[
            ['keine', 'Nein'],
            ['traeger', 'Träger'],
            ['krank', 'Krankheit'],
          ]}
          value={statusOf(conditions)}
          onChange={(status) =>
            set({
              sickleCell:
                status === 'keine' ? undefined : status === 'traeger' ? 'traeger' : 'unbekannt',
            })
          }
        />
        {isSick && (
          <div className="chips" role="group" aria-label="Form">
            {DISEASE_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={conditions.sickleCell === type}
                onClick={() => set({ sickleCell: type })}
              >
                {SICKLE_CELL_LABELS[type]}
              </button>
            ))}
          </div>
        )}
      </section>

      {isSick && (
        <section className="emergency">
          <h2>{emergency.title}</h2>
          <p>{emergency.text}</p>
        </section>
      )}

      <section className="body-section">
        <Switch
          label="Transfusionen oder zu viel Eisen"
          hint="Eisen wird dann nicht mehr als Lücke gezählt"
          checked={conditions.ironOverload ?? false}
          onChange={(ironOverload) => set({ ironOverload })}
        />
        <Switch
          label="Nierenkrankheit"
          hint="Weniger Eiweiss, Trinkziel nach Absprache"
          checked={conditions.kidneys ?? false}
          onChange={(kidneys) => set({ kidneys })}
        />
        <Slider
          label="Trinkziel pro Tag"
          unit="dl"
          min={10}
          max={45}
          step={1}
          value={Math.round(rules.drinkMl / 100)}
          onChange={(dl) => set({ drinkMl: dl * 100 })}
        />
        {conditions.drinkMl !== undefined && (
          <button type="button" className="link" onClick={() => set({ drinkMl: undefined })}>
            Empfehlung der App nehmen
          </button>
        )}
      </section>

      {rules.notes.length > 0 && (
        <section className="body-section">
          <h2>Darauf achtet die App</h2>
          <NoteList notes={rules.notes} />
        </section>
      )}
      {isSick && (
        <section className="body-section">
          <h2>So rechnet sie für dich</h2>
          <p>
            {formatNumber(targets.kcal)} kcal, {targets.protein} g Eiweiss, {targets.B9} µg Folat,{' '}
            {targets.D} µg Vitamin D und {formatLitres(rules.drinkMl)} trinken pro Tag.
          </p>
          <p className="hint">
            Sicher belegt sind: viel trinken, Eisen nur bei gemessenem Mangel, Vitamin D prüfen. Für
            Energie, Eiweiss, Folat und Zink gibt es bei Sichelzellkrankheit keine offiziellen
            Zahlen. Die App rechnet dort vorsichtig etwas höher
            {conditions.sickleCell === 'sc' ? '.' : ', beim Grundumsatz 10 %.'} Was deine Praxis
            sagt, geht vor.
          </p>
          <p className="hint">
            Quellen: Sickle Cell Society UK, Standards for Clinical Care of Adults (2018). NHS,
            Living with sickle cell disease (2026). Singhal et al., Am J Clin Nutr (1993).
          </p>
        </section>
      )}

      <AvoidSection />
    </main>
  );
}
