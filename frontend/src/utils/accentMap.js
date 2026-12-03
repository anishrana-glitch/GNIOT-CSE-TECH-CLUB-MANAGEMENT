export const ACCENT_TOKENS = {
  orange: {
    color: 'var(--orange)',
    soft: 'var(--orange-soft)',
    gradient: 'linear-gradient(135deg, #FF6B00, #FF3D71)',
    shadow: 'var(--glow-orange)',
  },
  cyan: {
    color: 'var(--cyan)',
    soft: 'var(--cyan-soft)',
    gradient: 'linear-gradient(135deg, #06B6D4, #3B82F6)',
    shadow: 'var(--glow-cyan)',
  },
  violet: {
    color: 'var(--violet)',
    soft: 'var(--violet-soft)',
    gradient: 'linear-gradient(135deg, #8B5CF6, #EC4899)',
    shadow: 'var(--glow-violet)',
  },
  emerald: {
    color: 'var(--emerald)',
    soft: 'var(--emerald-soft)',
    gradient: 'linear-gradient(135deg, #10B981, #06B6D4)',
    shadow: '0 0 24px rgba(16, 185, 129, 0.25)',
  },
  gold: {
    color: 'var(--gold)',
    soft: 'var(--gold-soft)',
    gradient: 'linear-gradient(135deg, #FFB800, #FF6B00)',
    shadow: '0 0 24px rgba(255, 184, 0, 0.25)',
  },
  pink: {
    color: 'var(--pink)',
    soft: 'var(--pink-soft)',
    gradient: 'linear-gradient(135deg, #EC4899, #8B5CF6)',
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
