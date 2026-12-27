import { ArrowRight, Moon, Sun } from 'lucide-react';
import Logo from './Logo';
import { ar } from '../i18n/ar';
import { useProgressStore } from '../store/useProgressStore';

/** شريط أعلى صفحات البوابة: رجوع، الشعار، وتبديل المظهر. */
export default function TrackHeader({ onBack }: { onBack?: () => void }) {
  const theme = useProgressStore((state) => state.theme);
  const setTheme = useProgressStore((state) => state.setTheme);

  return (
    <header className="track-header page-shell">
      <Logo />
      <div className="track-header__actions">
        <button className="theme-toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={theme === 'light' ? ar.darkMode : ar.lightMode}>
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        {onBack && <button className="track-back" onClick={onBack}><ArrowRight size={17} aria-hidden="true" />{ar.back}</button>}
      </div>
    </header>
  );
}
