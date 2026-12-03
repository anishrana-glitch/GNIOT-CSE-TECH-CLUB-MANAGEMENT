import { useCountUp } from '../../hooks/useCountUp';

export function AnimatedCounter({ value, padZero = false, suffix = '' }) {
  const current = useCountUp(value);
  const formatted = padZero ? String(current).padStart(2, '0') : String(current);
  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
