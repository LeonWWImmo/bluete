import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { allCycleDays, changeCycleDay } from '../../data/repository';
import {
  cycleNotes,
  cycleStatus,
  expectedDays,
  FLOWS,
  PHASE_FOOD,
  phaseText,
  SYMPTOMS,
  type CycleDay,
  type CycleStatus,
  type Symptom,
} from '../../domain/cycle';
import { formatDate, formatWeekday, parseDay } from '../../domain/days';
import type { ValueKey } from '../../domain/nutrients';
import { Segments } from '../../ui/controls';
import { MonthCalendar } from '../../ui/MonthCalendar';
import { MoreInfo } from '../../ui/MoreInfo';

const FLOW_LABEL = Object.fromEntries(FLOWS);
const SYMPTOM_LABEL = Object.fromEntries(SYMPTOMS) as Record<Symptom, string>;

function DayCell({ entry, isExpected }: { entry?: CycleDay; isExpected: boolean }) {
  return (
    <>
      <i
        className="cycle-mark"
        data-flow={entry?.flow}
        data-expected={(!entry?.flow && isExpected) || undefined}
      />
      <i className="cycle-symptoms" hidden={!entry?.symptoms.length} />
    </>
  );
}

function describeDay(day: string, entry: CycleDay | undefined, isExpected: boolean): string {
  const parts = [
    formatDate(parseDay(day)),
    entry?.flow && `Blutung ${FLOW_LABEL[entry.flow]}`,
    ...(entry?.symptoms.map((symptom) => SYMPTOM_LABEL[symptom]) ?? []),
    !entry?.flow && isExpected && 'Periode erwartet',
  ];
  return parts.filter(Boolean).join(', ');
}

function DayEditor({ day, entry }: { day: string; entry?: CycleDay }) {
  const symptoms = entry?.symptoms ?? [];
  const toggle = (symptom: Symptom) =>
    void changeCycleDay(day, ({ symptoms: saved }) => ({
      symptoms: saved.includes(symptom)
        ? saved.filter((other) => other !== symptom)
        : [...saved, symptom],
    }));
  const date = parseDay(day);
  return (
    <section className="cycle-editor">
      <h2>
        {formatWeekday(date)}, {formatDate(date)}
      </h2>
      <Segments
        label="Blutung"
        options={[['keine', 'Keine'], ...FLOWS]}
        value={entry?.flow ?? 'keine'}
        onChange={(flow) =>
          void changeCycleDay(day, () => ({ flow: flow === 'keine' ? undefined : flow }))
        }
      />
      <div className="chips" role="group" aria-label="Beschwerden">
        {SYMPTOMS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={symptoms.includes(id)}
            onClick={() => toggle(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}

function StatusText({ status }: { status: CycleStatus | null }) {
  if (!status) {
    return (
      <>
        <h2>Wann war deine letzte Periode?</h2>
        <p>Tippe die Tage im Kalender an und wähl die Stärke. Spontane Blutungen gehen genauso.</p>
      </>
    );
  }
  const { cycleDay, nextStart, phase, rhythm } = status;
  const next = formatDate(parseDay(nextStart));
  return (
    <>
      <h2>
        Tag {cycleDay}: {PHASE_FOOD[phase].label}
      </h2>
      <p>
        {phase === 'faellig' ? `Erwartet um den ${next}` : `Nächste Periode etwa am ${next}`}, plus
        minus {rhythm.spread} {rhythm.spread === 1 ? 'Tag' : 'Tage'}
      </p>
    </>
  );
}

interface CycleViewProps {
  month: Date;
  today: string;
  neutral: readonly ValueKey[];
}

export function CycleView({ month, today, neutral }: CycleViewProps) {
  const [selected, setSelected] = useState(today);
  const days = useLiveQuery(allCycleDays);
  if (!days) return null;
  const status = cycleStatus(days, today);
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  const expected = expectedDays(days, today);
  return (
    <>
      <MonthCalendar
        month={month}
        className="cycle-calendar"
        renderDay={(day, number) => {
          const entry = byDay.get(day);
          const isExpected = expected.has(day);
          return (
            <button
              type="button"
              disabled={day > today}
              aria-pressed={day === selected}
              aria-current={day === today ? 'date' : undefined}
              aria-label={describeDay(day, entry, isExpected)}
              onClick={() => setSelected(day)}
            >
              <DayCell entry={entry} isExpected={isExpected} />
              <span>{number}</span>
            </button>
          );
        }}
      />
      <DayEditor day={selected} entry={byDay.get(selected)} />
      <section className="cycle-status">
        <StatusText status={status} />
        {cycleNotes(days, today).map((note) => (
          <p key={note} className="cycle-note">
            {note}
          </p>
        ))}
        <p className="cycle-fine">Nicht zur Verhütung geeignet.</p>
      </section>
      <MoreInfo
        notes={[
          ...(status
            ? [
                {
                  title: `Essen: ${PHASE_FOOD[status.phase].label}`,
                  text: phaseText(status.phase, neutral),
                },
              ]
            : []),
          {
            title: 'So entsteht die Vorhersage',
            text: status?.rhythm.measured
              ? `Aus deinen Einträgen. Dein Zyklus dauert meist ${status.rhythm.cycleDays} Tage.`
              : 'Gerechnet wird mit 28 Tagen, bis dein eigener Rhythmus bekannt ist.',
          },
          { title: 'Deine Einträge', text: 'Alles bleibt auf deinem Handy.' },
        ]}
      />
    </>
  );
}
