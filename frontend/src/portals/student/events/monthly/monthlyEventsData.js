// Monthly Events data + helpers, ported from "GNIOT CSE Tech Club – Monthly Events.html".

export const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* Real club events (Jan–Jun 2027) from the club site; `sample: true` entries are placeholders
   so filters, groups and multi-month logic are visible. Add `registrationUrl`, `price`,
   `startTime`, `endTime` or `image` to an event when known. */
export const EVENTS = [
  { id: 'ai', title: 'AI & Prompt Systems Sprint', cat: 'Technology', track: 'Artificial Intelligence', venue: 'CSE Lab 2', start: '2027-01-18', end: '2027-01-18',
    summary: 'Hands-on evening lab building local RAG pipelines, evaluation scripts, and clean web interfaces.', details: 'Teams pair up to prototype practical AI tools, test prompt reliability, and demo working builds in under three hours.' },
  { id: 'api', title: 'Full-Stack API Jam', cat: 'Workshops', track: 'Web & Backend', venue: 'Seminar Hall B', start: '2027-02-15', end: '2027-02-15',
    summary: 'Fast-paced architecture workshop covering REST/GraphQL design, auth flows, and database indexing.', details: 'Participants design resilient backend services with clear schema validation, rate limiting, and live deployment checks.' },
  { id: 'cc', title: 'CodeCraft Hackathon', cat: 'Hackathons', track: '24-Hour Build', venue: 'Innovation Hub', start: '2027-03-22', end: '2027-03-23',
    summary: 'Flagship 24-hour student hackathon focused on campus utilities, developer tools, and civic tech.', details: 'Cross-track squads ideate, code, and pitch functional prototypes to faculty mentors and senior alumni engineers.' },
  { id: 'oss', title: 'Open Source Contribution Day', cat: 'Workshops', track: 'Open Source', venue: 'CSE Lab 1', start: '2027-04-12', end: '2027-04-12',
    summary: 'Guided pull-request session tackling real issues, documentation improvements, and Git workflows.', details: 'Members learn clean branching, code reviews, and issue triage while contributing to starter and community repositories.' },
  { id: 'cloud', title: 'Cloud & Linux CLI Clinic', cat: 'Workshops', track: 'DevOps & Systems', venue: 'Systems Lab', start: '2027-05-10', end: '2027-05-10',
    summary: 'Practical session on shell automation, containers, reverse proxies, and self-hosted deployments.', details: 'Focuses on terminal fluency, debugging logs, and packaging services cleanly for repeatable environments.' },
  { id: 'demo', title: 'Demo Day & Summer Showcase', cat: 'Showcase', track: 'Project Showcase', venue: 'Auditorium', start: '2027-06-14', end: '2027-06-14',
    summary: 'End-of-semester exhibition spotlighting top student projects, portfolios, and summer build plans.', details: 'Every active squad presents live walkthroughs, technical trade-offs, and roadmap goals for the upcoming term.' },
  { id: 's1', sample: true, title: 'Campus Quest (sample)', cat: 'Competitions', track: 'Competition', venue: 'Campus-wide', start: '2027-01-25', end: '2027-02-08',
    summary: 'Sample entry spanning two months. Replace with the real event.', details: 'Sample entry. Multi-month events appear in every month they touch.' },
  { id: 's2', sample: true, title: 'Git & GitHub Basics (sample)', cat: 'Workshops', track: 'Open Source', venue: 'CSE Lab 1', start: '2027-01-09', end: '2027-01-09',
    summary: 'Sample entry. Replace with the real event.', details: 'Sample entry for the directory.' },
  { id: 's3', sample: true, title: 'Tech Talks Evening (sample)', cat: 'Technology', track: 'Talks', venue: 'Seminar Hall A', start: '2027-02-22', end: '2027-02-22',
    summary: 'Sample entry. Replace with the real event.', details: 'Sample entry for the directory.' },
];
const FLAG = { '2027-01': 'ai', '2027-02': 'api', '2027-03': 'cc', '2027-04': 'oss', '2027-05': 'cloud', '2027-06': 'demo' };

