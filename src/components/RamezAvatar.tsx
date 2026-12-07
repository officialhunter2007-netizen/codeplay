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
  'aria-label': ariaLabel = 'المعلم رامز',
}: RamezAvatarProps) {
  const surprised = emotion === 'surprised';
  const thinking = emotion === 'thinking';
  const empathetic = emotion === 'empathetic';
  const playful = emotion === 'playful';
  const proud = emotion === 'proud';
  const welcoming = emotion === 'welcome';

  return (
    <svg
      viewBox="0 0 240 240"
      className={`ramez-avatar ${speaking ? 'is-speaking' : ''} ${compact ? 'is-compact' : ''} ${className}`}
      data-emotion={emotion}
      role="img"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>
      <defs>
        <linearGradient id="ramez-bg" x1="35" y1="24" x2="203" y2="222" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E9F8FC" />
          <stop offset="1" stopColor="#E5E5FA" />
        </linearGradient>
        <linearGradient id="ramez-shirt" x1="66" y1="172" x2="174" y2="239" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6868DB" />
          <stop offset="1" stopColor="#3F56A8" />
        </linearGradient>
        <linearGradient id="ramez-skin" x1="93" y1="65" x2="147" y2="166" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F2C7A5" />
          <stop offset="1" stopColor="#DFA784" />
        </linearGradient>
        <clipPath id="ramez-clip">
          <circle cx="120" cy="120" r="112" />
        </clipPath>
      </defs>

      <circle cx="120" cy="120" r="113" fill="url(#ramez-bg)" />
      <circle cx="120" cy="120" r="110.5" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="3" />
      <path d="M30 91C48 58 61 43 86 29" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="6" strokeLinecap="round" />
      <circle cx="42" cy="65" r="5" fill="#F5C96B" />
      <path d="M194 59v14M187 66h14" stroke="#55C3D8" strokeWidth="4" strokeLinecap="round" />

      <g clipPath="url(#ramez-clip)">
        <g className="ramez-body">
          <path d="M42 239c3-40 22-62 59-69h39c37 7 55 29 58 69H42Z" fill="url(#ramez-shirt)" />
          <path d="M92 168c2 18 13 28 28 28s27-10 29-28l-18-8h-23l-16 8Z" fill="#E8F4FA" />
          <path d="m101 163 19 24-20 13-12-29 13-8ZM140 163l-20 24 20 13 13-29-13-8Z" fill="#F8FBFF" />
          <path d="M120 188v51" stroke="#394C9B" strokeWidth="3" />
          <circle cx="130" cy="211" r="2.5" fill="#C9D5F4" />
          <path d="m81 207-7 5 7 5M96 207l7 5-7 5M87 204l-5 17" fill="none" stroke="#D9E5FF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M47 231c8-21 15-31 30-40M193 231c-7-20-15-31-29-40" fill="none" stroke="#8290E5" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
        </g>

        {(welcoming || playful || proud) && (
          <g className="ramez-hand">
            <path d="M48 215c-14-6-22-20-18-29 3-6 9-3 13 3-1-16 1-29 7-29 5 0 5 12 5 20 2-13 5-20 10-18 4 2 0 15 0 21 5-9 10-12 13-8 3 5-7 20-13 28l-17 12Z" fill="url(#ramez-skin)" stroke="#C88E70" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M48 214c8-3 17-1 23 5l-8 20H43l5-25Z" fill="#5864C7" />
          </g>
        )}

        <g className="ramez-head">
          <path d="M104 143h33v33c-8 9-25 9-33 0v-33Z" fill="#DDA17E" />
          <ellipse cx="76" cy="115" rx="12" ry="17" fill="#E7B18D" />
          <ellipse cx="165" cy="115" rx="12" ry="17" fill="#E7B18D" />
          <path d="M72 112c-5-4-6 5 0 10M169 112c5-4 6 5 0 10" fill="none" stroke="#C88E70" strokeWidth="2" strokeLinecap="round" />
          <path d="M76 91c0-35 20-53 45-53 29 0 46 20 46 53v29c0 34-20 54-46 54-25 0-45-20-45-54V91Z" fill="url(#ramez-skin)" />

          <path d="M76 100c-9-28-1-56 21-69 24-14 58-5 70 20 6 13 5 31 0 45l-6-23c-17 1-35-5-46-16-7 11-20 19-35 21l-4 32Z" fill="#293648" />
          <path d="M86 60c10-20 39-29 60-17-20-4-39 2-52 17" fill="none" stroke="#415065" strokeWidth="5" strokeLinecap="round" />
          <path d="M148 45c9 7 14 17 16 29" fill="none" stroke="#1E2A39" strokeWidth="5" strokeLinecap="round" />
          <path d="M92 45c-5 2-9 5-13 9M112 33c-8 1-13 3-18 6" stroke="#607086" strokeWidth="3" strokeLinecap="round" />

          <path d="M79 126c3 29 17 49 42 49 25 0 40-20 44-49-5 12-10 17-15 20-5 15-15 21-29 21-15 0-25-7-30-22-5-3-9-10-12-19Z" fill="#354255" />
          <path d="M91 144c4 18 16 25 30 25 15 0 26-8 31-24-8 10-18 14-31 14-12 0-22-5-30-15Z" fill="#2B3748" />
          <path d="M90 154c7 10 17 14 30 14 14 0 25-5 32-15-8 17-20 22-32 22-12 0-23-6-30-21Z" fill="#425066" opacity=".7" />

          <path
            d={thinking ? 'M86 91c8-6 16-7 24-3M133 85c8-5 16-3 22 2' : empathetic ? 'M87 91c7-5 15-5 22-1M133 90c7-4 14-3 21 1' : 'M86 89c8-5 16-5 24-1M132 88c8-4 16-3 23 1'}
            fill="none"
            stroke="#354154"
            strokeWidth="4"
            strokeLinecap="round"
          />

          <g className="ramez-eye">
            {playful ? (
              <path d="M91 108c5 4 11 4 16 0" fill="none" stroke="#263548" strokeWidth="3" strokeLinecap="round" />
            ) : (
              <>
                <ellipse cx="99" cy="106" rx={surprised ? 7 : 6.5} ry={surprised ? 7 : 5.5} fill="#FFF" />
                <circle cx={thinking ? 101 : 100} cy="106" r="3.2" fill="#29394B" />
                <circle cx="101" cy="104.8" r="1" fill="#FFF" />
              </>
            )}
          </g>
          <g className="ramez-eye">
            <ellipse cx="143" cy="106" rx={surprised ? 7 : 6.5} ry={surprised ? 7 : 5.5} fill="#FFF" />
            <circle cx={thinking ? 145 : 142} cy="106" r="3.2" fill="#29394B" />
            <circle cx="143" cy="104.8" r="1" fill="#FFF" />
          </g>

          <g fill="none" stroke="#526174" strokeWidth="2.3">
            <rect x="84" y="96" width="30" height="23" rx="9" />
            <rect x="128" y="96" width="30" height="23" rx="9" />
            <path d="M114 105c5-3 9-3 14 0M84 103l-8-3M158 103l8-3" />
          </g>
          <path d="M119 107c-1 8-5 17-3 20 3 3 8 3 11 0" fill="none" stroke="#C88E70" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M108 128c7-4 18-4 25 0" fill="none" stroke="#9B654F" strokeWidth="2" strokeLinecap="round" />

          {surprised ? (
            <ellipse className="ramez-mouth" cx="121" cy="143" rx="8" ry="10" fill="#773F3D" />
          ) : thinking ? (
            <path className="ramez-mouth" d="M112 145c7-2 13-2 19 0" fill="none" stroke="#7B4542" strokeWidth="3" strokeLinecap="round" />
          ) : empathetic ? (
            <path className="ramez-mouth" d="M109 144c7 5 16 5 23 0" fill="none" stroke="#7B4542" strokeWidth="3" strokeLinecap="round" />
          ) : (
            <g className="ramez-mouth">
              <path d={proud || welcoming ? 'M103 137c10 7 26 7 36-1-3 18-29 21-36 1Z' : 'M107 140c8 6 20 6 28 0-3 13-23 15-28 0Z'} fill="#753F3E" />
              <path d={proud || welcoming ? 'M106 139c9 4 21 4 30-1-2 5-26 8-30 1Z' : 'M110 141c7 3 15 3 22 0-4 5-17 6-22 0Z'} fill="#FFF8F0" />
            </g>
          )}

          <path d="M87 130c3 2 6 2 9 0M147 130c3 2 6 2 9 0" fill="none" stroke="#D18F78" strokeWidth="2" strokeLinecap="round" opacity=".55" />
        </g>
      </g>

      {(proud || welcoming) && (
        <g fill="#F3C762">
          <path d="m185 99 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" />
          <circle cx="196" cy="126" r="3" />
        </g>
      )}
    </svg>
  );
}
