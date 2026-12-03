import { getAccentByKey } from '../../utils/accentMap';

export function StatusBadge({ label, accent = 'cyan', pulse = false, className = '' }) {
  const token = getAccentByKey(accent);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide ${className}`}
      style={{
        backgroundColor: token.soft,
        color: token.color,
        border: `1px solid ${token.color}33`,
      }}
    >
      {pulse && <span className="live-beacon" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
