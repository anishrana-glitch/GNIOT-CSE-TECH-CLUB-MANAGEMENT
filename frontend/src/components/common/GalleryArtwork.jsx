import { getAccentByKey } from '../../utils/accentMap';

export function GalleryArtwork({ accent = 'orange', variant = 0, height = 140 }) {
  const token = getAccentByKey(accent);
  const idx = variant % 4;

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg tech-grid-bg"
      style={{
        height,
        background: `radial-gradient(circle at 20% 25%, ${token.soft}, transparent 65%), var(--surface-alt)`,
      }}
    >
      <svg
        viewBox="0 0 320 140"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {idx === 0 && (
          <>
            <rect x="22" y="22" width="120" height="96" rx="8" fill="none" stroke={token.color} strokeWidth="1.6" />
            <rect x="34" y="36" width="96" height="12" rx="3" fill={token.soft} stroke={token.color} strokeWidth="1" />
            <path d="M38 68 L62 84 L38 100" fill="none" stroke="var(--cyan)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="72" y1="98" x2="108" y2="98" stroke="var(--text)" strokeWidth="2.2" opacity="0.6" />
            <circle cx="228" cy="70" r="42" fill="none" stroke="var(--violet)" strokeWidth="1.5" strokeDasharray="5 5" className="anim-spin-slow" />
            <circle cx="228" cy="70" r="22" fill={token.soft} stroke={token.color} strokeWidth="1.5" />
          </>
        )}
        {idx === 1 && (
          <>
            <circle cx="90" cy="70" r="44" fill={token.soft} stroke={token.color} strokeWidth="1.8" />
            <circle cx="90" cy="70" r="26" fill="none" stroke="var(--cyan)" strokeWidth="1.5" strokeDasharray="4 4" />
            <rect x="160" y="26" width="136" height="88" rx="8" fill="none" stroke="var(--border-strong)" strokeWidth="1.5" />
            <path d="M178 90 L204 54 L232 76 L262 42 L280 60" fill="none" stroke={token.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="262" cy="42" r="4.5" fill="var(--emerald)" />
          </>
        )}
        {idx === 2 && (
          <>
            <path d="M24 104 Q90 22 160 76 T296 36" fill="none" stroke={token.color} strokeWidth="2.4" />
            <path d="M24 114 Q100 44 176 86 T296 58" fill="none" stroke="var(--cyan)" strokeWidth="1.6" opacity="0.7" />
            <rect x="44" y="26" width="64" height="36" rx="6" fill="var(--surface)" stroke={token.color} strokeWidth="1.4" />
            <rect x="206" y="76" width="76" height="40" rx="6" fill="var(--surface)" stroke="var(--violet)" strokeWidth="1.4" />
            <circle cx="76" cy="44" r="6" fill={token.color} />
            <circle cx="244" cy="96" r="6" fill="var(--violet)" />
          </>
        )}
        {idx === 3 && (
          <>
            {[0, 1, 2].map((col) => (
              <g key={col}>
                <rect
                  x={28 + col * 94}
                  y={24 + (col % 2) * 12}
                  width="76"
                  height="88"
                  rx="8"
                  fill="var(--surface)"
                  stroke={col === 1 ? token.color : 'var(--border-strong)'}
                  strokeWidth="1.6"
                />
                <circle
                  cx={66 + col * 94}
                  cy={56 + (col % 2) * 12}
                  r="14"
                  fill={col === 1 ? token.soft : 'var(--cyan-soft)'}
                  stroke={col === 1 ? token.color : 'var(--cyan)'}
                  strokeWidth="1.5"
                />
                <line
                  x1={44 + col * 94}
                  y1={84 + (col % 2) * 12}
                  x2={88 + col * 94}
                  y2={84 + (col % 2) * 12}
                  stroke="var(--text)"
                  strokeWidth="2"
                  opacity="0.45"
                />
              </g>
            ))}
          </>
        )}
      </svg>
    </div>
  );
}
