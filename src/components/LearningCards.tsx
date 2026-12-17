import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Archive, ArrowLeft, BookOpen, Building2, ChevronLeft, CircleHelp, Clock3, Dices, Eye, FileText, Folder, GitBranch, Lightbulb, ListOrdered, PenLine, Play, Search, Send, SkipForward, Workflow, X } from 'lucide-react';
import type { PredictionSession } from '../engine/prediction';
import { ar } from '../i18n/ar';
import { HighlightedCode, TeacherInlineText } from './TeacherText';
import { logEvent } from '../engine/telemetry';

export function PredictionCard({ session, busy, onChoice, onDirect, onSkip }: {
  session: PredictionSession;
  busy: boolean;
  onChoice: (optionId: string) => void;
  onDirect: () => void;
  onSkip: () => void;
}) {
  return (
    <section className="learning-card prediction-card" aria-label="توقع قبل التشغيل" data-learning-card="prediction">
      <div className="learning-card-heading"><CircleHelp size={18} /><strong>ماذا تتوقع أن يظهر؟</strong></div>
      <p>نفّذنا الكود بأمان. اختر توقعك، ثم سنكشف النتيجة ونقارنها معاً.</p>
      <div className="learning-options" role="group" aria-label={ar.answerOptions}>
        {session.options.map((option) => (
          <button key={option.id} disabled={busy} onClick={() => onChoice(option.id)} dir="auto"><code className="learning-option-output">{option.label}</code></button>
        ))}
      </div>
      <div className="learning-card-actions">
        <button className="learning-primary" disabled={busy} onClick={onDirect}><Play size={15} />{busy ? 'لحظة…' : 'أظهر النتيجة'}</button>
        <button onClick={onSkip} disabled={busy}><SkipForward size={14} />شغّل مباشرة في المرات القادمة</button>
      </div>
    </section>
  );
}

export interface QuickCheckOption {
  id: string;
  label: string;
  correct?: boolean;
  misconception_id?: string;
  explanation?: string;
  actualOutput?: string;
  output?: string;
}
export interface QuickCheckQuestion {
  id: string;
  concept: string;
  type: string;
  prompt: string;
  code?: string;
  options: QuickCheckOption[];
  correctLine?: number;
}


const interests = [
  ['football', 'كرة القدم'], ['games', 'الألعاب'], ['space', 'الفضاء'], ['cars', 'السيارات'],
  ['animals', 'الحيوانات'], ['cooking', 'الطبخ'], ['music', 'الموسيقى'], ['none', 'لا شيء محدد'],
] as const;

export function InterestCard({ selected, onToggle, onSave, onSkip }: {
  selected: string[];
  onToggle: (id: string) => void;
  onSave: () => void;
  onSkip: () => void;
}) {
  return (
    <section className="learning-card" aria-label="اختيار أمثلة مفضلة" data-learning-card="interests">
      <div className="learning-card-heading"><Lightbulb size={18} /><strong>اختر أمثلة تقترب منك</strong></div>
      <p>اختر واحداً أو اثنين. ستظهر في بعض الأمثلة فقط، ويمكنك تغييرها لاحقاً.</p>
      <div className="interest-grid" role="group" aria-label={ar.interestOptions}>
        {interests.map(([id, label]) => <button key={id} className={selected.includes(id) ? 'is-selected' : ''} onClick={() => onToggle(id)} aria-pressed={selected.includes(id)}>{label}</button>)}
      </div>
      <div className="learning-card-actions">
        <button className="learning-primary" onClick={onSave}>حفظ الاختيار</button>
        <button onClick={onSkip}>أفضّل أمثلة محايدة</button>
      </div>
    </section>
  );
}

export interface BugHuntState {
  id: string;
  title: string;
  /** الهدف العلني للجولة فقط؛ لا تمرّر مخرجات الاختبارات الخفية هنا. */
  expectedOutput: string;
  showExpectedOutput?: boolean;
  /** مصدر الموضع الصحيح، مستقل عن تشخيصات المترجم المتغيرة. */
  bugRange?: { line: number; from: number; to: number; endLine?: number };
  /** جولة المقارنة السليمة لا تختلق خطأ ولا تطلب اختيار سطر. */
  hasBug?: boolean;
  phase: 'find' | 'fix';
  hint: string;
  hintLevel: number;
  selectedLine?: number;
  foundCount: number;
}

