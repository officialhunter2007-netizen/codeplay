import RamezAvatar from '../RamezAvatar';
import type { CoachStatus } from '../../state/coachMachine';
import { coachStatusLabel } from '../../state/coachMachine';
import type { Emotion } from '../../types/scene';
import { TeacherInlineText } from '../TeacherText';

interface CoachMessageProps {
  text: string;
  revealing: boolean;
  emotion?: Emotion;
  status?: CoachStatus;
}

export function CoachMessage({ text, revealing, emotion = 'welcome', status = 'idle' }: CoachMessageProps) {
  return (
    <article className="coach-message-card" data-coach-message="true" data-revealing={revealing || undefined} aria-busy={revealing}>
      <div className="coach-message-meta">
        <span className="coach-message-avatar">
          <RamezAvatar emotion={emotion} compact />
        </span>
        <span className="coach-message-label">عمرو</span>
        <span className="coach-status teacher-status-badge" role="status" aria-label={`حالة عمرو: ${coachStatusLabel[status]}`}>
          <i aria-hidden="true" />
          {coachStatusLabel[status]}
        </span>
      </div>
      <p className="coach-message teacher-message" aria-busy={revealing} aria-live="off">
        <TeacherInlineText text={text} />
        {revealing && <span className="coach-caret" aria-hidden="true" />}
      </p>
    </article>
  );
}
