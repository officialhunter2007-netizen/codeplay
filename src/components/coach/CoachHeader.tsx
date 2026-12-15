import type { ReactNode } from 'react';
import RamezAvatar from '../RamezAvatar';
import type { CoachStatus } from '../../state/coachMachine';
import { coachStatusLabel } from '../../state/coachMachine';
import type { Emotion } from '../../types/scene';

interface CoachHeaderProps {
  emotion: Emotion;
  status: CoachStatus;
  menu: ReactNode;
  compact?: boolean;
}

export function CoachHeader({ emotion, status, menu, compact = false }: CoachHeaderProps) {
  return (
    <header className={`coach-header${compact ? ' is-compact' : ''}`} data-coach-status={status}>
      <div className="coach-identity teacher-person">
        <span className="coach-avatar-frame">
          <RamezAvatar emotion={emotion} compact={compact} />
        </span>
        <div className="coach-identity-copy">
          <strong>عمرو</strong>
          <small>معلّم البرمجة</small>
        </div>
      </div>
      <span className="coach-status teacher-status-badge" role="status" aria-label={`حالة عمرو: ${coachStatusLabel[status]}`}>
        <i aria-hidden="true" />
        {coachStatusLabel[status]}
      </span>
      {menu}
    </header>
  );
}
