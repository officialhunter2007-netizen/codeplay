import teacherPortrait from '../assets/teacher-avatar.jpeg';
import type { Emotion } from '../types/scene';

interface RamezAvatarProps {
  emotion?: Emotion;
  speaking?: boolean;
  className?: string;
  compact?: boolean;
  'aria-label'?: string;
}

export default function RamezAvatar({
  emotion = 'happy',
  speaking = false,
  className = '',
  compact = false,
  'aria-label': ariaLabel = 'المعلم عمرو',
}: RamezAvatarProps) {
  return (
    <img
      src={teacherPortrait}
      alt={ariaLabel}
      draggable={false}
      decoding="async"
      className={`ramez-avatar teacher-photo ${speaking ? 'is-speaking' : ''} ${compact ? 'is-compact' : ''} ${className}`.trim()}
      data-emotion={emotion}
    />
  );
}
