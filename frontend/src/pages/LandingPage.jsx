import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  Code2,
  Cpu,
  GraduationCap,
  Moon,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Users,
  Zap,
} from 'lucide-react';
import { CLUB_ACTIVITIES, TIMELINE_2027 } from '../data/mockData';
import { useTheme } from '../context/ThemeContext';
import { useClubData } from '../context/ClubDataContext';
import { getAccentByKey, getCategoryAccent } from '../utils/accentMap';
import { BrandMark } from '../components/common/BrandMark';
import { Reveal } from '../components/common/Reveal';
import { AnimatedCounter } from '../components/common/AnimatedCounter';
import { StatusBadge } from '../components/common/StatusBadge';
import { InfoModal, JoinModal, LoginModal } from '../components/landing/LandingModals';

const ACTIVITY_ICONS = [Zap, Cpu, Code2, Award];

const MARQUEE_TAGS = [
  'LINUX KERNEL LAB',
  'REACT + VITE',
  'APPLIED AI / ML',
  'CYBERSECURITY CTF',
  'OPEN SOURCE SPRINTS',
  'EMBEDDED RUST',
  'DIGITAL QR PASSES',
  'VERIFIED CERTIFICATES',
  'GNIOT BLOCK II LAB 304',
];

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { liveEvent, upcomingEvents, members, certificates } = useClubData();

  const [selectedCode, setSelectedCode] = useState('FEB');
  const [expandedFull, setExpandedFull] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [infoKey, setInfoKey] = useState(null);

  const selectedEntry =
    TIMELINE_2027.find((item) => item.code === selectedCode) || TIMELINE_2027[1];
  const selectedAccent = getAccentByKey(selectedEntry.accent);

  return (
    <div
      className="min-h-screen relative overflow-x-hidden"
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* AMBIENT AURORA BACKGROUND */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 -left-32 w-[520px] h-[520px] rounded-full opacity-25 blur-3xl anim-aurora-1"
        style={{ background: 'radial-gradient(circle, var(--orange), transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 -right-40 w-[560px] h-[560px] rounded-full opacity-20 blur-3xl anim-aurora-2"
        style={{ background: 'radial-gradient(circle, var(--cyan), transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-48 left-1/3 w-[500px] h-[500px] rounded-full opacity-20 blur-3xl anim-aurora-1"
        style={{ background: 'radial-gradient(circle, var(--violet), transparent 70%)' }}
      />

      {/* 1. STICKY GLASS HEADER */}
      <header
        className="sticky top-0 z-40 border-b glass-panel"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="gtc-container h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 shrink-0">
            <BrandMark size={30} />
            <div className="flex items-center gap-2.5">
              <span className="font-display font-bold text-sm sm:text-base tracking-tight">
                GNIOT CSE TECH CLUB
              </span>
              <span
                className="hidden md:inline-block font-mono text-[10px] px-2 py-0.5 rounded-full border tracking-wider"
                style={{
                  color: 'var(--cyan)',
                  borderColor: 'var(--border-strong)',
                  background: 'var(--cyan-soft)',
                }}
              >
                GREATER NOIDA
              </span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium" style={{ color: 'var(--text-mute)' }}>
            <a href="#activities" className="hover:text-[var(--text)] transition">Activities</a>
            <a href="#live-pulse" className="hover:text-[var(--text)] transition">Events Pulse</a>
            <a href="#timeline" className="hover:text-[var(--text)] transition">2027 Timeline</a>
            <a href="#gateway" className="hover:text-[var(--text)] transition">Gateway</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/student/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition hover:scale-[1.02]"
              style={{
                background: 'var(--orange-soft)',
                borderColor: 'var(--orange)',
                color: 'var(--orange)',
              }}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Student Portal</span>
            </Link>

            <Link
              to="/admin/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition hover:scale-[1.02]"
              style={{
                background: 'var(--violet-soft)',
                borderColor: 'var(--violet)',
                color: 'var(--violet)',
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="btn-ghost px-3 py-1.5 text-xs font-semibold"
            >
              Login
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="btn-ghost w-9 h-9 sm:w-auto sm:px-3"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" style={{ color: 'var(--gold)' }} />
              ) : (
                <Moon className="w-4 h-4" style={{ color: 'var(--violet)' }} />
              )}
              <span className="hidden md:inline text-xs">
                {theme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* 2. VIBRANT ANIMATED HERO SECTION */}
        <section
          id="top"
          className="relative overflow-hidden border-b py-16 sm:py-24 tech-grid-bg"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* Animated Architectural Orbital SVG */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 620"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
          >
            <circle
              cx="940"
              cy="300"
              r="210"
              fill="none"
              stroke="var(--wire-strong)"
              strokeWidth="1.2"
              strokeDasharray="10 8"
              className="anim-spin-slow"
            />
            <circle
              cx="940"
              cy="300"
              r="142"
              fill="none"
              stroke="var(--orange)"
              strokeOpacity="0.28"
              strokeWidth="1.4"
              strokeDasharray="6 10"
              className="anim-spin-reverse"
            />
            <path
              d="M 120 500 Q 480 390 940 300"
              fill="none"
              stroke="var(--cyan)"
              strokeOpacity="0.25"
              strokeWidth="1.5"
              className="anim-dash-flow"
            />
          </svg>

          <div className="gtc-container relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-7 anim-page-enter">
                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border mb-6 text-xs font-mono"
                  style={{
                    background: 'var(--surface-glass)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <span className="live-beacon" aria-hidden="true" />
                  <span style={{ color: 'var(--emerald)' }} className="font-semibold">
                    SEASON 2026–27 LIVE
                  </span>
                  <span style={{ color: 'var(--text-mute)' }}>// GNIOT CSE DEPT</span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06]">
                  Build real systems with{' '}
                  <span className="anim-gradient-text">students who ship.</span>
                </h1>

                <p
                  className="mt-6 text-base sm:text-lg leading-relaxed max-w-2xl"
                  style={{ color: 'var(--text-mute)' }}
                >
                  The official engineering community of <strong>GNIOT CSE Tech Club</strong> at Greater
                  Noida Institute of Technology. Participate in hackathons, hands-on workshops, open-source
                  builds, digital QR passes, and verifiable credentials.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setJoinOpen(true)}
                    className="btn-vibrant shimmer-surface px-6 py-3 text-sm"
                  >
                    <span>Join the Club</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <Link
                    to="/student/dashboard"
                    className="btn-cyber shimmer-surface px-5 py-3 text-sm"
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Open Student Portal</span>
                  </Link>

                  <a href="#timeline" className="btn-ghost px-5 py-3 text-sm">
                    <Calendar className="w-4 h-4" />
                    <span>2027 Timeline</span>
                  </a>
                </div>

                {/* Live KPI Strip */}
                <div
                  className="mt-10 pt-8 border-t grid grid-cols-3 gap-4 max-w-lg"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--orange)' }}>
                      <AnimatedCounter value={members.length * 64} suffix="+" />
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
                      CSE Builders
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--cyan)' }}>
                      <AnimatedCounter value={upcomingEvents.length + 14} suffix="+" />
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
                      Events &amp; Labs
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--violet)' }}>
                      <AnimatedCounter value={certificates.length * 48} suffix="+" />
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
                      Verified Certs
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Interactive Live Command Card */}
              <div className="lg:col-span-5">
                <div
                  className="vibrant-card p-6 relative overflow-hidden anim-float"
                  style={{
                    background:
                      'linear-gradient(145deg, var(--surface) 0%, var(--surface-alt) 100%)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div
                    className="absolute top-0 inset-x-0 h-1"
                    style={{
                      background: 'linear-gradient(90deg, var(--orange), var(--gold), var(--cyan), var(--violet))',
                    }}
                  />

                  <div className="flex items-center justify-between gap-2 mb-4">
                    <StatusBadge label="HAPPENING NOW" accent="emerald" pulse />
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
                      {liveEvent?.id}
                    </span>
                  </div>

                  <h2 className="font-display text-xl font-bold leading-snug">
                    {liveEvent?.title}
                  </h2>
                  <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                    {liveEvent?.summary}
                  </p>

                  <div
                    className="mt-4 p-3.5 rounded-xl border grid grid-cols-2 gap-3 text-xs"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div>
                      <div style={{ color: 'var(--text-mute)' }}>Venue</div>
                      <div className="font-semibold mt-0.5">{liveEvent?.venue}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-mute)' }}>Time Window</div>
                      <div className="font-semibold mt-0.5">{liveEvent?.time}</div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span style={{ color: 'var(--text-mute)' }}>Live Seat Check-Ins</span>
                      <span className="font-mono font-semibold" style={{ color: 'var(--cyan)' }}>
                        {liveEvent?.registeredCount} / {liveEvent?.capacity}
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(((liveEvent?.registeredCount || 0) / (liveEvent?.capacity || 60)) * 100)
                          )}%`,
                          background: 'linear-gradient(90deg, var(--orange), var(--gold))',
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <Link
                      to="/student/current"
                      className="btn-vibrant py-2.5 px-3 text-xs text-center"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Student Check-In</span>
                    </Link>
                    <Link
                      to="/admin/dashboard"
                      className="btn-ghost py-2.5 px-3 text-xs font-semibold text-center"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--violet)' }} />
                      <span>Admin Console</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ANIMATED TECH MARQUEE STRIP */}
        <div
          className="border-b py-3.5 overflow-hidden"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="anim-marquee">
            {[...MARQUEE_TAGS, ...MARQUEE_TAGS].map((tag, idx) => (
              <div key={idx} className="flex items-center gap-6 px-4 shrink-0">
                <span className="font-mono text-xs font-semibold tracking-widest" style={{ color: 'var(--text-mute)' }}>
                  {tag}
                </span>
                <Sparkles className="w-3.5 h-3.5" style={{ color: idx % 2 === 0 ? 'var(--orange)' : 'var(--cyan)' }} />
              </div>
            ))}
          </div>
        </div>

        {/* 3. WHAT THE CLUB DOES */}
        <section id="activities" className="py-20 sm:py-24 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="gtc-container">
            <Reveal>
              <div className="max-w-2xl mb-12">
                <div className="font-mono text-xs tracking-widest uppercase mb-2" style={{ color: 'var(--cyan)' }}>
                  01 / CORE PILLARS
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  What GNIOT CSE Tech Club does
                </h2>
                <p className="mt-3 text-sm sm:text-base" style={{ color: 'var(--text-mute)' }}>
                  Designed around shipping real engineering projects, rapid peer mentorship, and seamless portal tracking.
                </p>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {CLUB_ACTIVITIES.map((item, i) => {
                const Icon = ACTIVITY_ICONS[i % ACTIVITY_ICONS.length];
                const token = getAccentByKey(item.accent);
                return (
                  <Reveal key={item.index} delay={i * 90}>
                    <article
                      className="vibrant-card p-7 h-full relative overflow-hidden group"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-1 opacity-80 group-hover:opacity-100 transition"
                        style={{ background: token.gradient }}
                      />
                      <div className="flex items-center justify-between gap-4 mb-5">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                          style={{ background: token.soft, color: token.color }}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <span
                          className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full"
                          style={{ background: token.soft, color: token.color }}
                        >
                          {item.index} // {item.tag}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-bold mb-2.5">{item.title}</h3>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-mute)' }}>
                        {item.description}
                      </p>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. UPCOMING EVENTS & PORTALS PREVIEW */}
        <section
          id="live-pulse"
          className="py-20 sm:py-24 border-b"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
        >
          <div className="gtc-container">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
                <div>
                  <div className="font-mono text-xs tracking-widest uppercase mb-2" style={{ color: 'var(--orange)' }}>
                    02 / UPCOMING SCHEDULE
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                    Next workshops &amp; sprints
                  </h2>
                </div>
                <Link to="/student/upcoming" className="btn-ghost px-4 py-2 text-xs font-semibold">
                  <span>View All in Student Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {upcomingEvents.slice(0, 4).map((ev, i) => {
                const token = getCategoryAccent(ev.category);
                const pct = Math.min(100, Math.round((ev.registeredCount / ev.capacity) * 100));
                return (
                  <Reveal key={ev.id} delay={i * 75}>
                    <div className="vibrant-card p-5 h-full flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{ background: token.soft, color: token.color }}
                          >
                            {ev.category}
                          </span>
                          <span className="font-mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
                            {ev.date}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-base leading-snug mb-2">
                          {ev.title}
                        </h3>
                        <p className="text-xs leading-relaxed mb-4" style={{ color: 'var(--text-mute)' }}>
                          {ev.summary}
                        </p>
                      </div>

                      <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span style={{ color: 'var(--text-mute)' }}>{ev.venue}</span>
                            <span className="font-mono font-semibold" style={{ color: token.color }}>
                              {ev.capacity - ev.registeredCount} left
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, background: token.gradient }}
                            />
                          </div>
                        </div>

                        <Link
                          to="/student/registration"
                          className="btn-ghost w-full py-2 text-xs font-semibold"
                        >
                          Register in Portal
                        </Link>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE 2027 TIMELINE */}
        <section id="timeline" className="py-20 sm:py-24 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="gtc-container">
            <Reveal>
              <div className="max-w-2xl mb-10">
                <div className="font-mono text-xs tracking-widest uppercase mb-2" style={{ color: 'var(--gold)' }}>
                  03 / 2027 ROADMAP
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  2027 club timeline
                </h2>
                <p className="mt-2.5 text-sm sm:text-base" style={{ color: 'var(--text-mute)' }}>
                  Click any month in the 12-month blueprint to inspect planned GNIOT CSE sprints and flagship events.
                </p>
              </div>

              {/* 12-Month Strip */}
              <div
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 rounded-t-2xl overflow-hidden border"
                style={{ borderColor: 'var(--border-strong)' }}
                role="tablist"
                aria-label="2027 Monthly Schedule"
              >
                {TIMELINE_2027.map((item) => {
                  const isSelected = item.code === selectedCode;
                  const accent = getAccentByKey(item.accent);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setSelectedCode(item.code)}
                      className="p-3.5 text-left flex flex-col justify-between min-h-[82px] border-r border-b transition-all relative"
                      style={{
                        borderColor: 'var(--border)',
                        background: isSelected ? 'var(--surface)' : 'var(--bg-elevated)',
                      }}
                    >
                      {isSelected && (
                        <span
                          className="absolute top-0 inset-x-0 h-[3px]"
                          style={{ background: accent.gradient }}
                        />
                      )}
                      <div className="flex items-center justify-between w-full">
                        <span
                          className="font-mono text-xs font-bold"
                          style={{ color: isSelected ? 'var(--text)' : 'var(--text-mute)' }}
                        >
                          {item.code}
                        </span>
                        {item.featured && (
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ background: accent.color }}
                          />
                        )}
                      </div>
                      <span
                        className="font-mono text-[10px] font-semibold"
                        style={{ color: item.featured ? accent.color : 'var(--text-mute)' }}
                      >
                        {item.featured ? 'KEY' : 'TRACK'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Month Detail */}
              <div
                role="tabpanel"
                key={selectedEntry.code}
                className="rounded-b-2xl border border-t-0 p-6 sm:p-8 anim-page-enter"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono text-xs font-bold uppercase"
                      style={{ color: selectedAccent.color }}
                    >
                      {selectedEntry.month}
                    </span>
                    <span style={{ color: 'var(--border-strong)' }}>/</span>
                    <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                      {selectedEntry.category}
                    </span>
                  </div>
                  <StatusBadge label={selectedEntry.status} accent={selectedEntry.accent} />
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold mb-2">
                  {selectedEntry.title}
                </h3>
                <p className="text-sm leading-relaxed max-w-3xl mb-4" style={{ color: 'var(--text-mute)' }}>
                  {selectedEntry.note}
                </p>
                <div className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                  VENUE: <span style={{ color: 'var(--text)' }}>{selectedEntry.venue}</span>
                </div>
              </div>

              {expandedFull && (
                <div
                  className="mt-5 rounded-2xl border overflow-hidden anim-modal-enter"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
                >
                  <div
                    className="px-5 py-3 font-mono text-[11px] uppercase tracking-wider border-b"
                    style={{
                      background: 'var(--surface-alt)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-mute)',
                    }}
                  >
                    Full 2027 Calendar Overview
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {TIMELINE_2027.map((item) => {
                      const ac = getAccentByKey(item.accent);
                      return (
                        <div
                          key={item.code}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="flex items-center gap-4">
                            <span
                              className="font-mono text-xs font-bold w-9"
                              style={{ color: item.featured ? ac.color : 'var(--text-mute)' }}
                            >
                              {item.code}
                            </span>
                            <span className={item.featured ? 'font-semibold' : ''}>
                              {item.title}
                            </span>
                          </div>
                          <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
                            {item.category} · {item.venue}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setExpandedFull((prev) => !prev)}
                  className="btn-ghost px-4 py-2.5 text-xs font-semibold"
                >
                  {expandedFull ? 'Hide Full 2027 List' : 'View Full 2027 List'}
                </button>
                <button
                  type="button"
                  onClick={() => setJoinOpen(true)}
                  className="btn-vibrant shimmer-surface px-5 py-2.5 text-xs"
                >
                  <span>Join Upcoming Tracks</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 6. ARCH GATEWAY FINALE (BOTH PORTALS) */}
        <section id="gateway" className="py-20 sm:py-24 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="gtc-container">
            <Reveal>
              <div className="flex flex-col items-center text-center">
                <div className="w-full max-w-[330px] mb-6 relative">
                  <svg
                    viewBox="0 0 320 330"
                    className="w-full h-auto block"
                    role="img"
                    aria-label="Architectural wireframe arch reading Welcome to GNIOT CSE Club"
                  >
                    <defs>
                      <linearGradient id="archGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="var(--orange)" />
                        <stop offset="50%" stopColor="var(--gold)" />
                        <stop offset="100%" stopColor="var(--cyan)" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 28 320 L 28 156 A 132 132 0 0 1 292 156 L 292 320"
                      fill="none"
                      stroke="var(--border-strong)"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M 46 320 L 46 156 A 114 114 0 0 1 274 156 L 274 320"
                      fill="none"
                      stroke="url(#archGrad)"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M 64 320 L 64 156 A 96 96 0 0 1 256 156 L 256 320"
                      fill="none"
                      stroke="var(--violet)"
                      strokeOpacity="0.6"
                      strokeWidth="1.2"
                      strokeDasharray="6 6"
                      className="anim-dash-flow"
                    />
                    <line x1="12" y1="320" x2="308" y2="320" stroke="var(--border-strong)" strokeWidth="1.2" />
                    <text
                      x="160"
                      y="144"
                      textAnchor="middle"
                      fill="var(--gold)"
                      className="font-mono"
                      style={{ fontSize: '11px', letterSpacing: '0.24em' }}
                    >
                      WELCOME TO
                    </text>
                    <text
                      x="160"
                      y="194"
                      textAnchor="middle"
                      fill="var(--text)"
                      className="font-display"
                      style={{ fontSize: '40px', fontWeight: 700, letterSpacing: '-0.02em' }}
                    >
                      CLUB
                    </text>
                    <text
                      x="160"
                      y="224"
                      textAnchor="middle"
                      fill="var(--cyan)"
                      className="font-mono"
                      style={{ fontSize: '10px', letterSpacing: '0.16em' }}
                    >
                      GNIOT CSE // GREATER NOIDA
                    </text>
                  </svg>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-bold mb-3">
                  Ready to build or manage?
                </h2>
                <p className="text-sm sm:text-base max-w-lg mb-7" style={{ color: 'var(--text-mute)' }}>
                  Open to undergraduate CSE &amp; tech students across GNIOT. Jump straight into the Student Portal or Admin Console below.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setJoinOpen(true)}
                    className="btn-vibrant shimmer-surface px-5 py-2.5 text-sm"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>Join the Club</span>
                  </button>
                  <Link to="/student/dashboard" className="btn-cyber px-5 py-2.5 text-sm">
                    <Users className="w-4 h-4" />
                    <span>Student Portal</span>
                  </Link>
                  <Link to="/admin/dashboard" className="btn-ghost px-5 py-2.5 text-sm font-semibold">
                    <ShieldCheck className="w-4 h-4" style={{ color: 'var(--violet)' }} />
                    <span>Admin Console</span>
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      {/* 7. FOOTER */}
      <footer className="py-14" style={{ background: 'var(--surface)' }}>
        <div className="gtc-container">
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <BrandMark size={26} />
                <span className="font-display font-bold text-sm tracking-tight">
                  GNIOT CSE TECH CLUB
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed max-w-sm" style={{ color: 'var(--text-mute)' }}>
                Department of Computer Science &amp; Engineering, Greater Noida Institute of Technology,
                Knowledge Park II, Greater Noida, Uttar Pradesh.
              </p>
            </div>

            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest mb-3.5" style={{ color: 'var(--text-mute)' }}>
                Club Info
              </div>
              <ul className="space-y-2.5 text-sm">
                {[
                  { key: 'about', label: 'About the Club' },
                  { key: 'contact', label: 'Contact & Lab Desk' },
                  { key: 'faq', label: 'FAQ' },
                  { key: 'suggestions', label: 'Suggest a Topic' },
                ].map((link) => (
                  <li key={link.key}>
                    <button
                      type="button"
                      onClick={() => setInfoKey(link.key)}
                      className="hover:text-[var(--cyan)] transition text-left"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest mb-3.5" style={{ color: 'var(--text-mute)' }}>
                Portals &amp; Channels
              </div>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/student/dashboard" className="inline-flex items-center gap-1.5 hover:text-[var(--orange)] transition">
                    <span>Student Portal</span>
                    <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--orange)' }} />
                  </Link>
                </li>
                <li>
                  <Link to="/admin/dashboard" className="inline-flex items-center gap-1.5 hover:text-[var(--violet)] transition">
                    <span>Admin Console</span>
                    <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--violet)' }} />
                  </Link>
                </li>
                {['GitHub', 'Discord'].map((ch) => (
                  <li key={ch}>
                    <a
                      href={`https://${ch.toLowerCase()}.com`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[var(--cyan)] transition"
                    >
                      <span>{ch}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--text-mute)' }} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs"
            style={{ color: 'var(--text-mute)' }}
          >
            <span>GNIOT CSE Tech Club · Student-run engineering community.</span>
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="font-mono underline font-medium"
              style={{ color: 'var(--gold)' }}
            >
              Portal Sign In (Student / Admin)
            </button>
          </div>
        </div>
      </footer>

      {/* MODALS */}
      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} />
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      <InfoModal infoKey={infoKey} onClose={() => setInfoKey(null)} />
    </div>
  );
}
