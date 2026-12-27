import { useEffect, useState } from 'react';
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
import cppWorld from '../assets/cpp-world.jpeg';
import { journeyRegions } from '../journeyRegions';
import '../styles/sky-theme.css';
import '../styles/map-theme.css';
import MobileNav from '../components/MobileNav';
import { getWorldPack, type CurriculumItem, type WorldId } from '../packs';
import { ar } from '../i18n/ar';
import { calculateChallengeProgress, useProgressStore, useTotalStars } from '../store/useProgressStore';
import { scopedStorageKey } from '../reviewers/storageScope';

type NodeStatus = 'completed' | 'available' | 'inProgress' | 'locked';

const statusLabels: Record<NodeStatus, string> = {
  completed: 'مكتمل',
  available: ar.available,
  inProgress: ar.inProgress,
  locked: 'مقفل',
};

/** ارتفاع مركز المحطة داخل مسار الطيران، بالتناوب ليصير المسار موجة. */
const wave = (index: number) => (index % 2 ? 74 : 38);

/** مسار يمر بمراكز المحطات من اليمين إلى اليسار. */
const flightPath = (count: number) => Array.from({ length: count }, (_, index) => {
  const x = (count - index) * 100 - 50;
  if (!index) return `M${x} ${wave(0)}`;
  return `C${x + 50} ${wave(index - 1)} ${x + 50} ${wave(index)} ${x} ${wave(index)}`;
}).join(' ');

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
  const journey = calculateChallengeProgress(completions, playableChallengeIds);
  const selectedIsPlayable = selected
    ? pack.challenges.some((challenge) => challenge.id === selected.id)
    : false;
  const regions = journeyRegions[worldId]
    .map((region, tone) => ({ ...region, tone, items: curriculumItems.filter((item) => item.number >= region.from && item.number <= region.to) }))
    .filter((region) => region.items.length);
  const finalItem = curriculumItems.at(-1);

  useEffect(() => {
    if (!selected) return undefined;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [selected]);

  const statusFor = (challenge: CurriculumItem): NodeStatus => {
    if (completions[challenge.id]) return 'completed';

    const playableChallenge = pack.challenges.find((item) => item.id === challenge.id);
    if (!playableChallenge) return 'locked';
    return sessions?.[challenge.id] || session?.challengeId === challenge.id ? 'inProgress' : 'available';
  };

  const openChallenge = (challenge: CurriculumItem) => {
    if (statusFor(challenge) !== 'locked') setSelected(challenge);
  };

  const launch = (challenge: CurriculumItem) => {
    pack.setActiveChallenge(challenge.id);
    onStartLesson();
  };

  const startChallenge = () => {
    if (!selected || !selectedIsPlayable || statusFor(selected) === 'locked') return;
    launch(selected);
  };

  // المحطة التالية: ما بدأه الطالب ولم يكمله، وإلا أول محطة متاحة.
  const next = curriculumItems.find((item) => item.id === session?.challengeId && statusFor(item) === 'inProgress')
    ?? curriculumItems.find((item) => statusFor(item) === 'inProgress')
    ?? curriculumItems.find((item) => statusFor(item) === 'available');
  const nextStarted = next ? statusFor(next) === 'inProgress' : false;

  return (
    <div className="map-screen atlas sky" data-world={worldId}>
      <div className="sky__stars" aria-hidden="true" />
      <header className="map-header page-shell">
        <div className="map-header-start"><button className="round-icon-button" onClick={onHome} aria-label={ar.back}><ArrowRight size={19} /></button><Logo /></div>
        <div className="map-world-label"><span className="world-mini-icon">{pack.languageLabel}</span><div><strong>{pack.worldName}</strong><small>{pack.worldTitle}</small></div></div>
        <div className="map-user-stats">
          <span className="map-stat streak-stat" title={ar.dayStreak}><Flame size={17} fill="currentColor" /><b>{streak}</b><span className="sr-only">{ar.dayStreak}</span></span>
          <span className="map-stat" title={ar.stars}><Star size={17} fill="currentColor" /><b>{stars}</b><span className="sr-only">{ar.stars}</span></span>
          <button className="profile-avatar" onClick={onProfile} aria-label={ar.profile}><UserRound size={19} /></button>
        </div>
      </header>

      <main className="map-main page-shell">
        <section className="atlas-hero">
          <div className="atlas-mission">
            <div className="atlas-guide">
              <RamezAvatar emotion="happy" compact />
              <p>{next ? (nextStarted ? 'محطتك تنتظرك حيث تركتها. نكمل؟' : journey.completed ? 'أحسنت! هذه محطتك التالية.' : `أهلاً بك في ${pack.worldName}! نبدأ من هنا، وأنا معك خطوة بخطوة.`) : 'أنهيت كل المحطات. فخور بك!'}</p>
            </div>
            {next ? (
              <>
                <h1>{next.title}</h1>
                <p className="atlas-mission__learn">{next.learn}</p>
                <div className="atlas-mission__actions">
                  <button className="atlas-go" onClick={() => launch(next)}><Play size={18} fill="currentColor" />{nextStarted ? 'أكمل الآن' : 'انطلق الآن'}</button>
                  <span><Clock3 size={15} />{next.duration}</span>
                </div>
              </>
            ) : <h1>اكتملت رحلتك</h1>}
          </div>

          <div className="atlas-world">
            <div className="atlas-globe" aria-hidden="true">
              {worldId === 'cpp' ? <img src={cppWorld} alt="" /> : <span dir="ltr">{'print("مرحبا")\nname = input()\nfor i in range(3):\n    print(name)'}</span>}
            </div>
            <p className="atlas-world__count"><strong>{journey.completed} من {journey.total}</strong><span>محطة مكتملة</span></p>
          </div>

          <ol className="atlas-meter" aria-label={`أنجزت ${journey.completed} من ${journey.total}`}>
            {regions.map((region) => (
              <li key={region.name} data-tone={region.tone} style={{ flexGrow: region.items.length }}>
                <button onClick={() => document.getElementById(`region-${region.tone}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                  <span className="atlas-meter__bar">{region.items.map((item) => <i key={item.id} className={statusFor(item)} />)}</span>
                  <span className="atlas-meter__name">{region.name}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <div className="journey-map" aria-label={`خريطة تحديات ${pack.languageLabel}`}>
          {regions.map((region) => (
            <section className="atlas-region" id={`region-${region.tone}`} data-tone={region.tone} key={region.name} aria-labelledby={`region-title-${region.tone}`}>
              <header>
                <div><h2 id={`region-title-${region.tone}`}>{region.name}</h2><p>{region.goal}</p></div>
                <span>{region.items.filter((item) => completions[item.id]).length} من {region.items.length}</span>
              </header>
              <div className="atlas-track">
                <svg className="atlas-flight" viewBox={`0 0 ${region.items.length * 100} 112`} preserveAspectRatio="none" aria-hidden="true"><path d={flightPath(region.items.length)} /></svg>
                <ol>
                  {region.items.map((challenge, index) => {
                    const status = statusFor(challenge);
                    const completion = completions[challenge.id];
                    return (
                      <li className={`journey-stop status-${status} ${index % 2 ? 'stop-even' : 'stop-odd'} ${challenge.id === next?.id ? 'is-next' : ''}`} key={challenge.id}>
                        <div className="stop-orbit">
                          <button className="challenge-node" onClick={() => openChallenge(challenge)} disabled={status === 'locked'} aria-label={`${challenge.number}. ${challenge.title} — ${statusLabels[status]}`}>
                            {status === 'locked' ? <LockKeyhole size={22} /> : status === 'completed' ? <Check size={27} strokeWidth={3} /> : <ChallengeIcon name={challenge.icon} size={25} />}
                            <span className="node-number">{challenge.number}</span>
                          </button>
                        </div>
                        <button className="challenge-info-card" onClick={() => openChallenge(challenge)} disabled={status === 'locked'}>
                          <h3>{challenge.shortTitle}</h3>
                          <p>{challenge.learn}</p>
                          {status === 'completed' ? <span className="node-stars">{[1, 2, 3].map((star) => <Star key={star} size={14} className={star <= (completion?.stars ?? 0) ? 'earned' : ''} fill="currentColor" />)}</span> : status === 'locked' ? <span className="locked-label"><LockKeyhole size={12} />أكمل التحدي السابق</span> : <span className="available-label">{statusLabels[status]}<ChevronLeft size={14} /></span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          ))}
          <div className="journey-finish">
            <span><Trophy size={30} /></span>
            <strong>{finalItem?.title}</strong>
            <small>مشروعك الختامي: {finalItem?.learn}</small>
            <button onClick={onAchievements}>شاهد إنجازاتك<ChevronLeft size={16} /></button>
          </div>
        </div>
      </main>

      {selected && (
        <motion.div className="challenge-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setSelected(null)}>
          <motion.section className="challenge-preview-card" role="dialog" aria-modal="true" aria-labelledby="challenge-preview-title" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="إغلاق"><X size={19} /></button>
            <div className="preview-challenge-icon"><ChallengeIcon name={selected.icon} size={31} /><span>{selected.number}</span></div>
            <span className="preview-eyebrow">التحدي {selected.number}</span>
            <h2 id="challenge-preview-title">{selected.title}</h2>
            <p>{selected.learn}</p>
            <div className="preview-meta"><span><Clock3 size={16} />{selected.duration}</span><span><Sparkles size={16} />من 1 إلى 3 نجوم</span></div>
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
