import { useState, type FormEvent } from 'react';
import { changeConditions, changeProfile } from '../../data/repository';
import { AVOIDABLE, type AvoidId } from '../../domain/avoid';
import {
  hasSickleCellDisease,
  SICKLE_BACKGROUND,
  sickleEmergency,
  type Conditions,
} from '../../domain/conditions';
import { formatLitres } from '../../domain/drinks';
import { usePerson } from '../../hooks/usePerson';
import { BackButton, Slider } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { MoreInfo } from '../../ui/MoreInfo';

interface SwitchProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Zeigt den neuen Stand sofort und nicht erst, wenn er gespeichert ist. */
function Switch({ label, hint, checked, onChange }: SwitchProps) {
  const [isOn, setIsOn] = useState(checked);
  return (
    <label className="switch">
      <span>
        <b>{label}</b>
        {hint}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={isOn}
        onChange={(event) => {
          setIsOn(event.target.checked);
          onChange(event.target.checked);
        }}
      />
    </label>
  );
}

function AvoidSection() {
  const { profile } = usePerson();
  // Eigener Stand: Die Auswahl reagiert sofort, auch wenn das Speichern einen Moment dauert.
  const [avoid, setAvoid] = useState(profile.avoid ?? []);
  const [dislikes, setDislikes] = useState(profile.dislikes ?? []);
  const [text, setText] = useState('');
  const toggle = (id: AvoidId) => {
    const next = avoid.includes(id) ? avoid.filter((entry) => entry !== id) : [...avoid, id];
    setAvoid(next);
    void changeProfile({ avoid: next });
  };
  const saveDislikes = (next: string[]) => {
    setDislikes(next);
    void changeProfile({ dislikes: next });
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const word = text.trim();
    if (word && !dislikes.includes(word)) saveDislikes([...dislikes, word]);
    setText('');
  };
  return (
    <section className="body-section">
      <h2>Was du nicht verträgst oder magst</h2>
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
            onClick={() => saveDislikes(dislikes.filter((entry) => entry !== word))}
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
  const set = (changes: Partial<Conditions>) => void changeConditions(changes);

  return (
    <main className="screen body detail conditions">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Besonderheiten</h1>

      <section className="body-section">
        <Switch
          label="Sichelzellkrankheit"
          hint="Mehr trinken, Eisen nicht als Lücke"
          checked={isSick}
          onChange={(sickleCell) => set({ sickleCell })}
        />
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
          hint="Eisen nicht als Lücke"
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

      <AvoidSection />
      <MoreInfo
        notes={[
          ...rules.notes,
          ...(isSick
            ? [
                {
                  title: 'So rechnet die App für dich',
                  text: `${formatNumber(targets.kcal)} kcal, ${targets.protein} g Eiweiss, ${targets.B9} µg Folat, ${targets.D} µg Vitamin D und ${formatLitres(rules.drinkMl)} trinken pro Tag.`,
                },
                ...SICKLE_BACKGROUND,
              ]
            : []),
          {
            title: 'Was du nicht verträgst oder magst',
            text: 'Es kommt nicht mehr in Vorschlägen vor und ist in der Suche markiert.',
          },
        ]}
      />
    </main>
  );
}