export function BugHuntCard({ bug, onHint, onSkip, onRestore }: {
  bug: BugHuntState;
  onHint: () => void;
  onSkip: () => void;
  onRestore: () => void;
}) {
  const hasBug = bug.hasBug !== false;
  const selectedLine = bug.selectedLine ?? bug.bugRange?.line;
  const showTarget = bug.showExpectedOutput !== false && Boolean(bug.expectedOutput);
  return (
    <section className="learning-card" aria-label={hasBug ? 'ابحث عن الخطأ' : 'لاحظ البرنامج السليم'} data-learning-card="bug-hunt" data-bug-id={bug.id} data-bug-step={hasBug ? bug.phase : 'observe'}>
      <div className="learning-card-heading">
        <Search size={18} aria-hidden="true" /><strong>{bug.title}</strong>
        <span className="bug-hunt-step">{!hasBug ? 'جولة ملاحظة' : bug.phase === 'find' ? 'الخطوة 1 من 2: حدّد السطر' : 'الخطوة 2 من 2: أصلحه'}</span>
      </div>
      <p>{!hasBug
        ? 'هذه نسخة سليمة للمقارنة، وليس فيها خطأ مخفي. شغّلها ولاحظ الناتج، ثم أكمل عندما تكون جاهزاً.'
        : bug.phase === 'find'
          ? 'اكتب رقم السطر الذي يحتاج إصلاحاً في حقل سؤال المعلم بالأسفل ثم اضغط إرسال. لن يتغير الكود أثناء الاختيار.'
          : `أصبت موضع الخلل${selectedLine ? ` في السطر ${selectedLine}` : ''}. أصلحه في المحرر، ثم شغّل البرنامج للتحقق من الهدف.`}</p>
      {showTarget && <div className="bug-target"><span>الهدف</span><pre className="diagram-code" dir="ltr" tabIndex={0} aria-label="الناتج المطلوب">{bug.expectedOutput}</pre></div>}
      {hasBug && bug.selectedLine && bug.phase === 'find' && <p className="bug-selection">اخترت السطر {bug.selectedLine}؛ ليس هذا السطر موضع الخطأ.</p>}
      {hasBug && bug.hint && <p className="bug-hint" dir="auto">{bug.hint}</p>}
      <div className="learning-card-actions">
        {hasBug && <button className="learning-primary" onClick={onHint}><Lightbulb size={14} aria-hidden="true" />تلميح {Math.min(4, bug.hintLevel + 1)} / 4</button>}
        <button onClick={onRestore}>استعادة الكود</button>
        <button onClick={onSkip}><X size={14} aria-hidden="true" />إنهاء الجولة</button>
      </div>
    </section>
  );
}

export type LearningDiagramType = 'loop_flow' | 'function_flow' | 'param_flow' | 'array_flow' | 'string_flow' | 'char_flow' | 'random_flow' | 'logic_flow' | 'switch_flow' | 'struct_flow' | 'file_flow' | 'stations' | (string & {});

type UnknownRecord = Record<string, unknown>;

const diagramTitles: Record<string, string> = {
  loop_flow: 'كيف تدور الحلقة؟',
  function_flow: 'وصفة الدالة',
  param_flow: 'من القيمة إلى المعامل',
  array_flow: 'قطار المصفوفة',
  string_flow: 'حروف النص بالترتيب',
  char_flow: 'لوحة الحروف',
  random_flow: 'من العشوائية إلى النرد',
  logic_flow: 'بوابتا القرار والمجال',
  switch_flow: 'مصعد الاختيارات',
  struct_flow: 'خزانة السجلات',
  file_flow: 'الكتابة والقراءة في الملفات',
  stations: 'محطات الرحلة',
};

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function primitiveText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'نعم' : 'لا';
  return '';
}

function readText(source: unknown, keys: string[]): string {
  if (!isRecord(source)) return primitiveText(source);
  for (const key of keys) {
    const value = source[key];
    const direct = primitiveText(value);
    if (direct) return direct.slice(0, 240);
    if (Array.isArray(value)) {
      const joined = value.map(primitiveText).filter(Boolean).slice(0, 8).join(' ');
      if (joined) return joined.slice(0, 240);
    }
  }
  return '';
}

function valueText(value: unknown): string {
  const direct = primitiveText(value);
  if (direct) return direct.slice(0, 240);
  if (Array.isArray(value)) return value.map(primitiveText).filter(Boolean).slice(0, 8).join(' ').slice(0, 240);
  return readText(value, ['code', 'value', 'output', 'result', 'text', 'label', 'name', 'title', 'description']);
}

function listFrom(source: unknown, keys: string[] = []): unknown[] {
  if (Array.isArray(source)) return source;
  if (!isRecord(source)) return [];
  for (const key of keys) {
    if (Array.isArray(source[key])) return source[key] as unknown[];
  }
  return [];
}

function limited<T>(items: T[], maximum = 16): T[] {
  return items.slice(0, maximum);
}

function DiagramCode({ children }: { children: ReactNode }) {
  return <code className="diagram-code" dir="ltr">{children}</code>;
}

const diagramCodeTokenPattern = /[A-Za-z_][A-Za-z0-9_]*(?:(?:::|\.)[A-Za-z_][A-Za-z0-9_]*(?:\(\))?|\[\d+\]|\(\))*|&&|\|\||\d+(?:\.\d+)?|%/g;

