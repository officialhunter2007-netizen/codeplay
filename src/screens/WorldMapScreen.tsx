import { useState } from 'react';
import { ArrowRight, Play, Star, Trophy, UserRound } from 'lucide-react';
import MobileNav from '../components/MobileNav';
import { getWorldPack, type CurriculumItem, type WorldId } from '../packs';
import { ar } from '../i18n/ar';
import { calculateChallengeProgress, useProgressStore, useTotalStars } from '../store/useProgressStore';
import '../styles/space-theme.css';
import JourneyScene from '../components/JourneyScene';

type Status = 'done' | 'current' | 'open' | 'locked';

interface WorldMapScreenProps {
  worldId: WorldId;
  onHome: () => void;
  onStartLesson: () => void;
  onProfile: () => void;
  onAchievements: () => void;
}

export default function WorldMapScreen({ worldId, onHome, onStartLesson, onProfile, onAchievements }: WorldMapScreenProps) {
  const pack = getWorldPack(worldId);
  const items: CurriculumItem[] = [...pack.curriculum].sort((a, b) => a.number - b.number);
  const completions = useProgressStore((state) => state.completions);
  const session = useProgressStore((state) => state.session);
  const sessions = useProgressStore((state) => state.sessions);
  const stars = useTotalStars();
  const journey = calculateChallengeProgress(completions, pack.challenges.map((challenge) => challenge.id));
  const [picked, setPicked] = useState<CurriculumItem['id'] | null>(null);

  const statusFor = (item: CurriculumItem): Status => {
    if (completions[item.id]) return 'done';
    if (!pack.challenges.some((challenge) => challenge.id === item.id)) return 'locked';
    return sessions?.[item.id] || session?.challengeId === item.id ? 'current' : 'open';
  };
  const next = items.find((item) => item.id === session?.challengeId && statusFor(item) === 'current')
    ?? items.find((item) => statusFor(item) === 'current')
    ?? items.find((item) => statusFor(item) === 'open');
  const openId = picked ?? next?.id;
  const launch = (item: CurriculumItem) => {
    pack.setActiveChallenge(item.id);
    onStartLesson();
  };

  const active = Math.max(0, items.findIndex((item) => item.id === openId));
  const item = items[active]!;
  const status = statusFor(item);
  const codes: Record<string, string> = { message: 'cout <<', box: 'int x;', messages: 'cin >>' };

  return (
    <div className="space-map" data-world={worldId}>
      <JourneyScene
        stations={items.map((entry) => ({ code: codes[entry.icon] ?? '{ }', done: statusFor(entry) === 'done' }))}
        active={active}
        onPick={(index) => setPicked(items[index]!.id)}
      />
      <header className="space-top">
        <button className="space-icon" onClick={onHome} aria-label={ar.back}><ArrowRight size={20} /></button>
        <div className="space-title"><h1>{pack.worldName}</h1><p>{journey.completed} من {journey.total} محطات{stars > 0 && <> <Star size={13} fill="currentColor" /> {stars}</>}</p></div>
        <div className="space-actions">
          <button className="space-icon" onClick={onAchievements} aria-label="إنجازاتك"><Trophy size={19} /></button>
          <button className="space-icon" onClick={onProfile} aria-label={ar.profile}><UserRound size={19} /></button>
        </div>
      </header>
      <main className="space-deck">
        <nav aria-label="المحطات">
          {items.map((entry, index) => (
            <button key={entry.id} aria-current={index === active} onClick={() => setPicked(entry.id)}>{entry.shortTitle}</button>
          ))}
        </nav>
        <section className="space-card" key={item.id}>
          <h2>{item.title}</h2>
          <p>{item.learn}</p>
          <button className="space-go" disabled={status === 'locked'} onClick={() => launch(item)}>
            <Play size={18} fill="currentColor" />{status === 'locked' ? ar.comingSoon : status === 'current' ? ar.continue : ar.start}
          </button>
          <small>{item.duration}</small>
        </section>
      </main>
      <MobileNav active="map" onMap={() => {}} onProfile={onProfile} onAchievements={onAchievements} />
    </div>
  );
}
