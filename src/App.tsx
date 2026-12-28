import { lazy, Suspense, useEffect, useState } from 'react';
import HomeScreen from './screens/HomeScreen';
import { useProgressStore } from './store/useProgressStore';
import LoginScreen from './reviewers/LoginScreen';
import StudentNameScreen from './screens/StudentNameScreen';
import ReviewerBar from './reviewers/ReviewerBar';
import {
  activeReviewerId,
  bindActiveReviewer,
  clearActiveReviewer,
  fetchCurrentUser,
  logoutReviewer,
  type ReviewerUser,
} from './reviewers/storageScope';
import { useReviewerMonitor } from './reviewers/useReviewerMonitor';
import { resetTelemetrySession } from './engine/telemetry';
import { getActiveWorldId, setActiveWorld, type WorldId } from './packs';
import SessionRecorder from './recording/SessionRecorder';

const WorldMapScreen = lazy(() => import('./screens/WorldMapScreen'));
const LessonScreen = lazy(() => import('./screens/LessonScreen'));
const ProfileScreen = lazy(() => import('./screens/ProfileScreen'));
const CodePlayScreen = lazy(() => import('./screens/CodePlayScreen'));
const UniversityScreen = lazy(() => import('./screens/UniversityScreen'));
const StyleGuideScreen = lazy(() => import('./screens/StyleGuideScreen'));
const AdminDashboard = lazy(() => import('./reviewers/AdminDashboard'));

type Screen = 'home' | 'codeplay' | 'university' | 'map' | 'lesson' | 'profile' | 'achievements' | 'styleguide';
const screens: Screen[] = ['home', 'codeplay', 'university', 'map', 'lesson', 'profile', 'achievements', 'styleguide'];

const screenFromHash = (): Screen => {
  const value = window.location.hash.slice(1) as Screen;
  return screens.includes(value) ? value : 'home';
};

export default function App() {
  const [user, setUser] = useState<ReviewerUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchCurrentUser().then((current) => {
      if (!active) return;
      if (!current) {
        clearActiveReviewer();
        setAuthReady(true);
        return;
      }
      if (current.role === 'reviewer' && !current.guest && activeReviewerId() !== current.id) {
        bindActiveReviewer(current.id);
        resetTelemetrySession();
        window.location.reload();
        return;
      }
      if (current.role === 'admin') clearActiveReviewer();
      setUser(current);
      setAuthReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    document.documentElement.dataset.appReady = 'true';
  }, [authReady]);

  const logout = async () => {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 15_000);
      const onFinalized = () => {
        window.clearTimeout(timer);
        resolve();
      };
      window.addEventListener('codeplay:recording-finalized', onFinalized, { once: true });
      window.dispatchEvent(new Event('codeplay:finalize-recording'));
    });
    await logoutReviewer();
    clearActiveReviewer();
    resetTelemetrySession();
    window.location.reload();
  };

  if (!authReady) {
    return <div className="app-loading auth-loading"><span dir="ltr">CodePlay.</span><p>نتحقق من جلسة المراجعة…</p></div>;
  }
  if (!user) {
    return <LoginScreen onLoggedIn={(loggedIn) => {
      if (loggedIn.role === 'reviewer' && !loggedIn.guest) {
        window.location.reload();
        return;
      }
      if (loggedIn.role === 'admin') clearActiveReviewer();
      setUser(loggedIn);
    }} />;
  }
  if (user.role === 'admin') {
    return (
      <Suspense fallback={<div className="app-loading"><span dir="ltr">CodePlay.</span><p>نجهّز لوحة المراجعين…</p></div>}>
        <AdminDashboard user={user} onLogout={() => void logout()} />
      </Suspense>
    );
  }
  return <ReviewerWorkspace user={user} onLogout={() => void logout()} />;
}

function ReviewerWorkspace({ user, onLogout }: { user: ReviewerUser; onLogout: () => void }) {
  const [screen, setScreen] = useState<Screen>(screenFromHash);
  const [worldId, setWorldId] = useState<WorldId>(getActiveWorldId);
  const theme = useProgressStore((state) => state.theme);
  const studentName = useProgressStore((state) => state.studentName);
  const setStudentName = useProgressStore((state) => state.setStudentName);
  useReviewerMonitor(user);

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

  const enterWorld = (nextWorld: WorldId) => {
    setActiveWorld(nextWorld);
    setWorldId(nextWorld);
    navigate('map');
  };

  // «صديقي» هو الاسم الافتراضي، أي أن الطالب لم يُدخل اسمه بعد.
  if (user.guest && studentName === 'صديقي') return <StudentNameScreen onSubmit={setStudentName} />;

  let view;
  switch (screen) {
    case 'map':
      view = <WorldMapScreen worldId={worldId} onHome={() => navigate('codeplay')} onStartLesson={() => navigate('lesson')} onProfile={() => navigate('profile')} onAchievements={() => navigate('achievements')} />;
      break;
    case 'lesson':
      view = <LessonScreen worldId={worldId} onExit={() => navigate('map')} />;
      break;
    case 'profile':
    case 'achievements':
      view = <ProfileScreen initialTab={screen} onBack={() => navigate('map')} onMap={() => navigate('map')} onProfile={() => navigate('profile')} onAchievements={() => navigate('achievements')} />;
      break;
    case 'codeplay':
      view = <CodePlayScreen onEnterWorld={enterWorld} onBack={() => navigate('home')} />;
      break;
    case 'university':
      view = <UniversityScreen onBack={() => navigate('home')} />;
      break;
    case 'styleguide':
      view = <StyleGuideScreen onBack={() => navigate('map')} />;
      break;
    default:
      view = <HomeScreen onCodePlay={() => navigate('codeplay')} onUniversity={() => navigate('university')} />;
  }

  return (
    <>
      <Suspense fallback={<div className="app-loading"><span dir="ltr">CodePlay.</span><p>نجهّز رحلتك...</p></div>}>{view}</Suspense>
      <SessionRecorder user={user} />
      {!user.guest && <ReviewerBar user={user} onLogout={onLogout} />}
    </>
  );
}
