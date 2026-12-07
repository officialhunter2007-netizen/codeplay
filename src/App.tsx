import { lazy, Suspense, useEffect, useState } from 'react';
import HomeScreen from './screens/HomeScreen';
import { useProgressStore } from './store/useProgressStore';

const WorldMapScreen = lazy(() => import('./screens/WorldMapScreen'));
const LessonScreen = lazy(() => import('./screens/LessonScreen'));
const ProfileScreen = lazy(() => import('./screens/ProfileScreen'));
const StyleGuideScreen = lazy(() => import('./screens/StyleGuideScreen'));

type Screen = 'home' | 'map' | 'lesson' | 'profile' | 'achievements' | 'styleguide';
const screens: Screen[] = ['home', 'map', 'lesson', 'profile', 'achievements', 'styleguide'];

const screenFromHash = (): Screen => {
  const value = window.location.hash.slice(1) as Screen;
  return screens.includes(value) ? value : 'home';
};

export default function App() {
  const [screen, setScreen] = useState<Screen>(screenFromHash);
  const theme = useProgressStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.dataset.appReady = 'true';
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    const handleHash = () => setScreen(screenFromHash());
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigate = (next: Screen) => {
    if (screen === next) return;
    window.location.hash = next;
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  let view;
  switch (screen) {
    case 'map':
      view = <WorldMapScreen onHome={() => navigate('home')} onStartLesson={() => navigate('lesson')} onProfile={() => navigate('profile')} onAchievements={() => navigate('achievements')} />;
      break;
    case 'lesson':
      view = <LessonScreen onExit={() => navigate('map')} />;
      break;
    case 'profile':
    case 'achievements':
      view = <ProfileScreen initialTab={screen} onBack={() => navigate('map')} onMap={() => navigate('map')} />;
      break;
    case 'styleguide':
      view = <StyleGuideScreen onBack={() => navigate('map')} />;
      break;
    default:
      view = <HomeScreen onEnterWorld={() => navigate('map')} />;
  }
  return <Suspense fallback={<div className="app-loading"><span dir="ltr">CodePlay.</span><p>نجهّز رحلتك...</p></div>}>{view}</Suspense>;
}
