import React, { useState, useEffect, useRef } from 'react';

/* ============================================================================
   GNIOT TECH CLUB - PUBLIC LANDING PAGE
   Design System: Light (default) & Dark themes via CSS custom properties
   Typography: Hanken Grotesk (UI/Headings) + JetBrains Mono (Labels/Dates/IDs)
   ============================================================================ */

const GLOBAL_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

  :root,
  [data-theme="light"] {
    --bg: #F6F4EF;
    --surface: #FFFFFF;
    --surface-alt: #EFECE5;
    --text: #151311;
    --muted: #615B52;
    --border: #E2DDD3;
    --border-strong: #CCC5B8;
    --gold: #B07400;
    --gold-soft: rgba(176, 116, 0, 0.08);
    --orange: #D95F00;
    --orange-hover: #BA5100;
    --wire: rgba(21, 19, 17, 0.08);
    --wire-strong: rgba(21, 19, 17, 0.16);
    color-scheme: light;
  }

  [data-theme="dark"] {
    --bg: #000000;
    --surface: #0E0B08;
    --surface-alt: #17100A;
    --text: #F3EDE4;
    --muted: rgba(243, 237, 228, 0.62);
    --border: rgba(255, 255, 255, 0.14);
    --border-strong: rgba(255, 255, 255, 0.24);
    --gold: #FFB000;
    --gold-soft: rgba(255, 176, 0, 0.10);
    --orange: #FF7A00;
    --orange-hover: #E06B00;
    --wire: rgba(255, 255, 255, 0.07);
    --wire-strong: rgba(255, 255, 255, 0.16);
    color-scheme: dark;
  }

  * {
    box-sizing: border-box;
  }

  html {
    scroll-behavior: smooth;
    background-color: var(--bg);
    color: var(--text);
    font-family: 'Hanken Grotesk', system-ui, -apple-system, sans-serif;
  }

  body {
    margin: 0;
    background-color: var(--bg);
    color: var(--text);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    transition: background-color 180ms ease, color 180ms ease;
  }

  .font-sans-ui {
    font-family: 'Hanken Grotesk', system-ui, -apple-system, sans-serif;
  }

  .font-mono-tech {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  /* Accessible focus state */
  button:focus-visible,
  a:focus-visible,
  input:focus-visible,
  select:focus-visible,
  textarea:focus-visible {
    outline: 2px solid var(--gold);
    outline-offset: 2px;
  }

  /* Layout container: 1200px max width, 24px desktop / 16px mobile padding */
  .gtc-container {
    width: 100%;
    max-width: 1200px;
    margin-left: auto;
    margin-right: auto;
    padding-left: 24px;
    padding-right: 24px;
  }

  .gtc-section {
    padding-top: 96px;
    padding-bottom: 96px;
  }

  @media (max-width: 860px) {
    .gtc-container {
      padding-left: 16px;
      padding-right: 16px;
    }

    .gtc-section {
      padding-top: 56px;
      padding-bottom: 56px;
    }
  }

  /* Buttons: 5px radius, flat, zero pill shapes */
  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background-color: var(--orange);
    color: #FFFFFF;
    border: 1px solid var(--orange);
    border-radius: 5px;
    padding: 12px 22px;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
    cursor: pointer;
    text-decoration: none;
    transition: background-color 150ms ease, border-color 150ms ease;
  }

  .btn-primary:hover {
    background-color: var(--orange-hover);
    border-color: var(--orange-hover);
  }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background-color: transparent;
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 12px 20px;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.2;
    cursor: pointer;
    text-decoration: none;
    transition: background-color 150ms ease, border-color 150ms ease;
  }

  .btn-secondary:hover {
    background-color: var(--surface-alt);
    border-color: var(--border-strong);
  }

  /* Gentle scroll reveal */
  .reveal-block {
    opacity: 0;
    transform: translateY(14px);
    transition: opacity 380ms ease-out, transform 380ms ease-out;
  }

  .reveal-block.is-visible {
    opacity: 1;
    transform: translateY(0);
  }

  @media (prefers-reduced-motion: reduce) {
    html {
      scroll-behavior: auto;
    }
    .reveal-block {
      opacity: 1;
      transform: none;
      transition: none;
    }
  }

  /* Responsive grid helpers aligned to 860px breakpoint */
  .activities-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
  }

  .timeline-strip {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    border-top: 1px solid var(--border);
    border-left: 1px solid var(--border);
  }

  .footer-grid {
    display: grid;
    grid-template-columns: 1.5fr 1fr 1fr;
    gap: 40px;
  }

  @media (max-width: 1024px) {
    .timeline-strip {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }

  @media (max-width: 860px) {
    .activities-grid {
      grid-template-columns: 1fr;
      gap: 16px;
    }

    .timeline-strip {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .footer-grid {
      grid-template-columns: 1fr;
      gap: 32px;
    }
  }

  @media (max-width: 480px) {
    .timeline-strip {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
`;

/* ============================================================================
   DATA DEFINITIONS
   ============================================================================ */

const ACTIVITIES = [
  {
    index: '01',
    title: 'Events and hackathons',
    description:
      'Campus coding sprints, Linux and systems hackathons, and problem-solving competitions held across the semester.'
  },
  {
    index: '02',
    title: 'Technical workshops',
    description:
      'Hands-on sessions covering web architecture, systems programming, applied AI/ML, and version control led by senior members and guests.'
  },
  {
    index: '03',
    title: 'Student projects',
    description:
      'Collaborative engineering builds, internal campus tools, and open-source repositories maintained by club teams.'
  },
  {
    index: '04',
    title: 'Certificates and recognition',
    description:
      'Verifiable participation certificates, digital event passes, and member records managed directly through the Student Portal.'
  }
];

const TIMELINE_2027 = [
  {
    code: 'JAN',
    month: 'January 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'General Track',
    status: 'Sample Schedule',
    venue: 'Campus Labs, GNIOT',
    note: 'Spring semester onboarding and track proposals. Specific dates will be posted once venues confirm.'
  },
  {
    code: 'FEB',
    month: 'February 2027',
    featured: true,
    title: 'Synthetic Intelligence // 02',
    category: 'Workshop & Demo',
    status: 'Sample Schedule',
    venue: 'Seminar Hall B, GNIOT',
    note: 'Hands-on session on local model inference, evaluation workflows, and student project demonstrations.'
  },
  {
    code: 'MAR',
    month: 'March 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'General Track',
    status: 'Sample Schedule',
    venue: 'Block II Lab 304',
    note: 'Mid-semester peer review sessions and repository maintenance clinics.'
  },
  {
    code: 'APR',
    month: 'April 2027',
    featured: true,
    title: 'Systems & Linux Kernel Sprint',
    category: 'Campus Hackathon',
    status: 'Sample Schedule',
    venue: 'Block II Lab 304',
    note: 'Full-day systems engineering sprint covering CLI tooling, process management, and Linux workflows.'
  },
  {
    code: 'MAY',
    month: 'May 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'General Track',
    status: 'Sample Schedule',
    venue: 'Online / Campus',
    note: 'End-of-semester documentation sprint and project archival.'
  },
  {
    code: 'JUN',
    month: 'June 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'Summer Break',
    status: 'Sample Schedule',
    venue: 'Remote / GitHub',
    note: 'Asynchronous open-source contributions and summer reading groups.'
  },
  {
    code: 'JUL',
    month: 'July 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'Summer Break',
    status: 'Sample Schedule',
    venue: 'Remote / GitHub',
    note: 'Preparation for fall workshops and internal portal updates.'
  },
  {
    code: 'AUG',
    month: 'August 2027',
    featured: true,
    title: 'Web & Open Source Build Week',
    category: 'Project Track',
    status: 'Sample Schedule',
    venue: 'Seminar Hall B, GNIOT',
    note: 'One-week collaborative build focused on frontend architecture, accessibility, and public pull requests.'
  },
  {
    code: 'SEP',
    month: 'September 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'General Track',
    status: 'Sample Schedule',
    venue: 'Block II Lab 304',
    note: 'First-year member orientation and Git/Linux fundamentals.'
  },
  {
    code: 'OCT',
    month: 'October 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'General Track',
    status: 'Sample Schedule',
    venue: 'Seminar Hall B, GNIOT',
    note: 'Pre-hackathon architecture clinics and team formation.'
  },
  {
    code: 'NOV',
    month: 'November 2027',
    featured: true,
    title: 'Annual GNIOT Tech Hackathon',
    category: 'Flagship Event',
    status: 'Sample Schedule',
    venue: 'Main Auditorium, GNIOT',
    note: 'Campus-wide engineering hackathon with live demos, technical judging, and verifiable certificates.'
  },
  {
    code: 'DEC',
    month: 'December 2027',
    featured: false,
    title: 'Open Track / TBA',
    category: 'Year Review',
    status: 'Sample Schedule',
    venue: 'Campus Labs, GNIOT',
    note: 'Annual archive release, certificate verification, and 2028 planning.'
  }
];

const INFO_CONTENT = {
  about: {
    tag: 'ABOUT THE CLUB',
    title: 'GNIOT Tech Club',
    body: [
      'GNIOT Tech Club is a student-run engineering community at Greater Noida Institute of Technology. Members collaborate on software systems, web applications, hardware clinics, and open-source repositories.',
      'Once registered, members receive access to the Student Portal to enroll in workshops, generate QR event passes, and download verified participation certificates.'
    ]
  },
  contact: {
    tag: 'CONTACT',
    title: 'Reach the organizing team',
    body: [
      'Campus Office: Block II, Lab 304, Greater Noida Institute of Technology, Knowledge Park II, Greater Noida, Uttar Pradesh.',
      'General Inquiries (Sample): techclub@gniot.net.in',
      'Core Team Desk Hours: Monday to Friday, 03:30 PM to 05:00 PM during active semesters.'
    ]
  },
  faq: {
    tag: 'FAQ',
    title: 'Frequently asked questions',
    items: [
      {
        q: 'Who can join the GNIOT Tech Club?',
        a: 'Any undergraduate student enrolled at GNIOT across CSE, IT, ECE, Mechanical, or other branches can apply.'
      },
      {
        q: 'Do I need prior coding experience?',
        a: 'No. Introductory tracks cover Git, Linux, and web fundamentals at the start of each semester.'
      },
      {
        q: 'How do I access the Student Portal?',
        a: 'After your membership request is approved, use your College Roll Number and Member ID via the Login button in the header.'
      }
    ]
  },
  suggestions: {
    tag: 'SUGGESTIONS',
    title: 'Propose a workshop or track',
    isForm: true
  }
};

/* ============================================================================
   CRISP 1.5PX STROKE INLINE SVG ICONS
   ============================================================================ */

const IconSun = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

const IconMoon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const IconArrowRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const IconArrowUpRight = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <path d="M7 17L17 7M9 7h8v8" />
  </svg>
);

const IconClose = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const IconCheck = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/* ============================================================================
   SCROLL REVEAL WRAPPER (RESPECTS PREFERS-REDUCED-MOTION)
   ============================================================================ */

function Reveal({ children, className = '' }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal-block ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

/* ============================================================================
   COMPONENT 1: HEADER (MINIMAL TOP NAVIGATION)
   ============================================================================ */

function Header({ theme, onToggleTheme, onOpenLogin }) {
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        backgroundColor: 'var(--bg)',
        borderBottom: '1px solid var(--border)'
      }}
    >
      <div
        className="gtc-container"
        style={{
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}
      >
        <a
          href="#top"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            textDecoration: 'none',
            color: 'var(--text)'
          }}
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              backgroundColor: 'var(--gold)',
              display: 'inline-block',
              flexShrink: 0
            }}
            aria-hidden="true"
          />
          <span style={{ fontWeight: 700, fontSize: '15px', letterSpacing: '-0.01em' }}>
            GNIOT TECH CLUB
          </span>
          <span
            className="font-mono-tech hidden sm:inline-block"
            style={{
              fontSize: '11px',
              color: 'var(--muted)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '2px 7px',
              letterSpacing: '0.06em'
            }}
          >
            GREATER NOIDA
          </span>
        </a>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onOpenLogin}
            className="btn-secondary"
            style={{ padding: '7px 14px', fontSize: '13px' }}
          >
            Login
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            className="btn-secondary"
            style={{ padding: '7px 12px', fontSize: '13px' }}
          >
            {theme === 'light' ? <IconMoon /> : <IconSun />}
            <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/* ============================================================================
   COMPONENT 2: HERO (SECTION 1)
   ============================================================================ */

function Hero({ onOpenJoin }) {
  return (
    <section
      id="top"
      className="gtc-section"
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderBottom: '1px solid var(--border)'
      }}
    >
      {/* Subtle architectural wire-mesh schematic SVG background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 560"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 0
        }}
      >
        <defs>
          <pattern id="gtc-wire-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="var(--wire)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="1200" height="560" fill="url(#gtc-wire-grid)" />
        {/* Architectural coordinate geometry */}
        <circle cx="960" cy="280" r="190" fill="none" stroke="var(--wire-strong)" strokeWidth="1" />
        <circle cx="960" cy="280" r="120" fill="none" stroke="var(--wire)" strokeWidth="1" strokeDasharray="4 6" />
        <line x1="720" y1="280" x2="1180" y2="280" stroke="var(--wire)" strokeWidth="1" />
        <line x1="960" y1="40" x2="960" y2="520" stroke="var(--wire)" strokeWidth="1" />
        {/* Corner crosshair markers */}
        <path d="M 76 64 h 16 M 84 56 v 16" stroke="var(--wire-strong)" strokeWidth="1" />
        <path d="M 1112 64 h 16 M 1120 56 v 16" stroke="var(--wire-strong)" strokeWidth="1" />
        <path d="M 76 496 h 16 M 84 488 v 16" stroke="var(--wire-strong)" strokeWidth="1" />
      </svg>

      <div className="gtc-container" style={{ position: 'relative', zIndex: 1 }}>
        <div style={{ maxWidth: '720px' }}>
          <div
            className="font-mono-tech"
            style={{
              fontSize: '12px',
              letterSpacing: '0.08em',
              color: 'var(--gold)',
              marginBottom: '20px'
            }}
          >
            GNIOT TECH CLUB / GREATER NOIDA
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(36px, 5.2vw, 60px)',
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: '-0.03em',
              color: 'var(--text)'
            }}
          >
            Build real systems with students who ship.
          </h1>

          <p
            style={{
              marginTop: '24px',
              marginBottom: '36px',
              fontSize: 'clamp(16px, 1.5vw, 18px)',
              lineHeight: 1.6,
              color: 'var(--muted)',
              maxWidth: '620px'
            }}
          >
            A student-run technology club at Greater Noida Institute of Technology focused on hackathons, technical workshops, open-source projects, and peer-led engineering.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            <button type="button" onClick={onOpenJoin} className="btn-primary">
              <span>Join the Club</span>
              <IconArrowRight />
            </button>

            <a href="#timeline" className="btn-secondary">
              See the 2027 timeline
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   COMPONENT 3: WHAT THE CLUB DOES (SECTION 2)
   ============================================================================ */

function WhatWeDo() {
  return (
    <section
      id="activities"
      className="gtc-section"
      style={{ borderBottom: '1px solid var(--border)' }}
    >
      <div className="gtc-container">
        <Reveal>
          <div style={{ marginBottom: '40px' }}>
            <div
              className="font-mono-tech"
              style={{
                fontSize: '12px',
                letterSpacing: '0.08em',
                color: 'var(--gold)',
                marginBottom: '12px'
              }}
            >
              01 / ACTIVITIES
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: 'clamp(28px, 3.2vw, 38px)',
                fontWeight: 700,
                letterSpacing: '-0.025em',
                lineHeight: 1.15
              }}
            >
              What the club does
            </h2>
          </div>

          <div className="activities-grid">
            {ACTIVITIES.map((item) => (
              <article
                key={item.index}
                style={{
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '5px',
                  padding: '28px'
                }}
              >
                <div
                  className="font-mono-tech"
                  style={{
                    fontSize: '12px',
                    color: 'var(--gold)',
                    marginBottom: '14px',
                    letterSpacing: '0.06em'
                  }}
                >
                  {item.index}
                </div>
                <h3
                  style={{
                    margin: '0 0 10px 0',
                    fontSize: '19px',
                    fontWeight: 600,
                    letterSpacing: '-0.015em',
                    color: 'var(--text)'
                  }}
                >
                  {item.title}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: '15px',
                    lineHeight: 1.6,
                    color: 'var(--muted)'
                  }}
                >
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ============================================================================
   COMPONENT 4: 2027 TIMELINE TEASER (SECTION 3)
   ============================================================================ */

function TimelineTeaser({ onOpenJoin }) {
  const [selectedCode, setSelectedCode] = useState('FEB');
  const [expandedFull, setExpandedFull] = useState(false);

  const selectedEntry =
    TIMELINE_2027.find((item) => item.code === selectedCode) || TIMELINE_2027[1];

  return (
    <section
      id="timeline"
      className="gtc-section"
      style={{
        backgroundColor: 'var(--surface-alt)',
        borderBottom: '1px solid var(--border)'
      }}
    >
      <div className="gtc-container">
        <Reveal>
          <div style={{ marginBottom: '36px', maxWidth: '640px' }}>
            <div
              className="font-mono-tech"
              style={{
                fontSize: '12px',
                letterSpacing: '0.08em',
                color: 'var(--gold)',
                marginBottom: '12px'
              }}
            >
              02 / 2027 SCHEDULE
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: 'clamp(28px, 3.2vw, 38px)',
                fontWeight: 700,
                letterSpacing: '-0.025em',
                lineHeight: 1.15
              }}
            >
              2027 timeline
            </h2>
            <p
              style={{
                marginTop: '12px',
                marginBottom: 0,
                fontSize: '15px',
                lineHeight: 1.6,
                color: 'var(--muted)'
              }}
            >
              A twelve-month look at planned club tracks. Dates marked as sample entries will update as venues confirm.
            </p>
          </div>

          {/* 12-Month Interactive Strip */}
          <div className="timeline-strip" role="tablist" aria-label="2027 Monthly Schedule">
            {TIMELINE_2027.map((item) => {
              const isSelected = item.code === selectedCode;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCode(item.code)}
                  style={{
                    position: 'relative',
                    backgroundColor: isSelected ? 'var(--surface)' : 'var(--bg)',
                    borderRight: '1px solid var(--border)',
                    borderBottom: '1px solid var(--border)',
                    borderTop: isSelected ? '2px solid var(--gold)' : '2px solid transparent',
                    borderLeft: 'none',
                    padding: '16px 10px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px',
                    minHeight: '76px',
                    transition: 'background-color 150ms ease'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%'
                    }}
                  >
                    <span
                      className="font-mono-tech"
                      style={{
                        fontSize: '12px',
                        fontWeight: isSelected ? 500 : 400,
                        color: isSelected ? 'var(--text)' : 'var(--muted)'
                      }}
                    >
                      {item.code}
                    </span>
                    {item.featured && (
                      <span
                        title="Highlighted track"
                        style={{
                          width: '6px',
                          height: '6px',
                          backgroundColor: 'var(--gold)',
                          display: 'inline-block'
                        }}
                      />
                    )}
                  </div>
                  <span
                    className="font-mono-tech"
                    style={{
                      fontSize: '10px',
                      color: item.featured ? 'var(--gold)' : 'var(--muted)',
                      letterSpacing: '0.04em'
                    }}
                  >
                    {item.featured ? 'KEY' : 'TBA'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Month Detail Strip */}
          <div
            role="tabpanel"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border)',
              borderTop: 'none',
              borderRadius: '0 0 5px 5px',
              padding: '24px'
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                paddingBottom: '14px',
                marginBottom: '14px',
                borderBottom: '1px solid var(--border)'
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <span
                  className="font-mono-tech"
                  style={{
                    fontSize: '12px',
                    color: 'var(--gold)',
                    fontWeight: 500
                  }}
                >
                  {selectedEntry.month.toUpperCase()}
                </span>
                <span style={{ color: 'var(--border-strong)' }}>/</span>
                <span
                  className="font-mono-tech"
                  style={{ fontSize: '12px', color: 'var(--muted)' }}
                >
                  {selectedEntry.category}
                </span>
              </div>

              <span
                className="font-mono-tech"
                style={{
                  fontSize: '11px',
                  color: 'var(--muted)',
                  border: '1px solid var(--border)',
                  borderRadius: '4px',
                  padding: '2px 8px'
                }}
              >
                {selectedEntry.status}
              </span>
            </div>

            <h3
              style={{
                margin: '0 0 8px 0',
                fontSize: '20px',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                color: 'var(--text)'
              }}
            >
              {selectedEntry.title}
            </h3>

            <p
              style={{
                margin: '0 0 12px 0',
                fontSize: '15px',
                lineHeight: 1.55,
                color: 'var(--muted)',
                maxWidth: '760px'
              }}
            >
              {selectedEntry.note}
            </p>

            <div className="font-mono-tech" style={{ fontSize: '12px', color: 'var(--muted)' }}>
              VENUE: <span style={{ color: 'var(--text)' }}>{selectedEntry.venue}</span>
            </div>
          </div>

          {/* Optional Expanded Full-Year List */}
          {expandedFull && (
            <div
              style={{
                marginTop: '20px',
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '5px',
                overflow: 'hidden'
              }}
            >
              <div
                className="font-mono-tech"
                style={{
                  padding: '12px 20px',
                  fontSize: '11px',
                  letterSpacing: '0.06em',
                  color: 'var(--muted)',
                  borderBottom: '1px solid var(--border)',
                  backgroundColor: 'var(--bg)'
                }}
              >
                FULL 2027 SCHEDULE (SAMPLE ENTRIES)
              </div>
              {TIMELINE_2027.map((item, idx) => (
                <div
                  key={item.code}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '14px 20px',
                    borderBottom:
                      idx < TIMELINE_2027.length - 1 ? '1px solid var(--border)' : 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span
                      className="font-mono-tech"
                      style={{
                        fontSize: '12px',
                        width: '36px',
                        color: item.featured ? 'var(--gold)' : 'var(--muted)'
                      }}
                    >
                      {item.code}
                    </span>
                    <span style={{ fontSize: '14px', fontWeight: item.featured ? 600 : 400 }}>
                      {item.title}
                    </span>
                  </div>
                  <div
                    className="font-mono-tech"
                    style={{ fontSize: '12px', color: 'var(--muted)' }}
                  >
                    {item.category} | {item.venue}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Row */}
          <div
            style={{
              marginTop: '28px',
              paddingTop: '24px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px'
            }}
          >
            <button
              type="button"
              onClick={() => setExpandedFull((prev) => !prev)}
              className="btn-secondary"
            >
              {expandedFull ? 'Hide full 2027 timeline' : 'View full 2027 timeline'}
            </button>

            <button type="button" onClick={onOpenJoin} className="btn-primary">
              <span>Join the Club</span>
              <IconArrowRight />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ============================================================================
   COMPONENT 5: ARCH GATEWAY FINALE (SECTION 4)
   ============================================================================ */

function ArchGateway({ onOpenJoin }) {
  return (
    <section
      id="gateway"
      className="gtc-section"
      style={{ borderBottom: '1px solid var(--border)' }}
    >
      <div className="gtc-container">
        <Reveal>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center'
            }}
          >
            {/* Concentric Architectural Wireframe Arch SVG */}
            <div style={{ width: '100%', maxWidth: '340px', marginBottom: '28px' }}>
              <svg
                viewBox="0 0 320 340"
                width="100%"
                height="auto"
                role="img"
                aria-label="Architectural wireframe arch reading Welcome to Club"
                style={{ display: 'block' }}
              >
                {/* Outer arch frame */}
                <path
                  d="M 28 332 L 28 160 A 132 132 0 0 1 292 160 L 292 332"
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeWidth="1"
                />
                {/* Middle gold accent arch */}
                <path
                  d="M 46 332 L 46 160 A 114 114 0 0 1 274 160 L 274 332"
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth="1.25"
                />
                {/* Inner arch frame */}
                <path
                  d="M 64 332 L 64 160 A 96 96 0 0 1 256 160 L 256 332"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                {/* Base horizon line */}
                <line x1="12" y1="332" x2="308" y2="332" stroke="var(--border-strong)" strokeWidth="1" />
                {/* Subtle vertical center axis */}
                <line
                  x1="160"
                  y1="14"
                  x2="160"
                  y2="72"
                  stroke="var(--wire-strong)"
                  strokeWidth="1"
                />
                {/* Arch text */}
                <text
                  x="160"
                  y="148"
                  textAnchor="middle"
                  fill="var(--gold)"
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '12px',
                    letterSpacing: '0.22em'
                  }}
                >
                  WELCOME TO
                </text>
                <text
                  x="160"
                  y="196"
                  textAnchor="middle"
                  fill="var(--text)"
                  style={{
                    fontFamily: "'Hanken Grotesk', sans-serif",
                    fontSize: '42px',
                    fontWeight: 700,
                    letterSpacing: '-0.02em'
                  }}
                >
                  CLUB
                </text>
                <text
                  x="160"
                  y="228"
                  textAnchor="middle"
                  fill="var(--muted)"
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '10px',
                    letterSpacing: '0.14em'
                  }}
                >
                  GNIOT // GREATER NOIDA
                </text>
              </svg>
            </div>

            <p
              style={{
                margin: '0 0 24px 0',
                fontSize: '16px',
                lineHeight: 1.55,
                color: 'var(--muted)',
                maxWidth: '460px'
              }}
            >
              Open to undergraduate students across all branches at GNIOT.
            </p>

            <button type="button" onClick={onOpenJoin} className="btn-primary">
              <span>Join the Club</span>
              <IconArrowRight />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ============================================================================
   COMPONENT 6: FOOTER (SECTION 5)
   ============================================================================ */

function Footer({ onOpenInfo, onOpenLogin }) {
  const socialLinks = [
    { label: 'GitHub', href: 'https://github.com' },
    { label: 'LinkedIn', href: 'https://linkedin.com' },
    { label: 'Instagram', href: 'https://instagram.com' },
    { label: 'Discord', href: 'https://discord.com' }
  ];

  return (
    <footer
      style={{
        backgroundColor: 'var(--surface)',
        paddingTop: '56px',
        paddingBottom: '48px'
      }}
    >
      <div className="gtc-container">
        <div className="footer-grid" style={{ paddingBottom: '40px', borderBottom: '1px solid var(--border)' }}>
          {/* Brand & College Name */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  backgroundColor: 'var(--gold)',
                  display: 'inline-block'
                }}
                aria-hidden="true"
              />
              <span style={{ fontWeight: 700, fontSize: '15px', letterSpacing: '-0.01em' }}>
                GNIOT TECH CLUB
              </span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '14px',
                lineHeight: 1.6,
                color: 'var(--muted)',
                maxWidth: '380px'
              }}
            >
              Greater Noida Institute of Technology (GNIOT), Knowledge Park II, Greater Noida, Uttar Pradesh.
            </p>
          </div>

          {/* Club Links */}
          <div>
            <div
              className="font-mono-tech"
              style={{
                fontSize: '11px',
                letterSpacing: '0.08em',
                color: 'var(--muted)',
                marginBottom: '14px'
              }}
            >
              CLUB
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '10px' }}>
              {[
                { key: 'about', label: 'About' },
                { key: 'contact', label: 'Contact' },
                { key: 'faq', label: 'FAQ' },
                { key: 'suggestions', label: 'Suggestions' }
              ].map((link) => (
                <li key={link.key}>
                  <button
                    type="button"
                    onClick={() => onOpenInfo(link.key)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '14px',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Social Links */}
          <div>
            <div
              className="font-mono-tech"
              style={{
                fontSize: '11px',
                letterSpacing: '0.08em',
                color: 'var(--muted)',
                marginBottom: '14px'
              }}
            >
              CHANNELS
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '10px' }}>
              {socialLinks.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '14px',
                      color: 'var(--text)',
                      textDecoration: 'none'
                    }}
                  >
                    <span>{social.label}</span>
                    <span style={{ color: 'var(--muted)' }}>
                      <IconArrowUpRight />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Portal Link */}
        <div
          style={{
            paddingTop: '24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '13px',
            color: 'var(--muted)'
          }}
        >
          <span>GNIOT Tech Club. Student-run engineering community.</span>
          <button
            type="button"
            onClick={onOpenLogin}
            className="font-mono-tech"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontSize: '12px',
              color: 'var(--gold)',
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            Member Student Portal Login
          </button>
        </div>
      </div>
    </footer>
  );
}

/* ============================================================================
   MODAL BASE WRAPPER
   ============================================================================ */

function ModalShell({ open, onClose, title, tag, children }) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        backgroundColor: 'rgba(0, 0, 0, 0.62)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: '5px',
          padding: '24px'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            paddingBottom: '16px',
            marginBottom: '20px',
            borderBottom: '1px solid var(--border)'
          }}
        >
          <div>
            {tag && (
              <div
                className="font-mono-tech"
                style={{
                  fontSize: '11px',
                  color: 'var(--gold)',
                  letterSpacing: '0.08em',
                  marginBottom: '6px'
                }}
              >
                {tag}
              </div>
            )}
            <h2
              id="modal-heading"
              style={{
                margin: 0,
                fontSize: '20px',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: 'var(--text)'
              }}
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              background: 'none',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '6px',
              color: 'var(--muted)',
              cursor: 'pointer',
              display: 'inline-flex'
            }}
          >
            <IconClose />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

/* ============================================================================
   COMPONENT 7A: JOIN MODAL
   ============================================================================ */

function JoinModal({ open, onClose }) {
  const [form, setForm] = useState({
    fullName: '',
    rollNumber: '',
    branchYear: 'B.Tech CSE, Year 2',
    email: '',
    track: 'Systems & Web Engineering'
  });
  const [submitted, setSubmitted] = useState(false);

  const handleClose = () => {
    setSubmitted(false);
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    fontSize: '14px',
    color: 'var(--text)',
    backgroundColor: 'var(--bg)',
    border: '1px solid var(--border-strong)',
    borderRadius: '4px'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 500,
    color: 'var(--muted)',
    marginBottom: '6px'
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      tag="MEMBERSHIP REQUEST"
      title="Join the GNIOT Tech Club"
    >
      {submitted ? (
        <div style={{ display: 'grid', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '12px 14px',
              border: '1px solid var(--gold)',
              borderRadius: '4px',
              backgroundColor: 'var(--gold-soft)',
              color: 'var(--text)',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            <span style={{ color: 'var(--gold)', display: 'inline-flex' }}>
              <IconCheck />
            </span>
            <span>Membership request recorded for {form.fullName}.</span>
          </div>

          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--muted)' }}>
            Your roll number (<span className="font-mono-tech">{form.rollNumber}</span>) has been queued for the {form.track} track. Portal credentials will be sent to {form.email} once verified by the club desk.
          </p>

          <button type="button" onClick={handleClose} className="btn-primary" style={{ width: '100%' }}>
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
          <div>
            <label htmlFor="join-name" style={labelStyle}>
              Full Name
            </label>
            <input
              id="join-name"
              type="text"
              required
              placeholder="Aarav Sharma"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label htmlFor="join-roll" style={labelStyle}>
                College Roll Number
              </label>
              <input
                id="join-roll"
                type="text"
                required
                placeholder="2401320100042"
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                className="font-mono-tech"
                style={{ ...inputStyle, fontSize: '13px' }}
              />
            </div>

            <div>
              <label htmlFor="join-branch" style={labelStyle}>
                Branch &amp; Year
              </label>
              <input
                id="join-branch"
                type="text"
                required
                value={form.branchYear}
                onChange={(e) => setForm({ ...form, branchYear: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label htmlFor="join-email" style={labelStyle}>
              College Email
            </label>
            <input
              id="join-email"
              type="email"
              required
              placeholder="student@gniot.net.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="join-track" style={labelStyle}>
              Primary Track
            </label>
            <select
              id="join-track"
              value={form.track}
              onChange={(e) => setForm({ ...form, track: e.target.value })}
              style={inputStyle}
            >
              <option value="Systems & Web Engineering">Systems &amp; Web Engineering</option>
              <option value="Applied AI & Machine Learning">Applied AI &amp; Machine Learning</option>
              <option value="Embedded & Hardware">Embedded &amp; Hardware</option>
              <option value="Open Source & Tooling">Open Source &amp; Tooling</option>
            </select>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '6px' }}>
            Submit Membership Request
          </button>
        </form>
      )}
    </ModalShell>
  );
}

/* ============================================================================
   COMPONENT 7B: PORTAL LOGIN MODAL
   ============================================================================ */

function LoginModal({ open, onClose }) {
  const [memberId, setMemberId] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');

  const handleClose = () => {
    setStatus('');
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatus(
      `Demo mode: Student Portal authentication for ${memberId || 'member'} connects to the GNIOT Student Portal backend.`
    );
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    fontSize: '14px',
    color: 'var(--text)',
    backgroundColor: 'var(--bg)',
    border: '1px solid var(--border-strong)',
    borderRadius: '4px'
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      tag="STUDENT PORTAL"
      title="Member Login"
    >
      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
        <p style={{ margin: '0 0 4px 0', fontSize: '14px', lineHeight: 1.5, color: 'var(--muted)' }}>
          Sign in to access your event registrations, QR Event Pass, and verified certificates.
        </p>

        <div>
          <label
            htmlFor="login-id"
            style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--muted)', marginBottom: '6px' }}
          >
            Roll Number or Member ID
          </label>
          <input
            id="login-id"
            type="text"
            required
            placeholder="GTC-2026-019"
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="font-mono-tech"
            style={{ ...inputStyle, fontSize: '13px' }}
          />
        </div>

        <div>
          <label
            htmlFor="login-pass"
            style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--muted)', marginBottom: '6px' }}
          >
            Password
          </label>
          <input
            id="login-pass"
            type="password"
            required
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
          />
        </div>

        {status && (
          <div
            style={{
              padding: '10px 12px',
              border: '1px solid var(--gold)',
              borderRadius: '4px',
              backgroundColor: 'var(--gold-soft)',
              fontSize: '13px',
              lineHeight: 1.5,
              color: 'var(--text)'
            }}
          >
            {status}
          </div>
        )}

        <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '4px' }}>
          Sign In to Portal
        </button>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
   COMPONENT 7C: FOOTER INFO MODAL (ABOUT / CONTACT / FAQ / SUGGESTIONS)
   ============================================================================ */

function InfoModal({ infoKey, onClose }) {
  const [suggestion, setSuggestion] = useState('');
  const [sent, setSent] = useState(false);

  const data = infoKey ? INFO_CONTENT[infoKey] : null;

  const handleClose = () => {
    setSent(false);
    setSuggestion('');
    onClose();
  };

  if (!data) return null;

  return (
    <ModalShell open={!!infoKey} onClose={handleClose} tag={data.tag} title={data.title}>
      {data.body && (
        <div style={{ display: 'grid', gap: '12px' }}>
          {data.body.map((paragraph, idx) => (
            <p key={idx} style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--muted)' }}>
              {paragraph}
            </p>
          ))}
        </div>
      )}

      {data.items && (
        <div style={{ display: 'grid', gap: '16px' }}>
          {data.items.map((item, idx) => (
            <div
              key={idx}
              style={{
                paddingBottom: idx < data.items.length - 1 ? '14px' : 0,
                borderBottom: idx < data.items.length - 1 ? '1px solid var(--border)' : 'none'
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '6px', color: 'var(--text)' }}>
                {item.q}
              </div>
              <div style={{ fontSize: '14px', lineHeight: 1.55, color: 'var(--muted)' }}>
                {item.a}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.isForm && (
        sent ? (
          <div style={{ display: 'grid', gap: '14px' }}>
            <div
              style={{
                padding: '12px',
                border: '1px solid var(--gold)',
                borderRadius: '4px',
                backgroundColor: 'var(--gold-soft)',
                fontSize: '14px'
              }}
            >
              Suggestion received. The organizing team reviews topic requests every month.
            </div>
            <button type="button" onClick={handleClose} className="btn-primary">
              Close
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
            style={{ display: 'grid', gap: '14px' }}
          >
            <label
              htmlFor="suggestion-text"
              style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}
            >
              Suggest a workshop topic, hackathon theme, or campus tool for the 2027 schedule.
            </label>
            <textarea
              id="suggestion-text"
              rows={4}
              required
              placeholder="Example: Hands-on workshop on Docker networking and Linux namespaces"
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                fontSize: '14px',
                color: 'var(--text)',
                backgroundColor: 'var(--bg)',
                border: '1px solid var(--border-strong)',
                borderRadius: '4px',
                resize: 'vertical'
              }}
            />
            <button type="submit" className="btn-primary" style={{ width: '100%' }}>
              Send Suggestion
            </button>
          </form>
        )
      )}
    </ModalShell>
  );
}

/* ============================================================================
   MAIN APPLICATION
   ============================================================================ */

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('gniot_landing_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (err) {
      // Ignore storage errors
    }
    return 'light';
  });

  const [joinOpen, setJoinOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [infoKey, setInfoKey] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('gniot_landing_theme', theme);
    } catch (err) {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <div className="font-sans-ui" style={{ minHeight: '100vh', backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      <style>{GLOBAL_STYLES}</style>

      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenLogin={() => setLoginOpen(true)}
      />

      <main>
        <Hero onOpenJoin={() => setJoinOpen(true)} />
        <WhatWeDo />
        <TimelineTeaser onOpenJoin={() => setJoinOpen(true)} />
        <ArchGateway onOpenJoin={() => setJoinOpen(true)} />
      </main>

      <Footer
        onOpenInfo={(key) => setInfoKey(key)}
        onOpenLogin={() => setLoginOpen(true)}
      />

      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      <InfoModal infoKey={infoKey} onClose={() => setInfoKey(null)} />
    </div>
  );
}