import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown } from 'lucide-react';
import { CoachMessage } from './CoachMessage';
import type { CoachStatus } from '../../state/coachMachine';
import type { Emotion } from '../../types/scene';
import { spokenTeacherMessage } from '../TeacherRichText';

interface CoachConversationProps {
  message: string;
  revealing: boolean;
  interaction?: ReactNode;
  emotion?: Emotion;
  status?: CoachStatus;
  slowNotice?: string;
}

export function CoachConversation({ message, revealing, interaction, emotion = 'welcome', status = 'idle', slowNotice }: CoachConversationProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const [unseen, setUnseen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const previousMessage = useRef('');

  useEffect(() => {
    if (previousMessage.current === message) return;
    previousMessage.current = message;
    if (atBottomRef.current || !message) {
      setUnseen(false);
      requestAnimationFrame(() => {
        const scroller = scrollerRef.current;
        const active = activeRef.current;
        if (!scroller || !active) return;
        scroller.scrollTop = Math.max(0, active.offsetTop - scroller.offsetTop - 8);
      });
    } else {
      setUnseen(true);
    }
  }, [message]);

  useEffect(() => {
    if (revealing || !message) return;
    setAnnouncement('');
    const frame = requestAnimationFrame(() => setAnnouncement(spokenTeacherMessage(message)));
    return () => cancelAnimationFrame(frame);
  }, [message, revealing]);

  const scrollToActive = () => {
    const scroller = scrollerRef.current;
    const active = activeRef.current;
    if (!scroller || !active) return;
    atBottomRef.current = true;
    setUnseen(false);
    scroller.scrollTo({ top: Math.max(0, active.offsetTop - scroller.offsetTop - 8), behavior: 'smooth' });
  };

  return (
    <div className="coach-conversation-wrap teacher-bubble-wrap">
      <div
        ref={scrollerRef}
        className="coach-conversation teacher-dialogue"
        aria-label="محادثة عمرو"
        onScroll={(event) => {
          const element = event.currentTarget;
          atBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
          if (atBottomRef.current) setUnseen(false);
        }}
      >
      <div ref={activeRef} className="coach-active-message">
        <CoachMessage text={message} revealing={revealing} emotion={emotion} status={status} />
        {status === 'thinking' && slowNotice && <div className="coach-slow-reply" role="status">{slowNotice}</div>}
      </div>
        {interaction && <div className="coach-interaction">{interaction}</div>}
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
      </div>
      {unseen && (
        <button type="button" className="coach-new-message" onClick={scrollToActive}>
          رسالة جديدة <ArrowDown size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