/* ---------- date + status logic ---------- */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const D = (s) => new Date(`${s}T00:00:00`);
const E = (s) => new Date(`${s}T23:59:59`);
export const status = (e) => {
  const n = new Date();
  return n < D(e.start) ? 'upcoming' : n > E(e.end) ? 'completed' : 'ongoing';
};
export const mkey = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;
const inMonth = (e, k) => {
  const [y, m] = k.split('-').map(Number);
  return D(e.start) <= new Date(y, m, 0, 23, 59, 59) && E(e.end) >= new Date(y, m - 1, 1);
};

/** Every month from the earliest to the latest event, as "YYYY-MM" keys. */
export const MK = (() => {
  const stamps = EVENTS.flatMap((e) => [D(e.start), D(e.end)]);
  const lo = new Date(Math.min(...stamps));
  const hi = new Date(Math.max(...stamps));
  const out = [];
  for (let y = lo.getFullYear(), m = lo.getMonth(); y < hi.getFullYear() || (y === hi.getFullYear() && m <= hi.getMonth());) {
    out.push(mkey(y, m));
    if (++m > 11) {
      m = 0;
      y++;
    }
  }
  return out;
})();
export const N = MK.length;

export const monthEvents = (k) => EVENTS.filter((e) => inMonth(e, k));
export const flagship = (k) => {
  const L = monthEvents(k);
  return (
    L.find((e) => e.id === FLAG[k]) ||
    L.find((e) => status(e) === 'ongoing') ||
    L.filter((e) => status(e) === 'upcoming').sort((a, b) => D(a.start) - D(b.start))[0] ||
    L[0]
  );
};
export const labelOf = (k) => {
  const [y, m] = k.split('-').map(Number);
  return { short: `${MON[m - 1]} ${y}`, long: `${MONTH[m - 1]} ${y}`, upper: `${MONTH[m - 1].toUpperCase()} ${y}`, mon: MON[m - 1], month: MONTH[m - 1] };
};
export const fmt = (s) => {
  const d = D(s);
  return `${MON[d.getMonth()][0]}${MON[d.getMonth()].slice(1).toLowerCase()} ${d.getDate()}, ${d.getFullYear()}`;
};
export const range = (e) => (e.start === e.end ? fmt(e.start) : `${fmt(e.start)} – ${fmt(e.end)}`);

/** First month from today onwards that has a featured event (else the last month). */
export const startIndex = () => {
  const now = new Date();
  const nowKey = mkey(now.getFullYear(), now.getMonth());
  const i = MK.findIndex((k) => k >= nowKey && flagship(k));
  return i < 0 ? N - 1 : i;
};

export const STATUS_TXT = { ongoing: 'ONGOING', upcoming: 'UPCOMING', completed: 'COMPLETED' };
export const ACTION = { ongoing: 'CHECK IN', upcoming: 'REGISTER NOW', completed: 'VIEW ARCHIVE' };
export const DONE_TXT = { ongoing: 'CHECKED IN ✓', upcoming: 'REGISTERED ✓', completed: 'ARCHIVE OPENED' };

