import {
  ageOf,
  allowedGoals,
  dailyNeeds,
  MIN_AGE,
  phaseOf,
  type Goal,
  type Phase,
  type Profile,
} from '../domain/needs';
import { mapValues, VALUE_INFO } from '../domain/nutrients';
import { Bloom, Heart } from '../ui/Bloom';
import { Segments, Slider } from '../ui/controls';
import { formatNumber } from '../ui/format';

const GOAL_LABELS: Record<Goal, string> = {
  abnehmen: 'Abnehmen',
  halten: 'Halten',
  zunehmen: 'Zunehmen',
};

const PHASES: readonly (readonly [Phase, string])[] = [
  ['periode', 'Mit Periode'],
  ['ohne', 'Ohne Periode'],
  ['danach', 'Menopause'],
];

const ACTIVITY_LEVELS: readonly [upTo: number, text: string][] = [
  [1.35, 'Fast nur sitzend'],
  [1.55, 'Sitzend, etwas Bewegung'],
  [1.75, 'Viel auf den Beinen oder regelmässig Sport'],
  [1.95, 'Körperliche Arbeit oder viel Sport'],
  [Infinity, 'Sehr harte Arbeit oder Leistungssport'],
];

const describeActivity = (activity: number) =>
  ACTIVITY_LEVELS.find(([upTo]) => activity <= upTo)?.[1];

interface ProfileFormProps {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

/** Bedarf als volle Blüte, die Regler darunter verändern sie sofort. */
export function ProfileForm({ profile, onChange }: ProfileFormProps) {
  const { basalKcal, targets } = dailyNeeds(profile);
  const age = ageOf(profile);
  const set = (changes: Partial<Profile>) => onChange({ ...profile, ...changes });

  return (
    <>
      <svg className="needs-bloom" viewBox="0 0 390 372" aria-hidden="true">
        <g transform="translate(195 186)">
          <Bloom
            shares={mapValues(() => 1)}
            radius={134}
            animate
            labels={{
              size: 13,
              distance: () => 158,
              text: (key) => `${formatNumber(targets[key])} ${VALUE_INFO[key].unit}`,
            }}
          >
            <Heart progress={1} value={formatNumber(targets.kcal)} caption="kcal" radius={50} />
          </Bloom>
        </g>
      </svg>
      <p className="needs-macros">
        <span>
          <b>{targets.protein}</b> g Eiweiss
        </span>
        <span>
          <b>{targets.carbs}</b> g Kohlenh.
        </span>
        <span>
          <b>{targets.fat}</b> g Fett
        </span>
      </p>

      <Segments
        label="Geschlecht"
        options={[
          ['w', 'Frau'],
          ['m', 'Mann'],
        ]}
        value={profile.sex}
        onChange={(sex) => set({ sex })}
      />
      {profile.sex === 'w' && (
        <Segments
          label="Zyklus"
          options={PHASES}
          value={phaseOf(profile, age)}
          onChange={(phase) => set({ phase })}
        />
      )}
      <Slider
        label="Gewicht"
        unit="kg"
        min={40}
        max={180}
        value={profile.weightKg}
        onChange={(weightKg) => set({ weightKg })}
      />
      <Slider
        label="Grösse"
        unit="cm"
        min={140}
        max={215}
        value={profile.heightCm}
        onChange={(heightCm) => set({ heightCm })}
      />
      <Slider
        label="Alter"
        unit="Jahre"
        min={MIN_AGE}
        max={95}
        value={age}
        onChange={(next) => set({ birthYear: new Date().getFullYear() - next })}
      />
      <Slider
        label="Aktivität"
        unit="× Grundumsatz"
        min={1.2}
        max={2.2}
        step={0.1}
        value={profile.activity}
        onChange={(activity) => set({ activity })}
      />
      <p className="hint">
        {describeActivity(profile.activity)}. Dein Grundumsatz: {formatNumber(basalKcal)} kcal.
      </p>
      <Segments
        label="Ziel"
        options={allowedGoals(age).map((goal) => [goal, GOAL_LABELS[goal]] as const)}
        value={profile.goal}
        onChange={(goal) => set({ goal })}
      />
    </>
  );
}
