import type { ReactNode } from 'react';
import { ChevronLeft, Lightbulb, RotateCcw } from 'lucide-react';
import type { CoachStatus } from '../../state/coachMachine';

interface CoachActionsProps {
  status: CoachStatus;
  canGoBack: boolean;
  hintAvailable: boolean;
  nextDisabled?: boolean;
  nextDisabledHint?: string;
  nextAvailable?: boolean;
  nextLabel?: string;
  menu?: ReactNode;
  onPrevious: () => void;
  onNext: () => void;
  onReveal?: () => void;
  onHint: () => void;
  onRetry: () => void;
}

export function CoachActions({ status, canGoBack, hintAvailable, nextDisabled = false, nextDisabledHint, nextAvailable = false, nextLabel = 'التالي', menu, onPrevious, onNext, onReveal, onHint, onRetry }: CoachActionsProps) {
  const disabled = status === 'thinking';
  const runPending = nextDisabled && status === 'awaiting_task';
  const previous = canGoBack && ['awaiting_next', 'idle', 'error'].includes(status);
  let primary: ReactNode = null;

  if (status === 'thinking') {
    primary = <span className="coach-thinking-label">يفكّر<span className="coach-thinking-dots" aria-hidden="true"><i /><i /><i /></span></span>;
  } else if (status === 'error') {
    primary = <button type="button" className="coach-primary teacher-next" onClick={onRetry}><RotateCcw size={17} aria-hidden="true" />أعد المحاولة</button>;
  } else if (['speaking', 'awaiting_next', 'awaiting_task', 'interacting'].includes(status)) {
    const title = runPending ? (nextDisabledHint ?? 'شغّل الكود أولاً')
      : status === 'speaking' ? 'أكمل الشرح'
        : status === 'interacting' ? 'اختر جوابك ثم تابع'
          : status === 'awaiting_task' ? 'وجّهني للخطوة'
            : undefined;
    primary = (
      <button type="button" className="coach-primary teacher-next" onClick={status === 'speaking' && onReveal ? onReveal : onNext} title={title} disabled={runPending}>
        {status === 'speaking' ? 'أكمل الشرح' : nextLabel}<ChevronLeft size={18} aria-hidden="true" />
      </button>
    );
  }

  if (!primary && nextAvailable) {
    primary = (
      <button type="button" className="coach-primary teacher-next" onClick={onNext} title="متابعة الدرس">
        {status === 'speaking' ? 'أكمل الشرح' : nextLabel}<ChevronLeft size={18} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="coach-actions teacher-action-bar" role="toolbar" aria-label="أدوات عمرو" data-coach-status={status}>
      {previous ? (
        <button type="button" className="coach-icon-action" onClick={onPrevious} aria-label="السابق" disabled={disabled}><ChevronLeft size={19} className="coach-previous-icon" aria-hidden="true" /></button>
      ) : <span />}
      <div className="coach-primary-slot">
        {disabled ? <button type="button" className="coach-primary" disabled aria-label="عمرو يفكر">{primary}</button> : primary}
      </div>
      {menu && (
        <span className="coach-actions-menu">
          {hintAvailable && (
            <button type="button" className="coach-icon-action coach-hint-action" onClick={onHint} aria-label="تلميح" title="تلميح">
              <Lightbulb size={18} aria-hidden="true" />
            </button>
          )}
          {menu}
        </span>
      )}
    </div>
  );
}
