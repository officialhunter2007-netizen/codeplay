import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EyeOff, History, MoreHorizontal, RotateCcw, ShieldQuestion, Volume2, VolumeX, X } from 'lucide-react';
import { TeacherRichText } from '../TeacherRichText';

interface CoachMenuProps {
  messages: string[];
  speaking: boolean;
  onReplay: () => void;
  onToggleSpeech: () => void;
  onHide: () => void;
}

type Dialog = 'history' | 'privacy' | null;

export function CoachMenu({ messages, speaking, onReplay, onToggleSpeech, onHide }: CoachMenuProps) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setDialog(null);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    items()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const list = items();
      const current = list.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? list.length - 1
          : event.key === 'ArrowDown' ? (current + 1 + list.length) % list.length
            : (current - 1 + list.length) % list.length;
      list[next]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const item = (action: () => void) => {
    action();
    setOpen(false);
  };

  return (
    <>
      <button ref={triggerRef} type="button" className="coach-menu-trigger teacher-icon-button" aria-label="خيارات عمرو" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <MoreHorizontal size={20} aria-hidden="true" />
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="coach-menu-layer">
          <button className="coach-menu-backdrop" aria-label="إغلاق القائمة" onClick={close} />
          <div ref={menuRef} className="coach-menu" role="menu" aria-label="خيارات عمرو">
            <button type="button" role="menuitem" onClick={() => item(() => setDialog('history'))}><History size={18} aria-hidden="true" />سجل الرسائل</button>
            <button type="button" role="menuitem" onClick={() => item(onReplay)}><RotateCcw size={18} aria-hidden="true" />أعد الشرح</button>
            <button type="button" role="menuitem" onClick={() => item(onToggleSpeech)}>{speaking ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}{speaking ? 'أوقف الاستماع' : 'استمع للرسالة'}</button>
            <button type="button" role="menuitem" onClick={() => item(() => setDialog('privacy'))}><ShieldQuestion size={18} aria-hidden="true" />ما الذي يُرسل لعمرو؟</button>
            <button type="button" role="menuitem" onClick={() => item(onHide)}><EyeOff size={18} aria-hidden="true" />إخفاء عمرو</button>
          </div>
        </div>,
        document.body,
      )}
      {dialog && typeof document !== 'undefined' && createPortal(
        <div className="coach-menu-layer">
          <button className="coach-menu-backdrop" aria-label="إغلاق" onClick={close} />
          <section className="coach-dialog" role="dialog" aria-modal="true" aria-labelledby={`coach-dialog-${dialog}`}>
            <header>
              <h2 id={`coach-dialog-${dialog}`}>{dialog === 'history' ? 'سجل رسائل عمرو' : 'ما الذي يُرسل لعمرو؟'}</h2>
              <button type="button" onClick={close} aria-label="إغلاق"><X size={18} aria-hidden="true" /></button>
            </header>
            {dialog === 'history' ? (
              <ol className="coach-history-dialog">
                {messages.length ? messages.slice(-10).map((message, index) => <li key={`${index}-${message.slice(0, 16)}`}><span>{index + 1}</span><div className="coach-history-message"><TeacherRichText text={message} /></div></li>) : <li><p>لا توجد رسائل سابقة في هذه الجلسة.</p></li>}
              </ol>
            ) : (
              <div className="coach-dialog-copy">
                <p>يُرسل كودك الحالي ونتيجة التشغيل ليجيب عمرو بدقة.</p>
                <p>لا تكتب اسمك الكامل أو بريدك أو أي بيانات شخصية.</p>
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
