import { useState } from 'react';
import credits from '../../data/bakeCredits.json';
import { addToShopping } from '../../data/repository';
import {
  bakedItems,
  ingredientsOf,
  kitchenAmount,
  pinterestUrl,
  shoppingOf,
  type Bake,
} from '../../domain/baking';
import { splitName } from '../../domain/foods';
import { shareOf, sumItems } from '../../domain/meals';
import { NUTRIENTS } from '../../domain/nutrients';
import { usePerson } from '../../hooks/usePerson';
import { navigate } from '../../router';
import { logMeal } from '../../services/logMeal';
import { BackButton } from '../../ui/controls';
import { describeDelivers } from '../../ui/delivers';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { MoreInfo } from '../../ui/MoreInfo';
import { showToast } from '../../ui/toastStore';
import { BakePicture } from './BakePicture';

const PLURAL: Record<Bake['piece'], string> = {
  Stück: 'Stück',
  Scheibe: 'Scheiben',
  Riegel: 'Riegel',
  Portion: 'Portionen',
};
const TOP_NUTRIENTS = 4;

interface Credit {
  author: string;
  licence: string;
  page: string;
}

const formatMinutes = (minutes: number) =>
  minutes < 100 ? `${minutes} Minuten` : `rund ${Math.round(minutes / 30) / 2} Stunden`;

export function BakeScreen({ bake }: { bake: Bake }) {
  const { targets, rules } = usePerson();
  const [eaten, setEaten] = useState(1);
  const portion = bakedItems(bake, eaten);
  const totals = sumItems(portion);
  const best = NUTRIENTS.filter(({ key }) => !rules.neutral.includes(key))
    .map(({ key }) => ({ key, share: shareOf(totals, targets, key) }))
    .sort((a, b) => b.share - a.share);
  const credit = (credits as Record<string, Credit | undefined>)[bake.id];
  const name = (count: number) => (count === 1 ? bake.piece : PLURAL[bake.piece]);

  const eat = async () => {
    await logMeal(bake.title, portion);
    navigate('heute');
  };
  const shop = async () => {
    const count = await addToShopping(shoppingOf(bake));
    showToast({
      text: count > 0 ? `${count} auf der Einkaufsliste` : 'Steht alles schon auf der Liste',
      action: { label: 'Ansehen', run: () => navigate('einkauf') },
    });
  };

  return (
    <main className="screen baking detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <BakePicture bake={bake} />
      <h1>{bake.title}</h1>
      <p>
        {bake.pieces} {name(bake.pieces)}, {formatMinutes(bake.minutes)}
      </p>
      <h2>Zutaten</h2>
      <ul className="sheet-items">
        {ingredientsOf(bake).map((item) => (
          <li key={item.foodId}>
            {splitName(item.name).name}
            <span>{kitchenAmount(item)}</span>
          </li>
        ))}
        {bake.extras.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <button type="button" className="button" onClick={() => void shop()}>
        Auf die Einkaufsliste
      </button>
      <a
        className="button quiet"
        href={pinterestUrl(bake)}
        target="_blank"
        rel="noopener noreferrer"
      >
        Mehr davon auf Pinterest
      </a>
      <h2>Zubereitung</h2>
      <ol className="bake-steps">
        {bake.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <section className="portion-card">
        <div className="stepper">
          <span>
            <b>{eaten}</b> {name(eaten)}, {formatNumber(totals.kcal)} kcal
          </span>
          <button
            type="button"
            aria-label="Weniger"
            disabled={eaten <= 1}
            onClick={() => setEaten(eaten - 1)}
          >
            <Icon name="minus" />
          </button>
          <button
            type="button"
            aria-label="Mehr"
            disabled={eaten >= bake.pieces}
            onClick={() => setEaten(eaten + 1)}
          >
            <Icon name="plus" />
          </button>
        </div>
        <p>
          {Math.round(totals.protein)} g Eiweiss, {Math.round(totals.carbs)} g Kohlenhydrate,{' '}
          {Math.round(totals.fat)} g Fett
        </p>
        <p>Deckt {describeDelivers(best, TOP_NUTRIENTS)}.</p>
        <button type="button" className="button" onClick={() => void eat()}>
          Gegessen, eintragen
        </button>
      </section>
      <MoreInfo
        notes={[
          {
            title: 'Pinterest',
            text: 'Der Knopf öffnet die passende Suche. Gefällt dir dort ein Rezept, mach einen Screenshot und speichere ihn unter «Deine Rezepte».',
          },
          {
            title: 'Was die Zahlen berücksichtigen',
            text: 'Beim Backen geht ein Teil von Vitamin C, Folat und anderen B-Vitaminen verloren. Die App zieht dafür grob geschätzt etwas ab.',
          },
        ]}
      >
        {credit && (
          <p className="hint">
            Beispielbild:{' '}
            <a href={credit.page} target="_blank" rel="noopener noreferrer">
              {credit.author}, Wikimedia Commons
            </a>
            , {credit.licence}, zugeschnitten
          </p>
        )}
      </MoreInfo>
    </main>
  );
}