/* ---------- generated cover art (no remote images). Set `image` on an event to use a photo. ---------- */
const MOTIF = {
  ai: (k, a, i) => {
    const L = [[-90, [-60, 0, 60]], [0, [-90, -30, 30, 90]], [90, [-30, 30]]];
    let o = '';
    for (let n = 0; n < 2; n++) for (const y1 of L[n][1]) for (const y2 of L[n + 1][1]) o += `<line x1="${L[n][0]}" y1="${y1}" x2="${L[n + 1][0]}" y2="${y2}" stroke="${i}" stroke-width="2.5" opacity=".35"/>`;
    L.forEach(([x, ys]) => ys.forEach((y) => { o += `<circle cx="${x}" cy="${y}" r="15" fill="${a}" stroke="${i}" stroke-width="4"/>`; }));
    return `${o}<circle cx="0" cy="-30" r="24" fill="${i}"/><circle cx="0" cy="-30" r="9" fill="${a}"/>`;
  },
  api: (k, a, i) => [-95, -35, 25].map((y) => `<rect x="-85" y="${y}" width="170" height="46" rx="10" fill="${i}"/><circle cx="-60" cy="${y + 23}" r="7" fill="${a}"/><rect x="-40" y="${y + 17}" width="${70 + (y % 40)}" height="12" rx="6" fill="${a}" opacity=".55"/>`).join('') + `<text y="112" text-anchor="middle" font-family="Space Grotesk,Inter,sans-serif" font-weight="700" font-size="58" fill="${i}">{ }</text>`,
  cc: (k, a, i) => `<rect x="-100" y="-90" width="200" height="150" rx="14" fill="${i}"/><circle cx="-80" cy="-72" r="5" fill="${a}"/><circle cx="-64" cy="-72" r="5" fill="${a}" opacity=".6"/><circle cx="-48" cy="-72" r="5" fill="${a}" opacity=".3"/>` + [[-80, 150], [-60, 100], [-60, 130], [-40, 70], [-20, 160]].map(([y, w], n) => `<rect x="${n % 2 ? -76 : -88}" y="${y + 8}" width="${w * 0.8}" height="10" rx="5" fill="${n % 2 ? a : k}" opacity=".85"/>`).join('') + `<circle cx="62" cy="62" r="42" fill="${k}" stroke="${i}" stroke-width="5"/><circle cx="62" cy="62" r="30" fill="none" stroke="${a}" stroke-width="10" stroke-dasharray="140 200" transform="rotate(-90 62 62)"/><text x="62" y="69" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="20" fill="${i}">24h</text>`,
  oss: (k, a, i) => `<path d="M-40 -100V105" stroke="${i}" stroke-width="7" fill="none"/><path d="M-40 -55C45 -55 45 -15 45 20S45 70 -40 70" stroke="${a}" stroke-width="7" fill="none"/>` + [-100, -55, 70, 105].map((y) => `<circle cx="-40" cy="${y}" r="14" fill="${k}" stroke="${i}" stroke-width="6"/>`).join('') + `<circle cx="45" cy="20" r="18" fill="${a}" stroke="${i}" stroke-width="6"/><text x="45" y="26" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="16" fill="${i}">PR</text>`,
  cloud: (k, a, i) => `<circle cx="-50" cy="-40" r="40" fill="${i}"/><circle cx="5" cy="-62" r="50" fill="${i}"/><circle cx="58" cy="-34" r="38" fill="${i}"/><rect x="-92" y="-40" width="184" height="52" rx="26" fill="${i}"/><rect x="-72" y="8" width="144" height="92" rx="12" fill="${k}" stroke="${i}" stroke-width="6"/><text x="-54" y="52" font-family="JetBrains Mono,monospace" font-weight="700" font-size="26" fill="${a}">$ _</text><rect x="-54" y="68" width="90" height="9" rx="4.5" fill="${i}" opacity=".35"/>`,
  demo: (k, a, i) => `<polygon points="0,-110 -105,100 105,100" fill="${a}" opacity=".28"/><rect x="-65" y="45" width="130" height="58" rx="8" fill="${i}"/><text y="26" text-anchor="middle" font-size="86" fill="${i}">★</text><rect x="-95" y="-70" width="46" height="30" rx="5" fill="${i}" opacity=".85"/><rect x="49" y="-70" width="46" height="30" rx="5" fill="${i}" opacity=".85"/>`,
  s1: (k, a, i) => `<path d="M-90 90C-40 20 30 110 85 30" stroke="${i}" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round" fill="none"/><path d="M0 70C-52 8-50-70 0-70S52 8 0 70Z" fill="${i}"/><circle cx="0" cy="-34" r="19" fill="${a}"/>`,
  s3: (k, a, i) => `<rect x="-26" y="-100" width="52" height="96" rx="26" fill="${i}"/><path d="M-52 -34C-52 28 52 28 52 -34M0 24V82M-34 84H34" stroke="${i}" stroke-width="8" stroke-linecap="round" fill="none"/><rect x="-100" y="-20" width="38" height="24" rx="8" fill="${a}"/><rect x="62" y="-52" width="38" height="24" rx="8" fill="${a}"/>`,
};
MOTIF.s2 = MOTIF.oss;
const PAL = { ai: 0, api: 1, cc: 3, oss: 4, cloud: 2, demo: 1, s1: 3, s2: 4, s3: 0 };
const PALETTES = [
  ['#F3E4D0', '#D65E00', '#181614'],
  ['#181614', '#FFB000', '#FF7A00'],
  ['#EFE3CF', '#B57B00', '#2B2118'],
  ['#D65E00', '#FFB000', '#181614'],
  ['#F7F1E6', '#FF7A00', '#181614'],
];
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const artCache = new Map();

