import { useEffect, useMemo } from 'react';
import { watchProfile } from './data/profileStore';
import { findBake } from './domain/baking';
import { findMarker } from './domain/bloodMarkers';
import { dayKey, isDayKey } from './domain/days';
import type { Profile } from './domain/needs';
import { findTheme } from './domain/themes';
import { useClock } from './hooks/useClock';
import { personFrom, PersonContext } from './hooks/usePerson';
import { useProfile } from './hooks/useProfile';
import { useRoute, type Route } from './router';
import { BakeScreen } from './screens/baking/BakeScreen';
import { BakingScreen } from './screens/baking/BakingScreen';
import { BodyScreen } from './screens/body/BodyScreen';
import { LabReportScreen } from './screens/body/LabReportScreen';
import { MarkerScreen } from './screens/body/MarkerScreen';
import { MarkersScreen } from './screens/body/MarkersScreen';
import { ThemeScreen } from './screens/body/ThemeScreen';
import { CaptureScreen } from './screens/CaptureScreen';
import { GardenScreen } from './screens/GardenScreen';
import { MealScreen } from './screens/MealScreen';
import { MealsScreen } from './screens/MealsScreen';
import { NeedsScreen } from './screens/NeedsScreen';
import { PantryScreen } from './screens/PantryScreen';
import { ConditionsScreen } from './screens/person/ConditionsScreen';
import { WeightScreen } from './screens/person/WeightScreen';
import { NEW_RECIPE, RecipeScreen } from './screens/recipes/RecipeScreen';
import { NewRecipeScreen } from './screens/recipes/NewRecipeScreen';
import { RecipesScreen } from './screens/recipes/RecipesScreen';
import { BackupScreen } from './screens/settings/BackupScreen';
import { SearchScreen } from './screens/SearchScreen';
import { ShoppingScreen } from './screens/ShoppingScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { TodayScreen } from './screens/TodayScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { WidgetScreen } from './screens/WidgetScreen';
import { keepStorage } from './services/backupFile';
import { watchOfflineModel } from './services/offlineModel';
import { watchProductPack } from './services/productPack';
import { enrichHistory } from './services/products';
import { watchQueue } from './services/queue';
import { Loading } from './ui/Loading';
import { Nav } from './ui/Nav';
import { Toast } from './ui/Toast';

function CurrentScreen({ screen, param }: Route) {
  const day = param && isDayKey(param) ? param : dayKey(new Date());
  switch (screen) {
    case 'heute':
      return <TodayScreen day={day} />;
    case 'essen':
      return <MealsScreen day={day} />;
    case 'aufnehmen':
      return <CaptureScreen />;
    case 'suchen':
      return <SearchScreen mealId={param === day ? undefined : param} day={day} />;
    case 'mahlzeit':
      return <MealScreen key={param} id={param ?? ''} />;
    case 'rezepte':
      return <RecipesScreen />;
    case 'rezept':
      return param === NEW_RECIPE ? (
        <NewRecipeScreen />
      ) : (
        <RecipeScreen key={param} id={param ?? ''} />
      );
    case 'einkauf':
      return <ShoppingScreen />;
    case 'vorrat':
      return <PantryScreen />;
    case 'backen': {
      const bake = findBake(param);
      return bake ? <BakeScreen key={bake.id} bake={bake} /> : <BakingScreen />;
    }
    case 'training':
      return <TrainingScreen />;
    case 'garten':
      return <GardenScreen view={param} />;
    case 'koerper': {
      const theme = findTheme(param);
      return theme ? <ThemeScreen key={theme.id} theme={theme} /> : <BodyScreen />;
    }
    case 'blutwerte':
      return <MarkersScreen />;
    case 'blutwert': {
      const marker = findMarker(param);
      return marker ? <MarkerScreen key={marker.id} marker={marker} /> : <MarkersScreen />;
    }
    case 'befund':
      return <LabReportScreen />;
    case 'gewicht':
      return <WeightScreen />;
    case 'besonderheiten':
      return <ConditionsScreen />;
    case 'bedarf':
      return <NeedsScreen />;
    case 'sicherung':
      return <BackupScreen />;
    case 'widget':
      return <WidgetScreen hint={param} />;
  }
}

const SCREENS_WITH_NAV = ['heute', 'essen', 'garten', 'koerper'];

const hasNav = ({ screen, param }: Route) =>
  SCREENS_WITH_NAV.includes(screen) && !(screen === 'koerper' && findTheme(param));

function PersonalApp({ profile }: { profile: Profile }) {
  const route = useRoute();
  useClock();
  const info = useMemo(() => personFrom(profile), [profile]);
  return (
    <PersonContext value={info}>
      <CurrentScreen {...route} />
      <Toast />
      {hasNav(route) && <Nav current={route.screen} />}
    </PersonContext>
  );
}

export function App() {
  const profile = useProfile();
  useEffect(watchProfile, []);
  useEffect(watchQueue, []);
  const hasProfile = Boolean(profile);
  useEffect(() => {
    if (!hasProfile) return;
    void keepStorage();
    const stops = [watchOfflineModel(), watchProductPack(() => void enrichHistory())];
    return () => stops.forEach((stop) => stop());
  }, [hasProfile]);
  return (
    <div className="device">
      {profile === undefined && <Loading className="screen today" />}
      {profile === null && <WelcomeScreen />}
      {profile && <PersonalApp profile={profile} />}
    </div>
  );
}
