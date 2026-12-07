import { Map, Trophy, UserRound } from 'lucide-react';
import { ar } from '../i18n/ar';

export default function MobileNav({ active, onMap, onProfile, onAchievements }: { active: 'map' | 'profile' | 'achievements'; onMap: () => void; onProfile: () => void; onAchievements: () => void }) {
  return (
    <nav className="mobile-bottom-nav" aria-label="التنقل السفلي">
      <button className={active === 'map' ? 'active' : ''} onClick={onMap}><Map size={20} /><span>{ar.map}</span></button>
      <button className={active === 'achievements' ? 'active' : ''} onClick={onAchievements}><Trophy size={20} /><span>{ar.achievements}</span></button>
      <button className={active === 'profile' ? 'active' : ''} onClick={onProfile}><UserRound size={20} /><span>{ar.profile}</span></button>
    </nav>
  );
}
