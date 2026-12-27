import { ArrowLeft, Lock } from 'lucide-react';
import TrackHeader from '../components/TrackHeader';
import cppWorldArt from '../assets/cpp-world.jpeg';
import { ar } from '../i18n/ar';
import curriculum from '../packs/cpp/curriculum/challenges.json';
import pythonCurriculum from '../packs/python/curriculum/challenges.json';
import type { WorldId } from '../packs';
import { calculateChallengeProgress, useProgressStore } from '../store/useProgressStore';
import '../styles/worlds-theme.css';

interface World {
  key: 'cpp' | 'python' | 'js';
  name: string;
  description: string;
  /** سطح الكوكب: أسطر من لغة العالم نفسه. */
  surface: string;
  moons: [string, string];
  id?: WorldId;
  challenges?: string[];
}

const worlds: World[] = [
  { key: 'cpp', id: 'cpp', name: ar.cppWorld, description: ar.cppDescription, challenges: curriculum.map((item) => item.id), moons: ['cout <<', '{ }'], surface: '' },
  { key: 'python', id: 'python', name: 'عالم Python', description: ar.pythonDescription, challenges: pythonCurriculum.map((item) => item.id), moons: ['print()', 'def'], surface: 'name = input()\nfor i in range(5):\n    print(name)\nif score > 90:\n    win = True\ndef greet(who):\n    return who\nitems = [1, 2, 3]' },
  { key: 'js', name: 'عالم JavaScript', description: ar.jsDescription, moons: ['=>', 'let'], surface: 'const hero = {};\nbutton.onclick = () => {\n  score += 1;\n};\nconsole.log(score);\nlet map = [];\nawait load();\nexport default app;' },
];

/** مسار CodePlay: كل لغة كوكب تدخله. */
export default function CodePlayScreen({ onEnterWorld, onBack }: { onEnterWorld: (world: WorldId) => void; onBack: () => void }) {
  const completions = useProgressStore((state) => state.completions);

  return (
    <div className="galaxy">
      <span className="galaxy__stars" aria-hidden="true" />
      <TrackHeader onBack={onBack} />
      <main className="galaxy__main page-shell">
        <h1>اختر عالمك</h1>
        <p className="galaxy__lead">{ar.worldSubtitle}</p>
        <ul className="galaxy__worlds">
          {worlds.map((world) => {
            const progress = world.challenges ? calculateChallengeProgress(completions, world.challenges) : null;
            const open = () => world.id && onEnterWorld(world.id);
            return (
              <li key={world.key} className={`planet-card planet-card--${world.key}`}>
                <div className="planet" onClick={open} aria-hidden="true">
                  <span className="planet__orbit planet__orbit--back" />
                  <div className="planet__globe">
                    {world.key === 'cpp'
                      ? <img className="planet__art" src={cppWorldArt} alt="" draggable={false} />
                      : <pre className="planet__surface" dir="ltr">{`${world.surface}\n${world.surface}`}</pre>}
                  </div>
                  <span className="planet__orbit planet__orbit--front" />
                  <span className="planet__moon planet__moon--a" dir="ltr">{world.moons[0]}</span>
                  <span className="planet__moon planet__moon--b" dir="ltr">{world.moons[1]}</span>
                </div>
                <h2>{world.name}</h2>
                <p>{world.description}</p>
                {progress ? (
                  <>
                    <div className="planet-card__progress">
                      <span role="progressbar" aria-label={`تقدمك في ${world.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percentage}>
                        <i style={{ inlineSize: `${progress.percentage}%` }} />
                      </span>
                      <small>أنجزت {progress.completed} من {world.challenges!.length}</small>
                    </div>
                    <button onClick={open}>{progress.completed > 0 ? 'تابع في ' : 'ادخل '}{world.name}<ArrowLeft size={18} aria-hidden="true" /></button>
                  </>
                ) : (
                  <span className="planet-card__soon"><Lock size={16} aria-hidden="true" />{ar.comingSoon}</span>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
