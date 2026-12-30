import { useState } from 'react';
import { ArrowRight, Check, Clock3, Lock, Play, Star, Trophy, UserRound } from 'lucide-react';
import MobileNav from '../components/MobileNav';
import { getWorldPack, type CurriculumItem, type WorldId } from '../packs';
import { ar } from '../i18n/ar';
import { calculateChallengeProgress, useProgressStore, useTotalStars } from '../store/useProgressStore';
import '../styles/journey-board.css';

type Status = 'done' | 'current' | 'open' | 'locked';

const statusLabels: Record<Status, string> = { done: 'مكتمل', current: 'قيد التعلم', open: 'متاح', locked: 'مقفل' };
const stageNames = ['الأساسيات', 'التحكم والتنظيم', 'البيانات', 'المرجع والذاكرة'];
/** رمز كل محطة من الكود الذي تعلّمه، بترتيب المنهج. */
const glyphs = ['cout', 'int x', 'cin', '+ −', 'if', 'for', 'f( )', '[ ]', 'vector', 'struct', '"abc"', 'file', '&x', '*p', 'p[i]', 'new'];
const PER_STAGE = 4;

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
  const selected = items.find((item) => item.id === (picked ?? next?.id)) ?? items[0];
  const status = selected ? statusFor(selected) : 'locked';
  const glyph = (item: CurriculumItem) => (worldId === 'cpp' ? glyphs[item.number - 1] : undefined) ?? String(item.number);
  const stages = Array.from({ length: Math.ceil(items.length / PER_STAGE) }, (_, index) => items.slice(index * PER_STAGE, (index + 1) * PER_STAGE));
  const percent = journey.total ? Math.round((journey.completed / journey.total) * 100) : 0;

  return (
    <div className="map-screen board" data-world={worldId}>
      <header className="board-top">
        <button className="board-icon" onClick={onHome} aria-label={ar.back}><ArrowRight size={20} /></button>
        <div className="board-title">
          <h1>{pack.worldName}</h1>
          <p>{journey.completed} من {journey.total} محطات{stars > 0 && <><Star size={13} fill="currentColor" />{stars}</>}</p>
          <progress max={100} value={percent} aria-label="تقدمك في الرحلة" />
        </div>
        <button className="board-icon" onClick={onAchievements} aria-label="إنجازاتك"><Trophy size={19} /></button>
        <button className="board-icon" onClick={onProfile} aria-label={ar.profile}><UserRound size={19} /></button>
      </header>

      <main className="board-main">
        {selected && (
          <aside className="board-lesson" aria-live="polite">
            <span className="board-lesson-glyph" dir="ltr" aria-hidden="true">{glyph(selected)}</span>
            <small>المحطة {selected.number}، {statusLabels[status]}</small>
            <h2>{selected.title}</h2>
            <p>{selected.learn}</p>
            <span className="board-duration"><Clock3 size={15} />{selected.duration}</span>
            <button className="board-go" disabled={status === 'locked'} onClick={() => { pack.setActiveChallenge(selected.id); onStartLesson(); }}>
              <Play size={18} fill="currentColor" />{status === 'locked' ? ar.comingSoon : status === 'current' ? ar.continue : ar.start}
            </button>
          </aside>
        )}

        <div className="board-path">
          {stages.map((stage, stageIndex) => (
            <section className="board-stage" key={stage[0]!.id}>
              <h2>{stageNames[stageIndex] ?? `المرحلة ${stageIndex + 1}`}</h2>
              <ol dir={stageIndex % 2 ? 'ltr' : 'rtl'}>
                {stage.map((item) => {
                  const state = statusFor(item);
                  return (
                    <li className={`journey-stop is-${state}`} key={item.id}>
                      <button className="challenge-node" aria-pressed={item.id === selected?.id} onClick={() => setPicked(item.id)} aria-label={`${item.number}. ${item.title} — ${statusLabels[state]}`}>
                        <span className="node-disc">
                          <b dir="ltr">{glyph(item)}</b>
                          <i>{state === 'done' ? <Check size={12} strokeWidth={4} /> : state === 'locked' ? <Lock size={11} /> : item.number}</i>
                        </span>
                        <span className="node-name" dir="rtl">{item.shortTitle}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </main>
      <MobileNav active="map" onMap={() => {}} onProfile={onProfile} onAchievements={onAchievements} />
    </div>
  );
}
