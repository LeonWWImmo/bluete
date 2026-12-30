import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { loadProfile } from './data/repository';
import { dayKey, isDayKey } from './domain/days';
import { findMarker, type Person } from './domain/bloodMarkers';
import { ageOf, dailyNeeds, phaseOf, type Profile } from './domain/needs';
import { findTheme } from './domain/themes';
import { useRoute, type Route } from './router';
import { BodyScreen } from './screens/body/BodyScreen';
import { MarkerScreen } from './screens/body/MarkerScreen';
import { MarkersScreen } from './screens/body/MarkersScreen';
import { ThemeScreen } from './screens/body/ThemeScreen';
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
import { Toast } from './ui/Toast';

function CurrentScreen({ route: { screen, param }, profile }: { route: Route; profile: Profile }) {
  const { targets } = dailyNeeds(profile);
  const age = ageOf(profile);
  const person: Person = { sex: profile.sex, age, phase: phaseOf(profile, age) };
  const hasCycle = person.sex === 'w' && person.phase === 'periode';
  const day = param && isDayKey(param) ? param : dayKey(new Date());
  switch (screen) {
    case 'heute':
      return <TodayScreen day={day} profile={profile} targets={targets} hasCycle={hasCycle} />;
    case 'essen':
      return <MealsScreen day={day} />;
    case 'aufnehmen':
      return <CaptureScreen />;
    case 'suchen':
      return <SearchScreen mealId={param === day ? undefined : param} day={day} />;
    case 'mahlzeit':
      return <MealScreen key={param} id={param ?? ''} targets={targets} />;
    case 'garten':
      return <GardenScreen targets={targets} hasCycle={hasCycle} view={param} />;
    case 'koerper': {
      const theme = findTheme(param);
      return theme ? (
        <ThemeScreen key={theme.id} theme={theme} targets={targets} person={person} />
      ) : (
        <BodyScreen profile={profile} targets={targets} hasCycle={hasCycle} />
      );
    }
    case 'blutwerte':
      return <MarkersScreen person={person} />;
    case 'blutwert': {
      const marker = findMarker(param);
      return marker ? (
        <MarkerScreen key={marker.id} marker={marker} person={person} targets={targets} />
      ) : (
        <MarkersScreen person={person} />
      );
    }
    case 'bedarf':
      return <NeedsScreen profile={profile} targets={targets} age={age} />;
  }
}

const SCREENS_WITHOUT_NAV = ['aufnehmen', 'suchen', 'mahlzeit', 'blutwerte', 'blutwert', 'bedarf'];

const hasNav = ({ screen, param }: Route) =>
  !SCREENS_WITHOUT_NAV.includes(screen) && !(screen === 'koerper' && findTheme(param));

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
          <Toast />
          {hasNav(route) && <Nav current={route.screen} />}
        </>
      )}
    </div>
  );
}
