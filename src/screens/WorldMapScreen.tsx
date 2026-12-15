import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Box,
  Calculator,
  Check,
  ChevronLeft,
  Clock3,
  Dices,
  FileText,
  Flame,
  GitBranch,
  GitMerge,
  KeyRound,
  ListOrdered,
  ListTree,
  LockKeyhole,
  Mail,
  MapPinned,
  MessageSquareCode,
  MessagesSquare,
  PackageOpen,
  Play,
  Repeat2,
  Shapes,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Type,
  UserRound,
  WandSparkles,
  X,
} from 'lucide-react';
import Logo from '../components/Logo';
import RamezAvatar from '../components/RamezAvatar';
import MobileNav from '../components/MobileNav';
import { getWorldPack, type CurriculumItem, type WorldId } from '../packs';
import { ar } from '../i18n/ar';
import { calculateChallengeProgress, useProgressStore, useTotalStars } from '../store/useProgressStore';
import { scopedStorageKey } from '../reviewers/storageScope';

type NodeStatus = 'completed' | 'available' | 'inProgress' | 'locked';

const formatArabicNumber = (value: number) => value.toLocaleString('ar-EG');

const formatChallengeCount = (count: number): string => {
  if (count === 1) return 'تحدٍّ واحد';
  if (count === 2) return 'تحدّيين';
  if (count > 10) return `${formatArabicNumber(count)} تحدياً`;
  return `${formatArabicNumber(count)} تحديات`;
};

export const formatJourneyProgress = (completed: number, total: number): string => {
  const totalText = formatChallengeCount(total);
  if (completed === 0) return `أكملت ٠ من ${totalText}`;
  if (completed === 1) return `أكملت تحدياً واحداً من ${totalText}`;
  if (completed === 2) return `أكملت تحدّيين اثنين من ${totalText}`;
  if (completed > 10) return `أكملت ${formatArabicNumber(completed)} تحدياً من ${totalText}`;
  return `أكملت ${formatArabicNumber(completed)} تحديات من ${totalText}`;
};

interface WorldMapScreenProps {
  worldId: WorldId;
  onHome: () => void;
  onStartLesson: () => void;
  onProfile: () => void;
  onAchievements: () => void;
}

function ChallengeIcon({ name, size = 22 }: { name: string; size?: number }) {
  const props = { size };
  switch (name) {
    case 'message': return <MessageSquareCode {...props} />;
    case 'box': return <Box {...props} />;
    case 'messages': return <MessagesSquare {...props} />;
    case 'calculator': return <Calculator {...props} />;
    case 'split': return <GitBranch {...props} />;
    case 'repeat': return <Repeat2 {...props} />;
    case 'wand': return <WandSparkles {...props} />;
    case 'list': return <ListOrdered {...props} />;
    case 'text': return <Type {...props} />;
    case 'key': return <KeyRound {...props} />;
    case 'dice': return <Dices {...props} />;
    case 'logic': return <GitMerge {...props} />;
    case 'switch': return <ListTree {...props} />;
    case 'struct': return <PackageOpen {...props} />;
    case 'file': return <FileText {...props} />;
    case 'shield': return <ShieldCheck {...props} />;
    case 'shapes': return <Shapes {...props} />;
    case 'mail': return <Mail {...props} />;
    case 'map': return <MapPinned {...props} />;
    default: return <Trophy {...props} />;
  }
}

