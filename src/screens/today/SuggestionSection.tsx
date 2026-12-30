import { useState } from 'react';
import { addToShopping, changeProfile } from '../../data/repository';
import { cycleStatus, focusOfCycle, PHASE_FOOD, phaseText } from '../../domain/cycle';
import { shiftDay } from '../../domain/days';
import { splitName } from '../../domain/foods';
import { groupByDay, isComplete, sharesByDay } from '../../domain/garden';
import { addTotals, sumMeals, type Meal } from '../../domain/meals';
import { VALUE_INFO } from '../../domain/nutrients';
import { nextOccasions, suggest, type Occasion, type Suggestion } from '../../domain/suggestions';
import { supplementTotals } from '../../domain/supplements';
import { findTheme, labelsOf } from '../../domain/themes';
import { useHistory, type History } from '../../hooks/useHistory';
import { usePerson, type PersonInfo } from '../../hooks/usePerson';
import { logMeal } from '../../services/logMeal';
import { describeDelivers } from '../../ui/delivers';
import { formatList, formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toastStore';

const VISIBLE = 2;
/** Bei drei Gelegenheiten bekommen die späteren nur eine Idee, sonst wird die Liste zu lang. */
const VISIBLE_LATER = 1;
/** So viele weitere Ideen je Gelegenheit in der langen Liste. */
const MAX_MORE = 6;

interface Group {
  occasion: Occasion;
  suggestions: Suggestion[];
  visible: number;
  reason: string;
}

function suggestForNow(
  history: History | undefined,
  { profile, targets, rules, hasCycle }: PersonInfo,
): Group[] {
  if (!history) return [];
  const { today, meals, supplements, cycleDays } = history;
  const byDay = groupByDay(meals);
  const mealsToday: Meal[] = byDay.get(today) ?? [];
  const eatenToday = addTotals(sumMeals(mealsToday), supplementTotals(supplements, today));

  const yesterday = shiftDay(today, -1);
  const mealsYesterday = byDay.get(yesterday) ?? [];
  const sharesYesterday = sharesByDay(mealsYesterday, targets, supplements).get(yesterday);
  // Halb eingetragene Tage sagen nichts darüber, was wirklich gefehlt hat.
  const eatenYesterday =
    sharesYesterday && isComplete(sharesYesterday)
      ? addTotals(sumMeals(mealsYesterday), supplementTotals(supplements, yesterday))
      : undefined;

  const status = hasCycle ? cycleStatus(cycleDays, today) : null;
  const cycleFocus = hasCycle
    ? focusOfCycle(
        status,
        cycleDays.find(({ day }) => day === today),
      )
    : [];
  const theme = findTheme(profile.focus);
  const occasions = nextOccasions(new Date(), mealsToday, targets.kcal - eatenToday.kcal);

  const reasonFor = (occasion: Occasion, [first]: readonly Suggestion[]) => {
    if (occasion.tomorrow) return 'Zum Aussuchen und Vorbereiten.';
    const delivers = first.delivers.map(({ key }) => key);
    const missed = first.delivers
      .filter(({ missedYesterday }) => missedYesterday)
      .slice(0, 2)
      .map(({ key }) => VALUE_INFO[key].label);
    if (missed.length > 0) {
      return `Gestern ${missed.length === 1 ? 'kam' : 'kamen'} ${formatList(missed)} zu kurz.`;
    }
    if (status && delivers.includes(PHASE_FOOD[status.phase].keys[0])) {
      return phaseText(status.phase, rules.neutral);
    }
    if (theme && delivers.some((key) => theme.roles.some(([role]) => role === key))) {
      return `Gut für: ${labelsOf(theme, profile.sex).label}.`;
    }
    return 'Passt zu dem, was heute noch offen ist.';
  };

  const shown = new Set<string>();
  const groups: Group[] = [];
  for (const [index, occasion] of occasions.entries()) {
    const visible = index > 0 && occasions.length > 2 ? VISIBLE_LATER : VISIBLE;
    const suggestions = suggest({
      occasion,
      targets,
      eatenToday,
      eatenYesterday,
      focus: [...cycleFocus, ...(theme?.roles.map(([key]) => key) ?? [])],
      emphasis: rules.emphasis,
      neutral: rules.neutral,
      avoided: profile,
      diet: profile.diet,
      hidden: profile.hiddenIdeas,
      history: meals,
      today,
    }).filter(({ id }) => !shown.has(id));
    if (suggestions.length === 0) continue;
    suggestions.slice(0, visible).forEach(({ id }) => shown.add(id));
    groups.push({
      occasion,
      suggestions,
      visible,
      // Der Grund steht nur einmal, ausser für morgen.
      reason: index === 0 || occasion.tomorrow ? reasonFor(occasion, suggestions) : '',
    });
  }
  return groups;
}

function SuggestionSheet({
  suggestion,
  canLog,
  onHide,
  onNext,
  onClose,
}: {
  suggestion: Suggestion;
  canLog: boolean;
  onHide: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const { title, items, kcal, delivers } = suggestion;
  const log = async () => {
    await logMeal(title, items);
    onClose();
  };
  const shop = async () => {
    const count = await addToShopping(
      items.map(({ name }) => ({ label: splitName(name).name, note: title })),
    );
    showToast({
      text: count === 0 ? 'Steht schon alles auf der Liste' : `${title}: auf der Einkaufsliste`,
    });
    onClose();
  };
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p>
        {formatNumber(kcal)} kcal. Deckt {describeDelivers(delivers, 3)}.
      </p>
      <ul className="sheet-items">
        {items.map(({ foodId, name, grams }) => (
          <li key={foodId}>
            {name}
            <span>{grams} g</span>
          </li>
        ))}
      </ul>
      {canLog ? (
        <button type="button" className="button" onClick={() => void log()}>
          Gegessen, eintragen
        </button>
      ) : (
        <button type="button" className="button" onClick={() => void shop()}>
          Auf die Einkaufsliste
        </button>
      )}
      <button type="button" className="button quiet" onClick={onNext}>
        Andere Idee
      </button>
      <button type="button" className="text-button" onClick={onHide}>
        Nicht mehr vorschlagen
      </button>
    </Sheet>
  );
}

function SuggestionRows({
  suggestions,
  canLog,
  detail = 2,
  onOpen,
  onLogged,
}: {
  suggestions: readonly Suggestion[];
  canLog: boolean;
  /** So viele Nährstoffe stehen dabei. */
  detail?: number;
  onOpen: (id: string) => void;
  onLogged?: () => void;
}) {
  const log = async ({ title, items }: Suggestion) => {
    await logMeal(title, items);
    onLogged?.();
  };
  return (
    <ul>
      {suggestions.map((suggestion) => (
        <li key={suggestion.id}>
          <button type="button" className="suggestion-open" onClick={() => onOpen(suggestion.id)}>
            <b>{suggestion.title}</b>
            {formatNumber(suggestion.kcal)} kcal, {describeDelivers(suggestion.delivers, detail)}
          </button>
          {canLog && (
            <button
              type="button"
              className="round-button"
              aria-label={`${suggestion.title} eintragen`}
              onClick={() => void log(suggestion)}
            >
              <Icon name="plus" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Was offen ist: die Einzelheiten einer Idee oder die lange Liste mit allen anderen. */
type Opened = { label: string; id: string } | 'andere' | null;

/** Was jetzt und als Nächstes guttäte: nach Uhrzeit, offenen Nährstoffen und dem gestrigen Tag. */
export function SuggestionSection() {
  const info = usePerson();
  const { hiddenIdeas = [] } = info.profile;
  const groups = suggestForNow(useHistory(), info);
  const [opened, setOpened] = useState<Opened>(null);
  if (groups.length === 0) return null;

  const close = () => setOpened(null);
  const hide = async (id: string) => {
    close();
    await changeProfile({ hiddenIdeas: [...hiddenIdeas, id] });
  };
  const detail = opened !== null && opened !== 'andere' ? opened : null;
  const group = groups.find(({ occasion }) => occasion.label === detail?.label);
  const index = group?.suggestions.findIndex(({ id }) => id === detail?.id) ?? -1;
  const suggestion = group?.suggestions[index];
  const more = groups
    .map(({ occasion, suggestions, visible }) => ({
      occasion,
      suggestions: suggestions.slice(visible, visible + MAX_MORE),
    }))
    .filter(({ suggestions }) => suggestions.length > 0);

  return (
    <section className="suggestions">
      {groups.map(({ occasion, suggestions, visible, reason }) => (
        <div className="occasion" key={occasion.label}>
          <h2>{occasion.label}</h2>
          {reason && <p>{reason}</p>}
          <SuggestionRows
            suggestions={suggestions.slice(0, visible)}
            canLog={!occasion.tomorrow}
            onOpen={(id) => setOpened({ label: occasion.label, id })}
          />
        </div>
      ))}
      {more.length > 0 && (
        <button type="button" className="link" onClick={() => setOpened('andere')}>
          Andere Vorschläge
        </button>
      )}
      {opened === 'andere' && (
        <Sheet label="Andere Vorschläge" onClose={close}>
          <h2>Andere Vorschläge</h2>
          {more.map(({ occasion, suggestions }) => (
            <div className="more-ideas" key={occasion.label}>
              <h3>{occasion.label}</h3>
              <SuggestionRows
                suggestions={suggestions}
                canLog={!occasion.tomorrow}
                detail={3}
                onOpen={(id) => setOpened({ label: occasion.label, id })}
                onLogged={close}
              />
            </div>
          ))}
          <button type="button" className="button quiet" onClick={close}>
            Schliessen
          </button>
        </Sheet>
      )}
      {group && suggestion && (
        <SuggestionSheet
          key={suggestion.id}
          suggestion={suggestion}
          canLog={!group.occasion.tomorrow}
          onHide={() => void hide(suggestion.id)}
          onNext={() => {
            const next = group.suggestions[(index + 1) % group.suggestions.length];
            setOpened({ label: group.occasion.label, id: next.id });
          }}
          onClose={close}
        />
      )}
    </section>
  );
}
