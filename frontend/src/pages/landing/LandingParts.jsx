import { useEffect, useRef, useState } from 'react';
import { cx } from './landingData';

/* Inline icons (same paths as the prototype). */
export function ChevronLeft() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRight() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function BrandEmblem() {
  return (
    <svg width="26" height="26" viewBox="0 0 36 36" fill="none">
      <path
        d="M18 4L20.4 7.8L24.8 6.9L25.6 11.3L29.9 12.6L28.5 16.9L31.6 20.1L28.3 23.1L29.1 27.5L24.7 28.2L22.9 32.3L18.8 30.5L15.2 33.1L12.7 29.4L8.3 30.1L7.6 25.7L3.4 24.2L5 19.9L2.2 16.5L5.7 13.7L5.1 9.3L9.5 8.8L11.5 4.8L15.5 6.8L18 4Z"
        stroke="var(--text)" strokeWidth="2.2" strokeLinejoin="round"
      />
      <path
        d="M14.5 14L11 18L14.5 22M21.5 14L25 18L21.5 22"
        stroke="var(--orange)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

/* Fades its content in the first time it scrolls into view. */
export function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (shown || !ref.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Tag ref={ref} className={`${className} ${cx('reveal', shown && 'in')}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}

/* Shared modal: Escape / outside click to close, focus trap, focus restore, body scroll lock. */
export function Modal({ open, onClose, labelledBy, tag, closeLabel = 'Close dialog', cardStyle, children }) {
  const cardRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const card = cardRef.current;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (card.querySelector('[data-autofocus]') || card.querySelector('button, input'))?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const f = [...card.querySelectorAll('button:not([disabled]), input, [href]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && document.contains(prevFocus)) prevFocus.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className={cx('modal-backdrop', 'is-open')}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cx('modal-card')} style={cardStyle} ref={cardRef}>
        <div className={cx('modal-top')}>
          <span className={cx('modal-tag')}>{tag}</span>
          <button type="button" className={cx('modal-close')} onClick={onClose} aria-label={closeLabel} data-autofocus>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
