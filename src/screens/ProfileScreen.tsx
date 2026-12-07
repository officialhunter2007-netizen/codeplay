import { ArrowRight, Award, BookOpenCheck, Check, Code2, Flame, Medal, Moon, Search, Star, Sun, UserRound, Volume2, VolumeX } from 'lucide-react';
import Logo from '../components/Logo';
import MobileNav from '../components/MobileNav';
import { ar } from '../i18n/ar';
import { useProgressStore, useTotalStars } from '../store/useProgressStore';

const conceptDetails: Record<string, { title: string; example: string; description: string }> = {
  'print-text': { title: 'طباعة النصوص', example: 'cout << "مرحبا";', description: 'تطلب من الكمبيوتر أن يكتب رسالة على الشاشة.' },
  'new-line': { title: 'الانتقال لسطر جديد', example: 'cout << endl;', description: 'تجعل الكلام التالي يبدأ في سطر مستقل.' },
  'fix-semicolon': { title: 'إصلاح أول خطأ', example: 'cout << "تم!";', description: 'قرأت رسالة المترجم وأعدت الفاصلة المنقوطة.' },
  'spaces_are_output': { title: 'المسافات جزء من الناتج', example: 'cout << "  *" << endl;', description: 'رأيت أن الفراغات داخل النص تغيّر الشكل، وليست مجرد تنسيق للكود.' },
  'first-program': { title: 'أول برنامج مكتمل', example: 'int main() { /* إبداعك */ }', description: 'كتبت وشغّلت وعدّلت برنامجاً حقيقياً من البداية للنهاية.' },
};

const interests = [
  ['football', 'كرة القدم'], ['games', 'الألعاب'], ['space', 'الفضاء'], ['cars', 'السيارات'],
  ['animals', 'الحيوانات'], ['cooking', 'الطبخ'], ['music', 'الموسيقى'], ['none', 'محايد'],
] as const;

interface ProfileScreenProps {
  initialTab?: 'profile' | 'achievements';
  onBack: () => void;
  onMap: () => void;
}

export default function ProfileScreen({ initialTab = 'profile', onBack, onMap }: ProfileScreenProps) {
  const concepts = useProgressStore((state) => state.concepts);
  const completions = useProgressStore((state) => state.completions);
  const learningEvents = useProgressStore((state) => state.learningEvents);
  const studentCard = useProgressStore((state) => state.studentCard);
  const setInterests = useProgressStore((state) => state.setInterests);
  const streak = useProgressStore((state) => state.streak);
  const theme = useProgressStore((state) => state.theme);
  const sound = useProgressStore((state) => state.sound);
  const setTheme = useProgressStore((state) => state.setTheme);
  const setSound = useProgressStore((state) => state.setSound);
  const stars = useTotalStars();
  const achievements = [
    { id: 'program', title: 'أول «مرحبا»', body: 'شغّلت أول برنامج C++', earned: concepts.includes('print-text') || Boolean(completions['first-word']), icon: Code2 },
    { id: 'fix', title: 'المُصلح الصغير', body: 'قرأت خطأ وأصلحته بنفسك', earned: concepts.includes('fix-semicolon'), icon: Award },
    { id: 'create', title: 'صانع المثلث', body: 'رسمت مثلث النجوم بمسافاته الصحيحة', earned: Boolean(completions['first-word']), icon: Medal },
    { id: 'hunter', title: 'المحقق الصغير', body: 'قبضت على خطأ في كود يبدو سليماً', earned: learningEvents.some((event) => event.type === 'bug_fixed'), icon: Search },
  ];

  const toggleInterest = (id: string) => {
    if (id === 'none') { setInterests(['none']); return; }
    const active = studentCard.interests.filter((item) => item !== 'none');
    setInterests(active.includes(id) ? active.filter((item) => item !== id) : [...active, id].slice(-2));
  };

  return (
    <div className="profile-screen" data-world="cpp">
      <header className="simple-page-header page-shell"><div><button className="round-icon-button" onClick={onBack} aria-label={ar.back}><ArrowRight size={19} /></button><Logo /></div><h1>{initialTab === 'achievements' ? ar.achievements : ar.learningRecord}</h1><span /></header>
      <main className="profile-main page-shell">
        <section className="profile-hero-card"><div className="large-profile-avatar"><UserRound size={32} /></div><div><span>{ar.welcomeBack}</span><h2>صديقنا المبرمج</h2><p>{ar.profileSubtitle}</p></div><div className="profile-level"><span>المستوى</span><strong>١</strong><small>مستكشف C++</small></div></section>
        <section className="profile-stats"><div><span className="stat-icon purple"><Star size={21} fill="currentColor" /></span><strong>{stars}</strong><small>{ar.stars}</small></div><div><span className="stat-icon orange"><Flame size={21} fill="currentColor" /></span><strong>{streak}</strong><small>{ar.dayStreak}</small></div><div><span className="stat-icon cyan"><BookOpenCheck size={21} /></span><strong>{concepts.length}</strong><small>{ar.conceptsLearned}</small></div></section>

        <div className="profile-columns">
          <section className="learning-section"><div className="profile-section-title"><div><span>سجل المهارات</span><h2>{ar.learningRecord}</h2></div><BookOpenCheck size={22} /></div>
            {concepts.length ? <div className="concept-list">{concepts.map((id) => { const detail = conceptDetails[id]; if (!detail) return null; return <article className="concept-card" key={id}><span className="concept-check"><Check size={16} /></span><div><h3>{detail.title}</h3><p>{detail.description}</p><code dir="ltr">{detail.example}</code></div></article>; })}</div> : <div className="profile-empty"><BookOpenCheck size={34} /><h3>أول مهارة تنتظرك</h3><p>ابدأ التحدي الأول، وستظهر هنا كل مهارة تتقنها مع مثال قصير.</p><button className="primary-button" onClick={onMap}>الذهاب إلى الرحلة</button></div>}
          </section>
          <aside className="achievements-section"><div className="profile-section-title"><div><span>لحظات تستحق الفرح</span><h2>{ar.achievements}</h2></div><Medal size={22} /></div><div className="achievement-list">{achievements.map(({ id, title, body, earned, icon: Icon }) => <article className={`achievement-card ${earned ? 'is-earned' : ''}`} key={id}><span><Icon size={23} /></span><div><h3>{title}</h3><p>{body}</p></div>{earned ? <Check size={16} /> : <small>قريباً</small>}</article>)}</div>
            <div className="profile-settings"><h3>تفضيلاتك</h3><button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}><span>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}{theme === 'light' ? ar.darkMode : ar.lightMode}</span><i className={theme === 'dark' ? 'on' : ''}><b /></i></button><button onClick={() => setSound(!sound)}><span>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}{ar.sound}</span><i className={sound ? 'on' : ''}><b /></i></button><div className="profile-interests"><h4>أمثلة تقترب منك</h4><p>تظهر في بعض المهام فقط، والشرح يبقى محايداً.</p><div>{interests.map(([id, label]) => <button key={id} className={studentCard.interests.includes(id) ? 'is-selected' : ''} onClick={() => toggleInterest(id)} aria-pressed={studentCard.interests.includes(id)}>{label}</button>)}</div></div></div>
          </aside>
        </div>
      </main>
      <MobileNav active={initialTab} onMap={onMap} onProfile={() => {}} onAchievements={() => {}} />
    </div>
  );
}
