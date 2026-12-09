// Content for the landing page (ported from the standalone landing prototype).

export const MONTHLY_EVENTS = [
  {
    month: 'JAN', title: 'AI & Prompt Systems Sprint', date: 'Jan 18', venue: 'CSE Lab 2', track: 'Artificial Intelligence',
    summary: 'Hands-on evening lab building local RAG pipelines, evaluation scripts, and clean web interfaces.',
    details: 'Teams pair up to prototype practical AI tools, test prompt reliability, and demo working builds in under three hours.',
  },
  {
    month: 'FEB', title: 'Full-Stack API Jam', date: 'Feb 15', venue: 'Seminar Hall B', track: 'Web & Backend',
    summary: 'Fast-paced architecture workshop covering REST/GraphQL design, auth flows, and database indexing.',
    details: 'Participants design resilient backend services with clear schema validation, rate limiting, and live deployment checks.',
  },
  {
    month: 'MAR', title: 'CodeCraft Hackathon', date: 'Mar 22–23', venue: 'Innovation Hub', track: '24-Hour Build',
    summary: 'Flagship 24-hour student hackathon focused on campus utilities, developer tools, and civic tech.',
    details: 'Cross-track squads ideate, code, and pitch functional prototypes to faculty mentors and senior alumni engineers.',
  },
  {
    month: 'APR', title: 'Open Source Contribution Day', date: 'Apr 12', venue: 'CSE Lab 1', track: 'Open Source',
    summary: 'Guided pull-request session tackling real issues, documentation improvements, and Git workflows.',
    details: 'Members learn clean branching, code reviews, and issue triage while contributing to starter and community repositories.',
  },
  {
    month: 'MAY', title: 'Cloud & Linux CLI Clinic', date: 'May 10', venue: 'Systems Lab', track: 'DevOps & Systems',
    summary: 'Practical session on shell automation, containers, reverse proxies, and self-hosted deployments.',
    details: 'Focuses on terminal fluency, debugging logs, and packaging services cleanly for repeatable environments.',
  },
  {
    month: 'JUN', title: 'Demo Day & Summer Showcase', date: 'Jun 14', venue: 'Auditorium', track: 'Project Showcase',
    summary: 'End-of-semester exhibition spotlighting top student projects, portfolios, and summer build plans.',
    details: 'Every active squad presents live walkthroughs, technical trade-offs, and roadmap goals for the upcoming term.',
  },
];

// Official 2026–27 roster (name, designation) — no other details are published.
export const TEAMS = [
  {
    id: 'leadership', name: 'Club Leadership', short: 'Leadership', members: [
      ['Aarish', 'President'], ['Divyanshu Shekhar', 'Vice-President'], ['Shoury Verma', 'General Secretary'],
      ['Kanishka Gautam', 'Joint Secretary'], ['Ayush Pandey', 'Treasurer'],
    ],
  },
  {
    id: 'technical', name: 'Technical Team', short: 'Technical', members: [
      ['Anish Rana', 'Team Lead'], ['Shivang Mahi', 'Co-Lead'], ['Rounak Kumar Choudhary', 'Member'],
      ['Debmalya Chanda', 'Member'], ['Rajat Negi', 'Member'],
    ],
  },
  {
    id: 'events-ops', name: 'Events & Operations Team', short: 'Events & Ops', members: [
      ['Manshi', 'Team Lead'], ['Lovekush Kumar', 'Co-Lead'], ['Devashish Pandey', 'Member'],
      ['Sonam Kumari', 'Member'], ['Pushkar Kumar', 'Member'],
    ],
  },
  {
    id: 'growth', name: 'Growth & Marketing Team', short: 'Growth & Marketing', members: [
      ['Shrish Kushwaha', 'Team Lead'], ['Prashant Kumar', 'Co-Lead'], ['Ajit K Ray', 'Member'],
      ['Miradul Sahu', 'Member'], ['Agam Katiyar', 'Member'],
    ],
  },
];

export const SESSION = '2026–27';

export const CLUB_HISTORY = [
  { year: '2021', title: 'Founding Study Circle', desc: 'Started as a small peer coding group inside CSE focused on algorithms, Git basics, and weekly problem solving.' },
  { year: '2022', title: 'First Campus Hackathon', desc: 'Expanded into structured team builds where student squads shipped working web and utility prototypes in 24 hours.' },
  { year: '2023', title: 'Specialized Track Leads', desc: 'Introduced dedicated student leads across AI/ML, full-stack development, and open-source mentorship.' },
  { year: '2024', title: 'Monthly Build & Demo Rhythm', desc: 'Established a steady calendar of monthly workshops, code clinics, and live project demo days.' },
  { year: '2026', title: '2026–27 Core Team', desc: 'A 20-member core team across leadership, technical, events & operations, and growth & marketing takes charge.' },
];

export const MEMBERS = TEAMS.flatMap((t, ti) =>
  t.members.map(([name, role]) => ({ name, role, team: t.name, teamId: t.id, teamIdx: ti }))
);

export const NAV_ITEMS = [
  { id: 'hero', label: 'Home' },
  { id: 'events', label: 'Events' },
  { id: 'members', label: 'Members' },
  { id: 'history', label: 'History' },
];

// Sections tracked for the active nav link; intro/what/why highlight "Home".
export const SECTION_IDS = ['hero', 'intro', 'what', 'why', 'events', 'members', 'history', 'about'];
export const HOME_GROUP = ['hero', 'intro', 'what', 'why'];

export const pad2 = (n) => String(n).padStart(2, '0');

export const initials = (name) => {
  const p = name.trim().split(/\s+/);
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

// Prefix class names with "nl-" (see landing.css). Falsy entries are skipped.
export const cx = (...names) =>
  names
    .filter(Boolean)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => `nl-${n}`)
    .join(' ');
