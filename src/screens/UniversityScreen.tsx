import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import TrackHeader from '../components/TrackHeader';
import Emblem3D from '../components/Emblem3D';
import CircuitTraces from '../components/CircuitTraces';
import { universities } from '../universities';
import '../styles/sky-theme.css';
import '../styles/portal-theme.css';

/** المسار الجامعي: شعارات الجامعات، ثم أقسام الجامعة المختارة. البيانات كلها من universities.ts. */
export default function UniversityScreen({ onBack }: { onBack: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const university = universities.find((item) => item.id === id);

  if (!university) {
    return (
      <div className="portal campus sky">
        <div className="sky__stars" aria-hidden="true" />
        <TrackHeader onBack={onBack} />
        <main className="campus__gallery">
          <CircuitTraces />
          <h1>اختر جامعتك</h1>
          <ul className="campus__universities">
            {universities.map((item) => (
              <li key={item.id} onClick={() => setId(item.id)}>
                <Emblem3D src={item.logo} alt={`شعار ${item.faculty}`} />
                <h2>{item.name}</h2>
                <p>{item.faculty}</p>
                <button onClick={() => setId(item.id)} aria-label={`ادخل ${item.name}`}>ادخل<ArrowLeft size={18} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }

  return (
    <div className="portal campus sky">
      <div className="sky__stars" aria-hidden="true" />
      <TrackHeader onBack={() => setId(null)} />
      <main>
        <section className="campus__hero">
          <CircuitTraces />
          <Emblem3D key={university.id} src={university.logo} alt={`شعار ${university.faculty}`} />
          <h1>{university.name}</h1>
          <p>{university.faculty}</p>
        </section>

        <section className="campus__departments page-shell" aria-labelledby="departments-title">
          <h2 id="departments-title">الأقسام</h2>
          {university.departments.length === 0 ? (
            <p className="campus__empty">الأقسام قيد الإعداد، وستظهر هنا فور إضافتها.</p>
          ) : (
            <ul>
              {university.departments.map((department) => (
                <li key={department.id}><h3>{department.name}</h3><p>{department.description}</p></li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
