export function BrandMark({ size = 28 }) {
  return (
    <div
      className="relative inline-flex items-center justify-center rounded-lg shrink-0"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(135deg, var(--orange), var(--violet))',
        boxShadow: '0 0 18px rgba(255, 107, 0, 0.3)',
      }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.6)}
        height={Math.round(size * 0.6)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
        <line x1="14" y1="4" x2="10" y2="20" />
      </svg>
    </div>
  );
}
