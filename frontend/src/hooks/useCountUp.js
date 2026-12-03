import { useEffect, useState } from 'react';

export function useCountUp(target, duration = 850) {
  const num = Number(target) || 0;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [value, setValue] = useState(() => (prefersReduced ? num : 0));

  useEffect(() => {
    if (prefersReduced || num === 0) return;

    let rafId;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(num * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [num, duration, prefersReduced]);

  return prefersReduced || num === 0 ? num : value;
}
