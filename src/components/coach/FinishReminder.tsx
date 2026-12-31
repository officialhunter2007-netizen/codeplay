import { MessageCircle } from 'lucide-react';
import './finish-reminder.css';

/** تذكير ثابت فوق خانة السؤال في التحدي الصامت. الضغط عليه يفتح الخانة. */
export default function FinishReminder({ onOpen }: { onOpen: () => void }) {
  const open = () => {
    onOpen();
    // على الهاتف تظهر الخانة بعد توسيع ورقة المعلم، فننتظر إطاراً.
    requestAnimationFrame(() => document.getElementById('ramez-question')?.focus());
  };
  return (
    <button type="button" className="finish-reminder" onClick={open} data-finish-reminder>
      <MessageCircle size={18} aria-hidden="true" />
      <span role="status">
        <strong>انتهيت من كتابة برنامجك؟</strong>
        أخبر المعلم من خانة «اسأل عمرو» ليراجعه معك.
      </span>
    </button>
  );
}
