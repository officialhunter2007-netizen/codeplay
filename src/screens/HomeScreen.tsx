import { motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronLeft, Code2, Moon, Play, Sparkles, Sun } from 'lucide-react';
import Logo from '../components/Logo';
import RamezAvatar from '../components/RamezAvatar';
import cppWorldArt from '../assets/cpp-world.jpeg';
import { ar } from '../i18n/ar';
import { appConfig } from '../config';
import curriculum from '../packs/cpp/curriculum/challenges.json';
import pythonCurriculum from '../packs/python/curriculum/challenges.json';
import type { WorldId } from '../packs';
import { calculateChallengeProgress, useProgressStore, useTotalStars } from '../store/useProgressStore';

interface HomeScreenProps {
  onEnterWorld: (world: WorldId) => void;
}

export default function HomeScreen({ onEnterWorld }: HomeScreenProps) {
  const theme = useProgressStore((state) => state.theme);
  const setTheme = useProgressStore((state) => state.setTheme);
  const completions = useProgressStore((state) => state.completions);
  const journey = calculateChallengeProgress(completions, curriculum.map((challenge) => challenge.id));
  const completed = journey.completed > 0;
  const pythonJourney = calculateChallengeProgress(completions, pythonCurriculum.map((challenge) => challenge.id));
  const stars = useTotalStars();

  return (
    <div className="home-screen" data-world="cpp">
      <header className="home-header page-shell">
        <Logo />
        <nav className="home-nav" aria-label="التنقل الرئيسي">
          <a href="#how-it-works">كيف نتعلم؟</a>
          <a href="#worlds">العوالم</a>
          <button className="theme-toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={theme === 'light' ? ar.darkMode : ar.lightMode}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="small-primary" onClick={() => onEnterWorld('cpp')}>{completed ? ar.continue : 'ابدأ الآن'}<ChevronLeft size={16} /></button>
        </nav>
      </header>

      <main>
        <section className="home-hero page-shell">
          <motion.div className="hero-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
            <div className="hero-eyebrow"><span><Sparkles size={15} /></span>{ar.heroEyebrow}</div>
            <h1>{ar.heroTitleA}<br /><em>{ar.heroTitleB}</em></h1>
            <p>{ar.heroBody}</p>
            <div className="hero-actions">
              <button className="primary-button hero-primary" onClick={() => onEnterWorld('cpp')}>{completed ? ar.continue : ar.startJourney}<ArrowLeft size={19} /></button>
              <a className="secondary-button" href="#worlds">{ar.exploreWorlds}</a>
            </div>
            <div className="hero-assurances">
              {[ar.noExperience, ar.noMemorizing, ar.firstMinutes].map((text) => <span key={text}><Check size={14} />{text}</span>)}
            </div>
          </motion.div>

          <motion.div className="hero-playground-wrap" initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.12 }}>
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            <div className="hero-playground">
              <div className="demo-window-bar">
                <div className="window-dots"><i /><i /><i /></div>
                <span dir="ltr">main.cpp</span>
                <button onClick={() => onEnterWorld('cpp')}><Play size={12} fill="currentColor" />تشغيل</button>
              </div>
              <div className="demo-code" dir="ltr">
                <div><b>1</b><span><i className="code-purple">#include</i> <i className="code-blue">&lt;iostream&gt;</i></span></div>
                <div><b>2</b><span><i className="code-purple">using namespace</i> std;</span></div>
                <div><b>3</b><span /></div>
                <div><b>4</b><span><i className="code-blue">int</i> main() {'{'}</span></div>
                <div className="demo-code-highlight"><b>5</b><span>  cout <i className="code-blue">&lt;&lt;</i> <i className="code-green">"مرحباً يا بطل!"</i> <i className="code-blue">&lt;&lt;</i> endl;</span></div>
                <div><b>6</b><span>  <i className="code-purple">return</i> 0;</span></div>
                <div><b>7</b><span>{'}'}</span></div>
              </div>
              <div className="demo-output"><span><Check size={13} />النتيجة</span><strong>مرحباً يا بطل!</strong><i className="demo-cursor" /></div>
            </div>
            <motion.div className="hero-teacher" animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
              <div className="hero-teacher-bubble">ستكتب هذا بنفسك بعد قليل!<span>لا تقلق، سنبدأ خطوة خطوة.</span></div>
              <RamezAvatar emotion="happy" />
            </motion.div>
            <div className="hero-floating-chip chip-stars"><Sparkles size={15} /><span>{stars > 0 ? `${stars} نجوم حتى الآن` : 'تعلّم بالفعل'}</span></div>
          </motion.div>
        </section>

        <section className="worlds-section page-shell" id="worlds">
          <div className="section-heading"><span>{ar.chooseWorld}</span><h2>مغامرة مختلفة في كل لغة</h2><p>{ar.worldSubtitle}</p></div>
          <div className="world-cards">
            <motion.button className="world-card cpp-world-card" onClick={() => onEnterWorld('cpp')} whileHover={{ y: -5 }}>
              <div className="world-card-top"><span className="world-number">العالم 01</span><span className="world-live"><i />{ar.activeWorld}</span></div>
              <div className="world-visual cpp-visual">
                <div className="world-grid" />
                <span className="cpp-giant" dir="ltr">C++</span>
                <div className="cpp-art-stage" aria-hidden="true">
                  <span className="cpp-art-glow" />
                  <span className="cpp-art-orbit orbit-a" />
                  <span className="cpp-art-orbit orbit-b" />
                  <img className="cpp-world-art" src={cppWorldArt} alt="" draggable={false} decoding="async" />
                </div>
                <span className="visual-code-tag tag-one" dir="ltr">cout &lt;&lt;</span><span className="visual-code-tag tag-two" dir="ltr">{'{ }'}</span>
              </div>
              <div className="world-card-content"><div><h3>{ar.cppWorld}</h3><p>{ar.cppDescription}</p></div><span className="world-arrow"><ArrowLeft size={20} /></span></div>
              <div className="world-progress-row"><div><span className={completed ? 'is-complete' : ''} /></div><small>{completed ? `${journey.percentage.toLocaleString('ar-EG')}٪ مكتمل` : 'أول تحدٍّ بانتظارك'}</small></div>
            </motion.button>

            <motion.button className="world-card python-world-card" onClick={() => onEnterWorld('python')} whileHover={{ y: -5 }}>
              <div className="world-card-top"><span className="world-number">العالم 02</span><span className="world-live"><i />{ar.activeWorld}</span></div>
              <div className="world-visual future-visual"><span className="language-orb" dir="ltr">Py</span><div className="future-planet" /></div>
              <div className="world-card-content"><div><h3>عالم Python</h3><p>{ar.pythonDescription}</p></div><span className="world-arrow"><ArrowLeft size={20} /></span></div>
              <div className="world-progress-row"><div><span className={pythonJourney.completed ? 'is-complete' : ''} /></div><small>{pythonJourney.completed ? `${pythonJourney.percentage.toLocaleString('ar-EG')}٪ مكتمل` : '٤ تحديات عملية بانتظارك'}</small></div>
            </motion.button>

            <div className="world-card future-world-card js-world-card" aria-disabled="true">
              <div className="world-card-top"><span className="world-number">العالم 03</span><span className="soon-pill">{ar.comingSoon}</span></div>
              <div className="world-visual future-visual"><span className="language-orb" dir="ltr">JS</span><div className="future-planet" /></div>
              <div className="world-card-content"><div><h3>عالم JavaScript</h3><p>{ar.jsDescription}</p></div><Code2 size={23} /></div>
              <div className="world-card-bottom-note">معلم جديد ومغامرة جديدة</div>
            </div>
          </div>
        </section>

        <section className="how-section page-shell" id="how-it-works">
          <div><span className="section-mini-title">طريقة {appConfig.name}</span><h2>ثلاث خطوات،<br />وتكتب برنامجك الأول.</h2></div>
          <div className="how-steps">
            {[['01', 'اكتب', 'محرر بسيط ومهمة صغيرة، بلا فيديوهات طويلة.'], ['02', 'جرّب', 'شغّل الكود وشاهد نتيجته الحقيقية فوراً.'], ['03', 'اكتشف', 'عمرو يضيء لك الطريق ويحتفل بما صنعت.']].map(([number, title, body]) => <div className="how-step" key={number}><span>{number}</span><div><h3>{title}</h3><p>{body}</p></div></div>)}
          </div>
        </section>
      </main>
      <footer className="home-footer page-shell"><Logo /><span>كل مبرمج عظيم بدأ بكلمة «مرحبا».</span></footer>
    </div>
  );
}