/** يفصل معرّفات C++ عن العربية بدل ترك اتجاهها لخوارزمية bidi وحدها. */
function DiagramNarrative({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`\n]*`)/g).map((segment, segmentIndex) => {
        if (segment.startsWith('`') && segment.endsWith('`')) {
          return <DiagramCode key={`code-${segmentIndex}`}>{segment.slice(1, -1)}</DiagramCode>;
        }
        const pieces: ReactNode[] = [];
        let cursor = 0;
        for (const match of segment.matchAll(diagramCodeTokenPattern)) {
          if (match.index > cursor) pieces.push(segment.slice(cursor, match.index));
          pieces.push(<bdi className="diagram-inline-code" dir="ltr" key={`token-${segmentIndex}-${match.index}`}>{match[0]}</bdi>);
          cursor = match.index + match[0].length;
        }
        if (cursor < segment.length) pieces.push(segment.slice(cursor));
        return <span key={`text-${segmentIndex}`}>{pieces}</span>;
      })}
    </>
  );
}

function DiagramValue({ value }: { value: string }) {
  if (!value) return <DiagramCode>—</DiagramCode>;
  return /[\u0600-\u06ff]/.test(value)
    ? <span className="diagram-flow-value" dir="rtl"><DiagramNarrative text={value} /></span>
    : <DiagramCode>{value}</DiagramCode>;
}

function DiagramFrame({ type, data, children }: { type: string; data: unknown; children: ReactNode }) {
  const title = readText(data, ['title']) || diagramTitles[type] || 'مخطط تعليمي';
  return (
    <section className="learning-card diagram-card" aria-label={`مخطط: ${title}`} data-learning-card="diagram" data-diagram-type={type}>
      <div className="learning-card-heading">
        {type === 'array_flow' || type === 'string_flow' ? <ListOrdered size={18} aria-hidden="true" /> : <Workflow size={18} aria-hidden="true" />}
        <strong dir="auto">{title}</strong>
      </div>
      <div className="diagram-content" dir="rtl">{children}</div>
    </section>
  );
}

function DiagramFallback({ data }: { data: unknown }) {
  const text = valueText(data) || 'لا توجد تفاصيل إضافية في هذا المخطط بعد.';
  return <p className="diagram-fallback" dir="rtl"><DiagramNarrative text={text} /></p>;
}

