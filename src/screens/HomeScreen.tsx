import TrackHeader from '../components/TrackHeader';
import GraduationCap3D from '../components/GraduationCap3D';
import CircuitTraces from '../components/CircuitTraces';
import RamezAvatar from '../components/RamezAvatar';
import { ArrowLeft } from 'lucide-react';
import '../styles/sky-theme.css';
import '../styles/portal-theme.css';

interface HomeScreenProps {
  onCodePlay: () => void;
  onUniversity: () => void;
}

/** مفترق الطريقين: كل باب يُري ما خلفه. */
export default function HomeScreen({ onCodePlay, onUniversity }: HomeScreenProps) {
  return (
    <div className="portal sky">
      <div className="sky__stars" aria-hidden="true" />
      <TrackHeader />
      <main className="portal__main page-shell">
        <div className="portal__intro">
          <h1>من أين تبدأ رحلتك؟</h1>
          <p>طريقان إلى البرمجة. اختر ما يناسبك، ويمكنك العودة وتغييره متى شئت.</p>
        </div>

        <div className="portal__doors">
          <section className="door door--play" aria-labelledby="door-play">
            <div className="door__stage" aria-hidden="true">
              <div className="play-window" dir="ltr">
                <div className="play-window__bar"><i /><i /><i /><span>main.cpp</span></div>
                <pre><code><b>int</b> main() {'{'}{'\n'}  cout &lt;&lt; <em>"Hello"</em>;{'\n'}{'}'}</code></pre>
                <div className="play-window__out">Hello<i /></div>
              </div>
              <div className="play-window__teacher"><RamezAvatar emotion="happy" /></div>
            </div>
            <h2 id="door-play">مسار CodePlay</h2>
            <p>عوالم وتحديات تكتب فيها الكود بيدك، ومعك المعلم عمرو خطوة بخطوة.</p>
            <button className="door__enter" onClick={onCodePlay}>ادخل العوالم<ArrowLeft size={18} aria-hidden="true" /></button>
          </section>

          <section className="door door--campus" aria-labelledby="door-campus">
            <div className="door__stage">
              <CircuitTraces />
              <GraduationCap3D />
            </div>
            <h2 id="door-campus">المسار الجامعي</h2>
            <p>اختر جامعتك، ثم ادخل أقسام كليتك.</p>
            <button className="door__enter" onClick={onUniversity}>ادخل الجامعة<ArrowLeft size={18} aria-hidden="true" /></button>
          </section>
        </div>
      </main>
    </div>
  );
}