export default function WorldMapScreen({ worldId, onHome, onStartLesson, onProfile, onAchievements }: WorldMapScreenProps) {
  const pack = getWorldPack(worldId);
  const curriculumItems: CurriculumItem[] = [...pack.curriculum].sort((a, b) => a.number - b.number);
  const playableChallengeIds = pack.challenges.map((challenge) => challenge.id);
  const completions = useProgressStore((state) => state.completions);
  const session = useProgressStore((state) => state.session);
  const sessions = useProgressStore((state) => state.sessions);
  const streak = useProgressStore((state) => state.streak);
  const stars = useTotalStars();
  const [selected, setSelected] = useState<CurriculumItem | null>(null);
  const [greeting, setGreeting] = useState(() => !sessionStorage.getItem(scopedStorageKey('codeplay-map-greeted')));
  const journey = calculateChallengeProgress(completions, playableChallengeIds);
  const completedPlayableCount = journey.completed;
  const overallProgress = journey.percentage;
  const selectedIsPlayable = selected
    ? pack.challenges.some((challenge) => challenge.id === selected.id)
    : false;

  const statusFor = (challenge: CurriculumItem): NodeStatus => {
    if (completions[challenge.id]) return 'completed';

    const playableChallenge = pack.challenges.find((item) => item.id === challenge.id);
    if (!playableChallenge) return 'locked';
    return sessions?.[challenge.id] || session?.challengeId === challenge.id ? 'inProgress' : 'available';
  };

  const openChallenge = (challenge: CurriculumItem) => {
    if (statusFor(challenge) !== 'locked') setSelected(challenge);
  };

  const startChallenge = () => {
    if (!selected || !selectedIsPlayable || statusFor(selected) === 'locked') return;
    pack.setActiveChallenge(selected.id);
    onStartLesson();
  };

  const dismissGreeting = () => {
    sessionStorage.setItem(scopedStorageKey('codeplay-map-greeted'), '1');
    setGreeting(false);
  };

  return (
    <div className="map-screen" data-world={worldId}>
      <header className="map-header page-shell">
        <div className="map-header-start"><button className="round-icon-button" onClick={onHome} aria-label={ar.back}><ArrowRight size={19} /></button><Logo /></div>
        <div className="map-world-label"><span className="world-mini-icon">{pack.languageLabel}</span><div><strong>{pack.worldName}</strong><small>{pack.worldTitle}</small></div></div>
        <div className="map-user-stats"><span className="map-stat streak-stat"><Flame size={18} fill="currentColor" /><b>{streak}</b><small>{ar.dayStreak}</small></span><span className="map-stat"><Star size={18} fill="currentColor" /><b>{stars}</b><small>{ar.stars}</small></span><button className="profile-avatar" onClick={onProfile} aria-label={ar.profile}><UserRound size={19} /></button></div>
      </header>

      <main className="map-main page-shell">
        <section className="journey-intro">
          <div><span className="journey-eyebrow"><Sparkles size={15} />مسار المستكشف</span><h1>{ar.mapTitle}</h1><p>{ar.mapSubtitle}</p></div>
          <div className="journey-overall-progress"><div><span>تقدم العالم</span><strong>{formatArabicNumber(overallProgress)}٪</strong></div><div className="overall-progress-track"><motion.span animate={{ width: `${overallProgress}%` }} /></div><small>{formatJourneyProgress(completedPlayableCount, journey.total)}</small></div>
        </section>

        {greeting && (
          <motion.div className="map-teacher-note" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <RamezAvatar emotion="happy" compact />
            <div><strong>أهلاً بك في {pack.worldName}!</strong><p>اختر النقطة المضيئة، وسأكون معك داخل الدرس خطوة بخطوة.</p></div>
            <button onClick={dismissGreeting} aria-label="إغلاق"><X size={16} /></button>
          </motion.div>
        )}

        <section className="journey-map" aria-label={`خريطة تحديات ${pack.languageLabel}`}>
          <div className="journey-path-line" aria-hidden="true"><svg viewBox="0 0 100 1200" preserveAspectRatio="none"><path d="M50 0 C78 80 22 140 50 220 C78 300 22 360 50 440 C78 520 22 580 50 660 C78 740 22 800 50 880 C78 960 22 1040 50 1200" /></svg></div>
          {curriculumItems.map((challenge, index) => {
            const status = statusFor(challenge);
            const completion = completions[challenge.id];
            return (
              <motion.div className={`journey-stop status-${status} ${index % 2 ? 'stop-even' : 'stop-odd'}`} key={challenge.id} initial={{ y: 14 }} whileInView={{ y: 0 }} viewport={{ once: true, margin: '-30px' }} transition={{ delay: Math.min(index * 0.035, 0.2) }}>
                <div className="stop-inner">
                  <button className="challenge-node" onClick={() => openChallenge(challenge)} disabled={status === 'locked'} aria-label={`${challenge.number}. ${challenge.title} — ${status}`}>
                    {status === 'locked' ? <LockKeyhole size={22} /> : status === 'completed' ? <Check size={27} strokeWidth={3} /> : <ChallengeIcon name={challenge.icon} size={25} />}
                    {status === 'available' && <span className="node-pulse" />}
                    <span className="node-number">{challenge.number}</span>
                  </button>
                  <button className="challenge-info-card" onClick={() => openChallenge(challenge)} disabled={status === 'locked'}>
                    <span className="challenge-card-number">التحدي {challenge.number} · {challenge.duration}</span>
                    <h3>{challenge.shortTitle}</h3>
                    <p>{challenge.learn}</p>
                    {status === 'completed' ? <div className="node-stars">{[1, 2, 3].map((star) => <Star key={star} size={14} className={star <= (completion?.stars ?? 0) ? 'earned' : ''} fill="currentColor" />)}</div> : status === 'locked' ? <span className="locked-label"><LockKeyhole size={12} />أكمل التحدي السابق</span> : <span className="available-label">{status === 'inProgress' ? ar.inProgress : ar.available}<ChevronLeft size={14} /></span>}
                  </button>
                </div>
              </motion.div>
            );
          })}
          <div className="journey-finish"><span><Trophy size={25} /></span><strong>{curriculumItems.at(-1)?.title}</strong><small>مشروعك الختامي: {curriculumItems.at(-1)?.learn}</small></div>
        </section>
      </main>

      {selected && (
        <motion.div className="challenge-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setSelected(null)}>
          <motion.section className="challenge-preview-card" role="dialog" aria-modal="true" aria-labelledby="challenge-preview-title" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="إغلاق"><X size={19} /></button>
            <div className="preview-challenge-icon"><ChallengeIcon name={selected.icon} size={31} /><span>{selected.number}</span></div>
            <span className="preview-eyebrow">التحدي {selected.number} · {selected.duration}</span>
            <h2 id="challenge-preview-title">{selected.title}</h2>
            <p>{selected.learn}</p>
            <div className="preview-meta"><span><Clock3 size={16} />{selected.duration}</span><span><Sparkles size={16} />من ١ إلى ٣ نجوم</span></div>
            {selectedIsPlayable ? (
              <button className="primary-button preview-start" onClick={startChallenge}><Play size={18} fill="currentColor" />{sessions?.[selected.id] || session?.challengeId === selected.id ? ar.continue : ar.start}</button>
            ) : (
              <><button className="primary-button preview-start" disabled>{ar.comingSoon}</button><small className="preview-soon-note">نجهّز مغامرتك التالية بنفس العناية.</small></>
            )}
          </motion.section>
        </motion.div>
      )}
      <MobileNav active="map" onMap={() => {}} onProfile={onProfile} onAchievements={onAchievements} />
    </div>
  );
}
