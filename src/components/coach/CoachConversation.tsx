import { useEffect, useRef, useState, type ReactNode } from 'react';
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
}

export function CoachConversation({ message, revealing, interaction, emotion = 'welcome', status = 'idle' }: CoachConversationProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const previousMessage = useRef('');

  useEffect(() => {
    const previous = previousMessage.current;
    if (previous === message) return;
    previousMessage.current = message;
    // ظهور بقية الرسالة نفسها لا يحرّك التمرير، فلا يصارع إصبع الطالب.
    // الرسالة الجديدة وحدها تبدأ من أولها.
    if (previous && message.startsWith(previous)) return;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [message]);

  useEffect(() => {
    if (revealing || !message) return;
    setAnnouncement('');
    const frame = requestAnimationFrame(() => setAnnouncement(spokenTeacherMessage(message)));
    return () => cancelAnimationFrame(frame);
  }, [message, revealing]);

  return (
    <div className="coach-conversation-wrap teacher-bubble-wrap">
      <div
        ref={scrollerRef}
        className="coach-conversation teacher-dialogue"
        aria-label="محادثة عمرو"
      >
        <div className="coach-active-message">
          <CoachMessage text={message} revealing={revealing} emotion={emotion} status={status} />
        </div>
        {interaction && <div className="coach-interaction">{interaction}</div>}
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
      </div>
    </div>
  );
}
