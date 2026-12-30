import { useState } from 'react';
import { changeProfile } from '../../data/repository';
import { cycleStatus, focusOfCycle, PHASE_FOOD } from '../../domain/cycle';
import { shiftDay } from '../../domain/days';
import { groupByDay, isComplete, sharesByDay } from '../../domain/garden';
import { addTotals, sumMeals, type Meal } from '../../domain/meals';
import type { Profile } from '../../domain/needs';
import { VALUE_INFO, type NutrientTotals } from '../../domain/nutrients';
import { nextOccasion, suggest, type Suggestion } from '../../domain/suggestions';
import { supplementTotals } from '../../domain/supplements';
import { findTheme } from '../../domain/themes';
import { useHistory, type History } from '../../hooks/useHistory';
import { logMeal } from '../../services/logMeal';
import { describeDelivers } from '../../ui/delivers';
import { formatList, formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';

const VISIBLE = 2;

function suggestForNow(
  history: History | undefined,
  profile: Profile,
  targets: NutrientTotals,
  hasCycle: boolean,
) {
  if (!history) return null;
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
  const occasion = nextOccasion(new Date(), mealsToday, targets.kcal - eatenToday.kcal);
  const suggestions = suggest({
    occasion,
    targets,
    eatenToday,
    eatenYesterday,
    focus: [...cycleFocus, ...(theme?.roles.map(([key]) => key) ?? [])],
    diet: profile.diet,
    hidden: profile.hiddenIdeas,
    history: meals,
    today,
  });

  const delivers = suggestions[0]?.delivers.map(({ key }) => key) ?? [];
  const missed = suggestions[0]?.delivers.filter(({ missedYesterday }) => missedYesterday) ?? [];
  const missedLabels = missed.slice(0, 2).map(({ key }) => VALUE_INFO[key].label);
  const reason = () => {
    if (occasion.tomorrow) return 'Für heute hast du genug gegessen.';
    if (missedLabels.length > 0) {
      return `Gestern ${missedLabels.length === 1 ? 'kam' : 'kamen'} ${formatList(missedLabels)} zu kurz.`;
    }
    if (status && delivers.includes(PHASE_FOOD[status.phase].keys[0])) {
      return PHASE_FOOD[status.phase].text;
    }
    if (theme && delivers.some((key) => theme.roles.some(([role]) => role === key))) {
      return `Gut für: ${theme.label}.`;
    }
    return 'Passt zu dem, was heute noch offen ist.';
  };
  return { occasion, suggestions, reason: reason() };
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
      {canLog && (
        <button type="button" className="button" onClick={() => void log()}>
          Gegessen, eintragen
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

interface SuggestionSectionProps {
  profile: Profile;
  targets: NutrientTotals;
  hasCycle: boolean;
}

/** Was jetzt guttäte: nach Uhrzeit, offenen Nährstoffen und dem, was gestern fehlte. */
export function SuggestionSection({ profile, targets, hasCycle }: SuggestionSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const result = suggestForNow(useHistory(), profile, targets, hasCycle);
  if (!result || result.suggestions.length === 0) return null;
  const { occasion, suggestions, reason } = result;
  const openIndex = suggestions.findIndex(({ id }) => id === openId);
  const open = suggestions[openIndex];

  const hide = async (id: string) => {
    setOpenId(null);
    await changeProfile({ hiddenIdeas: [...(profile.hiddenIdeas ?? []), id] });
  };

  return (
    <section className="suggestions">
      <h2>{occasion.label}</h2>
      <p>{reason}</p>
      <ul>
        {suggestions.slice(0, VISIBLE).map((suggestion) => (
          <li key={suggestion.id}>
            <button
              type="button"
              className="suggestion-open"
              onClick={() => setOpenId(suggestion.id)}
            >
              <b>{suggestion.title}</b>
              {formatNumber(suggestion.kcal)} kcal, {describeDelivers(suggestion.delivers)}
            </button>
            {!occasion.tomorrow && (
              <button
                type="button"
                className="round-button"
                aria-label={`${suggestion.title} eintragen`}
                onClick={() => void logMeal(suggestion.title, suggestion.items)}
              >
                <Icon name="plus" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {open && (
        <SuggestionSheet
          key={open.id}
          suggestion={open}
          canLog={!occasion.tomorrow}
          onHide={() => void hide(open.id)}
          onNext={() => setOpenId(suggestions[(openIndex + 1) % suggestions.length].id)}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}
