import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { loadProfile } from './data/repository';
import { dayKey, isDayKey } from './domain/days';
import { dailyNeeds, type Profile } from './domain/needs';
import { useRoute, type Route } from './router';
import { CaptureScreen } from './screens/CaptureScreen';
import { GardenScreen } from './screens/GardenScreen';
import { MealScreen } from './screens/MealScreen';
import { MealsScreen } from './screens/MealsScreen';
import { NeedsScreen } from './screens/NeedsScreen';
import { SearchScreen } from './screens/SearchScreen';
import { TodayScreen } from './screens/TodayScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { watchQueue } from './services/queue';
import { Nav } from './ui/Nav';

function CurrentScreen({ route: { screen, param }, profile }: { route: Route; profile: Profile }) {
  const { targets } = dailyNeeds(profile);
  const day = param && isDayKey(param) ? param : dayKey(new Date());
  switch (screen) {
    case 'heute':
      return <TodayScreen day={day} targets={targets} />;
    case 'essen':
      return <MealsScreen day={day} />;
    case 'aufnehmen':
      return <CaptureScreen />;
    case 'suchen':
      return <SearchScreen mealId={param} />;
    case 'mahlzeit':
      return <MealScreen key={param} id={param ?? ''} targets={targets} />;
    case 'garten':
      return <GardenScreen targets={targets} />;
    case 'bedarf':
      return <NeedsScreen profile={profile} />;
  }
}

const SCREENS_WITHOUT_NAV = ['aufnehmen', 'suchen', 'mahlzeit'];

export function App() {
  const route = useRoute();
  const profile = useLiveQuery(loadProfile);
  useEffect(watchQueue, []);

  return (
    <div className="device">
      {profile === null && <WelcomeScreen />}
      {profile && (
        <>
          <CurrentScreen route={route} profile={profile} />
          {!SCREENS_WITHOUT_NAV.includes(route.screen) && <Nav current={route.screen} />}
        </>
      )}
    </div>
  );
}
