export const ACCENT_TOKENS = {
  orange: {
    color: 'var(--orange)',
    soft: 'var(--orange-soft)',
    gradient: 'var(--grad-orange)',
    shadow: 'var(--glow-orange)',
  },
  cyan: {
    color: 'var(--cyan)',
    soft: 'var(--cyan-soft)',
    gradient: 'var(--grad-cyan)',
    shadow: 'var(--glow-cyan)',
  },
  violet: {
    color: 'var(--violet)',
    soft: 'var(--violet-soft)',
    gradient: 'var(--grad-violet)',
    shadow: 'var(--glow-violet)',
  },
  emerald: {
    color: 'var(--emerald)',
    soft: 'var(--emerald-soft)',
    gradient: 'var(--grad-emerald)',
    shadow: '0 0 24px rgba(16, 185, 129, 0.25)',
  },
  gold: {
    color: 'var(--gold)',
    soft: 'var(--gold-soft)',
    gradient: 'var(--grad-gold)',
    shadow: '0 0 24px rgba(255, 184, 0, 0.25)',
  },
  pink: {
    color: 'var(--pink)',
    soft: 'var(--pink-soft)',
    gradient: 'var(--grad-pink)',
    shadow: '0 0 24px rgba(236, 72, 153, 0.25)',
  },
};

export function getCategoryAccent(category) {
  switch (category) {
    case 'Systems':
      return ACCENT_TOKENS.orange;
    case 'Web/3D':
      return ACCENT_TOKENS.cyan;
    case 'AI/ML':
      return ACCENT_TOKENS.violet;
    case 'Security':
      return ACCENT_TOKENS.pink;
    case 'Hardware':
    case 'Cloud':
      return ACCENT_TOKENS.emerald;
    default:
      return ACCENT_TOKENS.gold;
  }
}

export function getAccentByKey(key) {
  return ACCENT_TOKENS[key] || ACCENT_TOKENS.orange;
}
