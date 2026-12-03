import { useMemo } from 'react';

/**
 * Deterministic SVG QR matrix seeded from memberId + eventId.
 * Renders crisp finder corners and vibrant interior modules without external APIs.
 */
export function QrMatrix({ seed = 'GTC-2026-019', size = 120, className = '' }) {
  const cells = useMemo(() => {
    const grid = 13;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const list = [];
    for (let y = 0; y < grid; y += 1) {
      for (let x = 0; x < grid; x += 1) {
        const inTopLeft = x < 4 && y < 4;
        const inTopRight = x >= grid - 4 && y < 4;
        const inBottomLeft = x < 4 && y >= grid - 4;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        hash ^= (x * 31 + y * 17) + 1;
        hash = Math.imul(hash, 16777619);
        if ((hash >>> 0) % 10 > 4) {
          list.push({ x, y, accent: (hash >>> 0) % 7 === 0 });
        }
      }
    }
    return list;
  }, [seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 84 84"
      aria-label={`Digital pass QR for ${seed}`}
      className={`shrink-0 rounded-lg ${className}`}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border-strong)',
      }}
    >
      <rect x="0" y="0" width="84" height="84" rx="8" fill="var(--bg)" />
      {/* Finder 1: Top-Left */}
      <rect x="6" y="6" width="20" height="20" rx="3" fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <rect x="12" y="12" width="8" height="8" rx="1.5" fill="var(--orange)" />
      {/* Finder 2: Top-Right */}
      <rect x="58" y="6" width="20" height="20" rx="3" fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <rect x="64" y="12" width="8" height="8" rx="1.5" fill="var(--cyan)" />
      {/* Finder 3: Bottom-Left */}
      <rect x="6" y="58" width="20" height="20" rx="3" fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <rect x="12" y="64" width="8" height="8" rx="1.5" fill="var(--violet)" />

      {/* Deterministic interior data cells */}
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={6 + c.x * 5.6}
          y={6 + c.y * 5.6}
          width="4.2"
          height="4.2"
          rx="1"
          fill={c.accent ? 'var(--gold)' : 'var(--text)'}
          opacity={c.accent ? 0.95 : 0.88}
        />
      ))}
    </svg>
  );
}