/** Cover image for an event: its `image`, else a generated SVG data URI (cached). */
export function art(e, wide = false) {
  if (e.image) return e.image;
  const key = `${e.id}|${wide}`;
  if (artCache.has(key)) return artCache.get(key);
  const [bg, ac, ink] = PALETTES[PAL[e.id] ?? hash(e.id) % 5];
  const W = wide ? 600 : 300;
  const m = (MOTIF[e.id] || MOTIF.s1)(bg, ac, ink);
  const k = wide ? 1.2 : 1;
  const dots = Array.from({ length: 24 }, (_, n) => `<circle cx="${20 + ((n % 6) * (W - 40)) / 5}" cy="${24 + Math.floor(n / 6) * 14}" r="2" fill="${ink}" opacity=".25"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 400" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="400" fill="${bg}"/><circle cx="${W / 2}" cy="175" r="${wide ? 150 : 128}" fill="${ac}" opacity=".9"/><path d="M0 330Q${W / 2} 280 ${W} 325V400H0Z" fill="${ink}" opacity=".14"/>${dots}<g transform="translate(${W / 2} 190) scale(${k})">${m}</g></svg>`;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  artCache.set(key, uri);
  return uri;
}

/* ---------- soft sound effects (on by default, remembered in localStorage) ---------- */
let audioCtx = null;
let soundOn = (() => {
  try {
    return localStorage.getItem('gniotSfx') !== 'off';
  } catch {
    return true;
  }
})();
export const isSoundOn = () => soundOn;
export const setSoundOn = (on) => {
  soundOn = on;
  try {
    localStorage.setItem('gniotSfx', on ? 'on' : 'off');
  } catch {
    // storage unavailable: setting just won't persist
  }
};
function tone(f, d = 0.09, v = 0.03, f2, type = 'sine', at = 0) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime + at;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + d + 0.03);
  } catch {
    // audio unavailable
  }
}
export const sfx = {
  tick: () => tone(640, 0.08, 0.026, 900),
  chip: () => tone(480, 0.06, 0.02, 560),
  open: () => {
    tone(200, 0.35, 0.04, 520, 'triangle');
    tone(780, 0.2, 0.015, 0, 'sine', 0.08);
  },
  ok: () => {
    tone(523, 0.14, 0.03);
    tone(784, 0.2, 0.03, 0, 'sine', 0.09);
  },
};

/* ---------- register / check-in state (frontend only, remembered in localStorage) ---------- */
const ACTED_KEY = 'gniot_monthly_event_actions';
export const loadActed = () => {
  try {
    return JSON.parse(localStorage.getItem(ACTED_KEY)) || {};
  } catch {
    return {};
  }
};
export const saveActed = (acted) => {
  try {
    localStorage.setItem(ACTED_KEY, JSON.stringify(acted));
  } catch {
    // storage unavailable
  }
};

export const MONTH_STORE_KEY = 'gniotMonth';
