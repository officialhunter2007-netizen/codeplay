import { motion } from 'framer-motion';
import { ArrowLeft, Code2 } from 'lucide-react';
import TrackHeader from '../components/TrackHeader';
import cppWorldArt from '../assets/cpp-world.jpeg';
import { ar } from '../i18n/ar';
import { appConfig } from '../config';
import curriculum from '../packs/cpp/curriculum/challenges.json';
import pythonCurriculum from '../packs/python/curriculum/challenges.json';
import type { WorldId } from '../packs';
import { calculateChallengeProgress, useProgressStore } from '../store/useProgressStore';

/** مسار CodePlay: اختيار العالم. */
export default function CodePlayScreen({ onEnterWorld, onBack }: { onEnterWorld: (world: WorldId) => void; onBack: () => void }) {
  const completions = useProgressStore((state) => state.completions);
  const journey = calculateChallengeProgress(completions, curriculum.map((challenge) => challenge.id));
  const completed = journey.completed > 0;
  const pythonJourney = calculateChallengeProgress(completions, pythonCurriculum.map((challenge) => challenge.id));

  return (
    <div className="home-screen" data-world="cpp">
      <TrackHeader onBack={onBack} />
      <main>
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
    </div>
  );
}