function DiagramFlowList({ items, className = '' }: { items: unknown[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <ol className={`diagram-flow ${className}`.trim()}>
      {limited(items).map((item, index) => {
        const label = readText(item, ['label', 'name', 'round', 'iteration', 'station']);
        const value = readText(item, ['value', 'output', 'result', 'code', 'text', 'description']) || valueText(item);
        return (
          <li key={`${index}-${label || value}`}>
            <span className="diagram-step-label" dir="auto">{label || `الخطوة ${index + 1}`}</span>
            <DiagramValue value={value} />
            {index < Math.min(items.length, 16) - 1 && <span className="diagram-flow-arrow" aria-hidden="true">←</span>}
          </li>
        );
      })}
    </ol>
  );
}

function LoopDiagram({ data }: { data: unknown }) {
  const recipe = isRecord(data) && isRecord(data.for) ? data.for : isRecord(data) && isRecord(data.recipe) ? data.recipe : data;
  const parts = [
    ['البداية', ['init', 'initialization', 'start', 'initializer']],
    ['الشرط', ['condition', 'test', 'while']],
    ['التحديث', ['update', 'increment', 'step', 'iteration']],
  ] as const;
  const renderedParts = parts.map(([label, keys]) => ({ label, value: readText(recipe, [...keys]) })).filter((part) => part.value);
  const steps = listFrom(data, ['steps', 'iterations', 'rounds', 'values', 'flow', 'sequence']);
  return (
    <>
      {renderedParts.length > 0 && (
        <dl className="diagram-for-recipe" aria-label="الأجزاء الثلاثة في for">
          {renderedParts.map((part) => <div key={part.label}><dt>{part.label}</dt><dd><DiagramCode>{part.value}</DiagramCode></dd></div>)}
        </dl>
      )}
      {renderedParts.length > 0 && steps.length > 0 && <p className="diagram-flow-caption"><span>ثم تتحرك القيم هكذا</span><ArrowLeft size={17} aria-hidden="true" /></p>}
      <DiagramFlowList items={steps} />
      {renderedParts.length === 0 && steps.length === 0 && <DiagramFallback data={data} />}
    </>
  );
}

function FunctionDiagram({ data }: { data: unknown }) {
  const name = readText(data, ['name', 'functionName', 'function']);
  const parameters = limited(listFrom(data, ['parameters', 'params', 'arguments', 'args', 'inputs']), 6).map(valueText);
  const steps = listFrom(data, ['steps', 'body', 'operations', 'recipe', 'flow']);
  const returned = readText(data, ['return', 'returns', 'output', 'result']);
  return (
    <>
      {(name || parameters.length > 0) && <div className="diagram-function-signature"><span>الوصفة</span><DiagramCode>{`${name || 'recipe'}(${parameters.join(', ')})`}</DiagramCode></div>}
      <DiagramFlowList items={steps} />
      {returned && <div className="diagram-return"><span>تُعيد</span><ArrowLeft size={17} aria-hidden="true" /><DiagramCode>{returned}</DiagramCode></div>}
      {!name && parameters.length === 0 && steps.length === 0 && !returned && <DiagramFallback data={data} />}
    </>
  );
}

function ParameterDiagram({ data }: { data: unknown }) {
  const parameters = limited(listFrom(data, ['parameters', 'params']), 12);
  const argumentsList = limited(listFrom(data, ['arguments', 'args', 'values']), 12);
  const count = Math.max(parameters.length, argumentsList.length);
  const pairs = Array.from({ length: count }, (_, index) => ({
    parameter: valueText(parameters[index]) || `معامل ${index + 1}`,
    argument: valueText(argumentsList[index]) || '—',
  }));
  const generic = listFrom(data, ['pairs', 'bindings', 'mapping', 'flow', 'steps']);
  return (
    <>
      {pairs.length > 0 && (
        <ol className="diagram-parameter-flow">
          {pairs.map((pair, index) => (
            <li key={`${pair.parameter}-${index}`} dir="ltr">
              <DiagramCode>{pair.argument}</DiagramCode><span className="diagram-flow-arrow" aria-hidden="true">→</span><DiagramCode>{pair.parameter}</DiagramCode>
            </li>
          ))}
        </ol>
      )}
      {pairs.length === 0 && <DiagramFlowList items={generic} />}
      {pairs.length === 0 && generic.length === 0 && <DiagramFallback data={data} />}
    </>
  );
}

function diagramMessages(data: unknown): string[] {
  return limited(listFrom(data, ['steps', 'messages']), 8)
    .map((item) => valueText(item)).filter((item) => item.length > 0);
}

function DiagramSteps({ data }: { data: unknown }) {
  const messages = diagramMessages(data);
  if (!messages.length) return null;
  return (
    <ol className="diagram-flow diagram-steps" aria-label="شرح المخطط" dir="rtl">
      {messages.map((message, index) => (
        <li key={`${index}-${message}`}>
          <span className="diagram-step-number" aria-hidden="true">{index + 1}</span>
          <span className="diagram-step-copy"><DiagramNarrative text={message} /></span>
        </li>
      ))}
    </ol>
  );
}

function ArrayDiagram({ data }: { data: unknown }) {
  const values = limited(listFrom(data, ['values', 'items', 'elements', 'array', 'cars', 'carriages', 'data']), 16);
  const name = readText(data, ['name', 'variable', 'variableName']);
  const hasMessages = diagramMessages(data).length > 0;
  return (
    <>
      {name && <p className="diagram-caption">اسم القطار: <DiagramCode>{name}</DiagramCode></p>}
      {values.length > 0 && (
        <ol className="diagram-train" aria-label="عربات المصفوفة وفهارسها" dir="ltr">
          {values.map((value, index) => (
            <li className="diagram-car" data-index={index} key={`${index}-${valueText(value)}`}>
              <span className="diagram-car-index" role="img" aria-label={`الفهرس ${index}`}>{index}</span>
              <DiagramCode>{valueText(value) || '—'}</DiagramCode>
              {index < values.length - 1 && <span className="diagram-car-link" aria-hidden="true" />}
            </li>
          ))}
        </ol>
      )}
      <DiagramSteps data={data} />
      {values.length === 0 && !hasMessages && <DiagramFallback data={data} />}
      {values.length > 0 && <p className="diagram-caption">نبدأ العد من الفهرس 0، لا من 1.</p>}
    </>
  );
}

function StringDiagram({ data }: { data: unknown }) {
  const listed = listFrom(data, ['characters', 'chars', 'letters', 'values', 'items']);
  const text = listed.length > 0 ? '' : typeof data === 'string' ? data : readText(data, ['string', 'text', 'value', 'word']);
  const characters = limited(listed.length > 0 ? listed.flatMap((item) => Array.from(valueText(item))) : Array.from(text), 32);
  const hasMessages = diagramMessages(data).length > 0;
  return (
    <>
      {characters.length > 0 && (
        <ol className="diagram-characters" aria-label="حروف النص وفهارسها" dir="ltr">
          {characters.map((character, index) => (
            <li key={`${index}-${character}`}>
              <span className="diagram-character-index">{index}</span>
              <DiagramCode>{character === ' ' ? '␠' : character || '—'}</DiagramCode>
            </li>
          ))}
        </ol>
      )}
      <DiagramSteps data={data} />
      {characters.length === 0 && !hasMessages && <DiagramFallback data={data} />}
    </>
  );
}

function CharDiagram({ data }: { data: unknown }) {
  const selectedText = readText(data, ['char', 'character', 'letter', 'value', 'current']);
  const selected = /^[a-z]$/.test(selectedText) ? selectedText : '';
  const listed = listFrom(data, ['alphabet', 'letters', 'characters', 'chars']);
  const alphabetText = listed.length > 0 ? '' : readText(data, ['alphabet', 'letters']);
  const candidates = listed.length > 0 ? listed.flatMap((item) => Array.from(valueText(item))) : Array.from(alphabetText);
  const supplied = Array.from(new Set(candidates.filter((letter) => /^[a-z]$/.test(letter))));
  const alphabet = supplied.length > 0 ? supplied : Array.from('abcdefghijklmnopqrstuvwxyz');
  return (
    <>
      {selected && <p className="diagram-caption">الحرف الحالي: <DiagramCode>{selected}</DiagramCode></p>}
      <ul className="diagram-alphabet" aria-label="لوحة الأبجدية الإنجليزية من a إلى z" dir="ltr">
        {alphabet.map((letter) => <li key={letter} className={letter === selected ? 'is-current' : undefined} aria-current={letter === selected ? 'true' : undefined}><span dir="ltr">{letter}</span></li>)}
      </ul>
      <DiagramSteps data={data} />
    </>
  );
}

function RandomDiagram({ data }: { data: unknown }) {
  const title = readText(data, ['title']);
  const digits = [0, 1, 2, 3, 4, 5];
  const modulo = title.includes('خلط') ? 'i + 1'
    : title.includes('خمّن') ? '100'
      : title.includes('مدى') ? '(hi - lo + 1) + lo'
        : title.includes('من 1 إلى n') ? 'n' : '6';
  const offset = title.includes('مدى') ? 'lo' : '1';
  const result = title.includes('خلط') ? '0..i'
    : title.includes('خمّن') ? '1..100'
      : title.includes('مدى') ? 'lo..hi'
        : title.includes('من 1 إلى n') ? '1..n' : '1..6';
  return (
    <div className="diagram-specialized diagram-random-flow">
      <div className="diagram-random-visual">
        <div className="diagram-random-clock">
          <Clock3 className="diagram-random-clock-icon" aria-hidden="true" />
          <ol className="diagram-random-digits" aria-label="نواتج الباقي الستة" dir="ltr">
            {digits.map((digit) => <li key={digit} data-clock-digit={digit}><span>{digit}</span></li>)}
          </ol>
          <span className="diagram-random-clock-center"><DiagramCode>{`% ${modulo}`}</DiagramCode></span>
        </div>
        <div className="diagram-random-recipe">
          <Dices aria-hidden="true" />
          <span>نحوّل رقم rand الكبير إلى باقي داخل المدى المطلوب.</span>
          <div className="diagram-random-equation" dir="ltr">
            <DiagramCode>{`rand() % ${modulo}`}</DiagramCode>
            <span className="diagram-flow-arrow" aria-hidden="true">→</span>
            <DiagramCode>{`+ ${offset}`}</DiagramCode>
          </div>
          <span>الناتج النهائي</span>
          <DiagramCode>{result}</DiagramCode>
        </div>
      </div>
      <p className="diagram-caption diagram-random-formula"><span>القاعدة الحالية</span><DiagramCode>{`rand() % ${modulo} + ${offset}`}</DiagramCode></p>
      <DiagramSteps data={data} />
    </div>
  );
}

function logicStateText(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number' && (value === 0 || value === 1)) return value === 1 ? 'true' : 'false';
  const text = valueText(value);
  if (text === 'نعم') return 'true';
  if (text === 'لا') return 'false';
  return text;
}

const logicGates = [
  {
    operator: '&&',
    name: 'بوابة و',
    description: 'تفتح عندما يتحقق الشرطان معاً.',
    rows: [['false', 'false', 'false'], ['false', 'true', 'false'], ['true', 'false', 'false'], ['true', 'true', 'true']],
  },
  {
    operator: '||',
    name: 'بوابة أو',
    description: 'يكفي أن يتحقق شرط واحد على الأقل.',
    rows: [['false', 'false', 'false'], ['false', 'true', 'true'], ['true', 'false', 'true'], ['true', 'true', 'true']],
  },
] as const;

function LogicDiagram({ data }: { data: unknown }) {
  const operator = readText(data, ['operator']);
  const dynamicRows = limited(listFrom(data, ['rows']), 4).flatMap((row) => {
    if (!isRecord(row)) return [];
    const left = logicStateText(row.first ?? row.left ?? row.a);
    const right = logicStateText(row.second ?? row.right ?? row.b);
    const result = logicStateText(row.result ?? row.output);
    return left && right && result ? [[left, right, result] as const] : [];
  });
  const customCases = limited(listFrom(data, ['cases']), 6).flatMap((item) => {
    if (!isRecord(item)) return [];
    const result = readText(item, ['result', 'output', 'text']);
    const conditions = Object.entries(item).flatMap(([name, value]) => {
      if (['result', 'output', 'text', 'label', 'description'].includes(name)) return [];
      const state = logicStateText(value);
      return state ? [{ name, state }] : [];
    });
    return result && conditions.length > 0 ? [{ conditions, result }] : [];
  });
  return (
    <div className="diagram-specialized diagram-logic-flow">
      <div className="diagram-logic-gates">
        {logicGates.map((gate) => (
          <section className="diagram-logic-gate" aria-label={`${gate.name} ${gate.operator}`} key={gate.operator}>
            <header>
              <GitBranch aria-hidden="true" />
              <strong><DiagramCode>{gate.operator}</DiagramCode></strong>
              <span>{gate.description}</span>
            </header>
            <ol className="diagram-logic-states" dir="ltr">
              {(gate.operator === operator && dynamicRows.length > 0 ? dynamicRows : gate.rows).map(([left, right, result]) => (
                <li data-result={result} key={`${left}-${right}`}>
                  <DiagramCode>{`${left} ${gate.operator} ${right}`}</DiagramCode>
                  <span className="diagram-flow-arrow" aria-hidden="true">→</span>
                  <DiagramCode>{result}</DiagramCode>
                  <span className="sr-only">{result === 'true' ? 'الناتج صحيح' : 'الناتج غير صحيح'}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      {customCases.length > 0 && (
        <ol className="diagram-logic-cases" aria-label="حالات البوابة">
          {customCases.map((example, index) => (
            <li key={`${index}-${example.result}`}>
              <span className="diagram-logic-case-inputs" dir="ltr">
                {example.conditions.map((condition) => <DiagramCode key={condition.name}>{`${condition.name}=${condition.state}`}</DiagramCode>)}
              </span>
              <span className="diagram-flow-arrow" aria-hidden="true">←</span>
              <strong><DiagramNarrative text={example.result} /></strong>
            </li>
          ))}
        </ol>
      )}
      <section className="diagram-logic-range" aria-label="شرط الانتماء إلى مجال">
        <div><span>داخل المجال</span><DiagramCode>range</DiagramCode></div>
        <div className="diagram-logic-range-limits" dir="ltr">
          <DiagramCode>min</DiagramCode><span aria-hidden="true">≤</span><DiagramCode>value</DiagramCode><span aria-hidden="true">≤</span><DiagramCode>max</DiagramCode>
        </div>
        <DiagramCode>min &lt;= value &amp;&amp; value &lt;= max</DiagramCode>
        <span>الحدان مشمولان، ويجب أن يتحققا معاً.</span>
      </section>
      <DiagramSteps data={data} />
    </div>
  );
}

function SwitchDiagram({ data }: { data: unknown }) {
  const expression = readText(data, ['expression', 'variable', 'subject']) || 'floor';
  const suppliedButtons = limited(listFrom(data, ['buttons', 'options', 'cases']), 8).flatMap((button, index) => {
    const suppliedLabel = readText(button, ['label', 'number', 'value', 'id']);
    const label = /^\d+$/.test(suppliedLabel) ? suppliedLabel : String(index + 1);
    const value = readText(button, ['value', 'action', 'result', 'text', 'name']) || `الطابق ${label}`;
    return [{ id: readText(button, ['id']) || label, label, value }];
  });
  const buttons = suppliedButtons.length > 0
    ? suppliedButtons
    : [1, 2, 3].map((label) => ({ id: String(label), label: String(label), value: `الطابق ${label}` }));
  return (
    <div className="diagram-specialized diagram-switch-flow">
      <p className="diagram-caption diagram-switch-expression"><span>زر واحد يختار فرعاً واحداً</span><DiagramCode>{`switch (${expression})`}</DiagramCode></p>
      <div className="diagram-switch-layout">
        <section className="diagram-elevator" aria-label="لوحة أزرار المصعد">
          <header><Building2 aria-hidden="true" /><span>أزرار المصعد</span></header>
          <ol dir="ltr">
            {buttons.map((button, index) => <li key={`${button.id}-${index}`}><span className="diagram-elevator-button" role="img" aria-label={`الزر ${button.label}`}>{button.label}</span></li>)}
          </ol>
        </section>
        <ol className="diagram-switch-branches" aria-label="فروع switch">
          {buttons.map((button, index) => (
            <li key={`${button.id}-${index}`}>
              <DiagramCode>{`case ${button.label}:`}</DiagramCode>
              <span><DiagramNarrative text={button.value} /></span>
              <DiagramCode>break;</DiagramCode>
            </li>
          ))}
          <li data-default="true">
            <DiagramCode>default:</DiagramCode>
            <span>أي زر آخر</span>
            <DiagramCode>break;</DiagramCode>
          </li>
        </ol>
      </div>
      <p className="diagram-caption"><DiagramCode>break;</DiagramCode><span>يوقف الانتقال إلى الفرع التالي.</span></p>
      <DiagramSteps data={data} />
    </div>
  );
}

function StructDiagram({ data }: { data: unknown }) {
  const title = readText(data, ['title']);
  const isPet = /Pet|حيوان/i.test(title);
  const fields: ReadonlyArray<readonly [string, string]> = isPet
    ? [['الاسم', 'name'], ['العمر', 'age'], ['الوزن', 'weight']]
    : [['الاسم', 'name'], ['المستوى', 'level'], ['النتيجة', 'score']];
  const typeName = isPet ? 'Pet' : 'Player';
  const objectName = isPet ? 'p' : 'team[0]';
  return (
    <div className="diagram-specialized diagram-struct-flow">
      <section className="diagram-struct-cabinet" aria-label={isPet ? 'ملف الحيوان' : 'خزانة سجلات اللاعبين'}>
        <header><Archive aria-hidden="true" /><span>{isPet ? 'ملف الحيوان' : 'خزانة السجلات'}</span><DiagramCode>{`struct ${typeName}`}</DiagramCode></header>
        <div className="diagram-struct-file">
          <header><Folder aria-hidden="true" /><span>{isPet ? 'الملف p' : 'ملف اللاعب الأول'}</span><DiagramCode>{objectName}</DiagramCode></header>
          <span className="diagram-struct-sheets-title">أوراق السجل</span>
          <ul className="diagram-struct-sheets">
            {fields.map(([label, field]) => (
              <li key={field}><FileText aria-hidden="true" /><span>{label}</span><DiagramCode>{field}</DiagramCode></li>
            ))}
          </ul>
        </div>
      </section>
      <p className="diagram-struct-access"><span>لقراءة الاسم من الملف</span><DiagramCode>{`${objectName}.name`}</DiagramCode></p>
      <DiagramSteps data={data} />
    </div>
  );
}

function FileDiagram({ data }: { data: unknown }) {
  return (
    <div className="diagram-specialized diagram-file-flow">
      <div className="diagram-file-notebook"><BookOpen aria-hidden="true" /><strong>دفتر الملف</strong><DiagramCode>file.txt</DiagramCode></div>
      <ol className="diagram-file-operations">
        <li><PenLine aria-hidden="true" /><span>قلم يكتب في الدفتر</span><DiagramCode>ofstream</DiagramCode></li>
        <li><Eye aria-hidden="true" /><span>عين تقرأ من الدفتر</span><DiagramCode>ifstream</DiagramCode></li>
        <li><Archive aria-hidden="true" /><span>أغلق الدفتر بعد الانتهاء</span><DiagramCode>close();</DiagramCode></li>
      </ol>
      <div className="diagram-file-append"><PenLine aria-hidden="true" /><span>أضف في النهاية دون محو القديم</span><DiagramCode>ios::app</DiagramCode></div>
      <DiagramSteps data={data} />
    </div>
  );
}

function StationsDiagram({ data }: { data: unknown }) {
  const stations = limited(listFrom(data, ['stations', 'stops', 'challenges', 'items', 'path', 'steps']), 16);
  const current = isRecord(data) && typeof data.currentIndex === 'number' ? data.currentIndex : isRecord(data) && typeof data.current === 'number' ? data.current : -1;
  return stations.length > 0 ? (
    <ol className="diagram-stations">
      {stations.map((station, index) => {
        const label = valueText(station) || `المحطة ${index + 1}`;
        const status = readText(station, ['status', 'state']) || (index === current ? 'current' : index < current ? 'done' : 'next');
        return (
          <li key={`${index}-${label}`} data-status={status} aria-current={index === current ? 'step' : undefined}>
            <span className="diagram-station-number">{index + 1}</span><span dir="auto">{label}</span>
            {index < stations.length - 1 && <span className="diagram-flow-arrow" aria-hidden="true">←</span>}
          </li>
        );
      })}
    </ol>
  ) : <DiagramFallback data={data} />;
}

export function DiagramCard({ type, data }: { type: LearningDiagramType; data: unknown }) {
  let content: ReactNode;
  if (type === 'loop_flow') content = <LoopDiagram data={data} />;
  else if (type === 'function_flow') content = <FunctionDiagram data={data} />;
  else if (type === 'param_flow') content = <ParameterDiagram data={data} />;
  else if (type === 'array_flow') content = <ArrayDiagram data={data} />;
  else if (type === 'string_flow') content = <StringDiagram data={data} />;
  else if (type === 'char_flow') content = <CharDiagram data={data} />;
  else if (type === 'random_flow') content = <RandomDiagram data={data} />;
  else if (type === 'logic_flow') content = <LogicDiagram data={data} />;
  else if (type === 'switch_flow') content = <SwitchDiagram data={data} />;
  else if (type === 'struct_flow') content = <StructDiagram data={data} />;
  else if (type === 'file_flow') content = <FileDiagram data={data} />;
  else if (type === 'stations') content = <StationsDiagram data={data} />;
  else {
    const items = listFrom(data, ['steps', 'items', 'values', 'flow']);
    content = items.length > 0 ? <DiagramFlowList items={items} /> : <DiagramFallback data={data} />;
  }
  return <DiagramFrame type={type} data={data}>{content}</DiagramFrame>;
}

export function DirectorChat({ busy, onSend, onEscape, lineMax, onLine }: {
  busy: boolean;
  onSend: (question: string) => Promise<void>;
  onEscape?: () => void;
  lineMax?: number | null;
  onLine?: (line: number) => void;
}) {
  const [question, setQuestion] = useState('');
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [lineError, setLineError] = useState(false);
  const privacySeen = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const maxLine = typeof lineMax === 'number' && lineMax > 0 ? lineMax : 0;
  const lineMode = maxLine > 0 && Boolean(onLine);
  const numericLine = lineMode && /^\d+$/.test(question.trim());
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const clean = question.trim();
    if (!clean) return;
    if (lineMode && /^\d+$/.test(clean)) {
      const line = Number(clean);
      if (!Number.isInteger(line) || line < 1 || line > maxLine) {
        setLineError(true);
        logEvent('line.invalid', { value: clean, max: maxLine });
        return;
      }
      setLineError(false);
      setQuestion('');
      inputRef.current?.blur();
      logEvent('line.input', { value: clean, line, max: maxLine });
      onLine?.(line);
      requestAnimationFrame(() => onEscape?.());
      return;
    }
    if (busy) return;
    setLineError(false);
    setQuestion('');
    inputRef.current?.blur();
    void onSend(clean);
    requestAnimationFrame(() => onEscape?.());
  };
  return (
    <form className="teacher-chat director-chat" onSubmit={submit} aria-busy={busy} data-director-chat data-line-mode={lineMode ? 'true' : undefined}>
      <div className="director-chat-entry">
        <textarea
          ref={inputRef}
          className="director-chat-input"
          id="ramez-question"
          value={question}
          rows={1}
          onChange={(event) => { setQuestion(event.target.value); setLineError(false); }}
          onFocus={() => {
            if (!lineMode && !privacySeen.current) setShowPrivacy(true);
          }}
          onBlur={() => {
            privacySeen.current = true;
            setShowPrivacy(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              if (onEscape) onEscape();
              else document.querySelector<HTMLElement>('.cm-content')?.focus();
            } else if (event.key === 'Backspace' && !question) {
              event.preventDefault();
              if (onEscape) onEscape();
            }
          }}
          maxLength={500}
          inputMode="text"
          placeholder="اسأل عمرو عن الكود…"
          aria-label="اسأل عمرو عن الكود"
          aria-invalid={lineError}
          aria-describedby={lineMode || showPrivacy ? 'ramez-chat-note' : undefined}
        />
        <button
          className="director-chat-send"
          type="submit"
          disabled={(!numericLine && busy) || !question.trim()}
          aria-label={busy ? 'جارٍ إرسال السؤال' : 'إرسال السؤال'}
        >
          <Send size={16} aria-hidden="true" /><span className="sr-only">{busy ? 'جارٍ الإرسال' : 'إرسال'}</span>
        </button>
      </div>
      {lineMode ? (
        <p id="ramez-chat-note" className={`director-chat-privacy director-chat-line-hint${lineError ? ' is-error' : ''}`} role="status">
          {lineError ? `أدخل رقماً صحيحاً بين 1 و${maxLine}.` : 'لسؤال السطر: اكتب الرقم هنا، أو اسأل عمرو كالمعتاد.'}
        </p>
      ) : showPrivacy ? (
        <p id="ramez-chat-note" className="director-chat-privacy" role="note">يُرسل كودك الحالي ونتيجة التشغيل فقط. لا تكتب بيانات شخصية.</p>
      ) : null}
    </form>
  );
}

export function TapLineCard({ question, onSkip: _onSkip }: { question: string; onSkip?: () => void }) {
  return (
    <section className="learning-card" data-learning-card="tap-line">
      <div className="learning-card-heading"><ChevronLeft size={18} /><strong><TeacherInlineText text={question} /></strong></div>
      <p>اكتب رقم السطر في حقل سؤال المعلم بالأسفل ثم اضغط إرسال. لن يتغير الكود.</p>
    </section>
  );
}
