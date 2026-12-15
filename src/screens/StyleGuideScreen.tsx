import { ArrowRight, Check, Moon, Sun } from 'lucide-react';
import { useProgressStore } from '../store/useProgressStore';

const swatches = [
  ['--bg', 'خلفية التطبيق'], ['--surface', 'البطاقات'], ['--surface-2', 'سطح ثانوي'],
  ['--border', 'الحدود'], ['--text', 'النص'], ['--text-muted', 'نص ثانوي'],
  ['--primary', 'اللون الرئيسي'], ['--highlight', 'إضاءة عمرو'], ['--success', 'النجاح'],
  ['--warning', 'التحذير'], ['--danger', 'الخطأ'],
] as const;

export default function StyleGuideScreen({ onBack }: { onBack: () => void }) {
  const theme = useProgressStore((state) => state.theme);
  const setTheme = useProgressStore((state) => state.setTheme);
  return (
    <div className="styleguide-screen">
      <div className="page-shell">
        <header className="styleguide-header">
          <div><h1>دليل أنماط CodePlay</h1><p>مرجع المتغيرات والمكونات في الوضعين، بنص عربي حقيقي.</p></div>
          <div className="styleguide-row">
            <button className="secondary-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              {theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
            </button>
            <button className="primary-button" onClick={onBack}>الخريطة<ArrowRight size={17} /></button>
          </div>
        </header>

        <section className="styleguide-section">
          <h2>الألوان الدلالية</h2>
          <div className="styleguide-swatches">
            {swatches.map(([token, label]) => (
              <div className="styleguide-swatch" key={token}>
                <i className="styleguide-swatch-color" data-token={token} />
                <strong>{label}</strong>
                <code dir="ltr">{token}</code>
              </div>
            ))}
          </div>
        </section>

        <section className="styleguide-section">
          <h2>مقياس الخطوط</h2>
          <div className="styleguide-card styleguide-type">
            <p className="display">عنوان كبير 32</p>
            <p className="title">عنوان 24</p>
            <p className="subtitle">عنوان فرعي 20</p>
            <p className="body">نص أساسي 16، وارتفاع السطر مريح للعربية. فكرة واحدة، وجملة قصيرة.</p>
            <p className="small">نص شرح صغير 13 للأرقام والملاحظات.</p>
            <p className="styleguide-code" dir="ltr">cout &lt;&lt; "مسافة قبل النجمة:  *" &lt;&lt; endl;</p>
          </div>
        </section>

        <section className="styleguide-section">
          <h2>الأزرار والحالات</h2>
          <div className="styleguide-card">
            <div className="styleguide-row">
              <button className="primary-button">إجراء رئيسي</button>
              <button className="secondary-button">إجراء ثانوي</button>
              <button className="round-icon-button" aria-label="تأكيد"><Check size={18} /></button>
              <button className="small-primary">صغير</button>
            </div>
            <div className="styleguide-row">
              <button className="primary-button" disabled>معطّل</button>
              <button className="secondary-button">تركيز بلوحة المفاتيح</button>
            </div>
          </div>
        </section>

        <section className="styleguide-section">
          <h2>بطاقة تعلّم</h2>
          <div className="styleguide-card learning-card">
            <div className="learning-card-heading"><Check size={18} /><strong>فحص فهم سريع</strong><span>10–15 ثانية</span></div>
            <p>ماذا تفعل cout في برنامجنا؟</p>
            <div className="learning-options"><button>ترسل النص إلى الشاشة</button><button>تقرأ من لوحة المفاتيح</button></div>
            <div className="learning-card-actions"><button className="learning-primary">تأكيد</button><button>تخطَّ</button></div>
          </div>
        </section>
      </div>
    </div>
  );
}
