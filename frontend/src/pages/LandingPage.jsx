import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useClubData } from '../context/ClubDataContext';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import { HOME_GROUP, NAV_ITEMS, SECTION_IDS, cx } from './landing/landingData';
import { BrandEmblem, Reveal } from './landing/LandingParts';
import { EventsOrbit, HistoryTimeline, Hero, MembersSlider } from './landing/LandingSections';
import { AuthModal, DetailModal } from './landing/LandingModals';
import './landing/landing.css';

/* Very quiet click sound, created on the first user gesture (browsers block audio before that). */
const SOUND_TARGETS = ['btn', 'chip', 'month-pill', 'icon-btn', 'member-card', 'month-tile', 'milestone', 'theme-toggle', 'auth-tab', 'menu-btn']
  .map((c) => `.nl-${c}`)
  .join(',');

function useClickSound(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    let actx = null;
    const tick = (e) => {
      if (!e.target.closest(SOUND_TARGETS)) return;
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return;
      }
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = 520;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.035, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t);
      o.stop(t + 0.15);
    };
    root.addEventListener('click', tick, true);
    return () => {
      root.removeEventListener('click', tick, true);
      actx?.close();
    };
  }, [rootRef]);
}

/* Highlights the nav link for the section currently under the navbar. */
function useActiveSection() {
  const [current, setCurrent] = useState('hero');
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const probe = window.scrollY + Math.min(window.innerHeight * 0.35, 260);
      let id = SECTION_IDS[0];
      SECTION_IDS.forEach((s) => {
        const el = document.getElementById(s);
        if (el && el.offsetTop <= probe) id = s;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) id = SECTION_IDS[SECTION_IDS.length - 1];
      setCurrent(HOME_GROUP.includes(id) ? 'hero' : id);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
  return current;
}

function NavLinks({ active, onNavigate }) {
  return NAV_ITEMS.map((n) => (
    <a
      key={n.id}
      href={`#${n.id}`}
      className={cx('nav-link', active === n.id && 'active')}
      aria-current={active === n.id ? 'true' : undefined}
      onClick={onNavigate}
    >
      {n.label}
    </a>
  ));
}

export function LandingPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const { updateStudentProfile } = useClubData();
  const { loginWithToken, loginAsGuest, logout } = useAuth();
  const rootRef = useRef(null);
  const navRef = useRef(null);
  const active = useActiveSection();
  const [menuOpen, setMenuOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [authMode, setAuthMode] = useState(null);
  const [authKey, setAuthKey] = useState(0);
  useClickSound(rootRef);

  // Mobile menu: close on outside click and when the viewport grows past the breakpoint.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDocClick = (e) => {
      if (!navRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const mq = window.matchMedia('(min-width: 961px)');
    const onMq = (m) => m.matches && setMenuOpen(false);
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [menuOpen]);

  const openAuth = (mode) => {
    setMenuOpen(false);
    setAuthKey((k) => k + 1);
    setAuthMode(mode);
  };
  const closeAuth = useCallback(() => setAuthMode(null), []);
  const closeDetail = useCallback(() => setDetail(null), []);

  // Preview entry points remain available for the student portal only.
  const enterStudent = (message) => {
    setAuthMode(null);
    setMenuOpen(false);
    showToast(message);
    navigate('/student/dashboard');
  };
  const onLogin = async ({ email, password }) => {
    try {
      const { data } = await apiClient.post('/auth/login', { email, password });
      const sessionRole = loginWithToken(data.access_token, data.user);
      setAuthMode(null);
      showToast(sessionRole === 'admin' ? 'Signed in to the Admin Console' : 'Signed in to the Student Portal');
      navigate(sessionRole === 'admin' ? '/admin/dashboard' : '/student/dashboard');
    } catch (error) {
      // Clear any stale session so a failed login never lets a previous session through.
      logout();
      throw new Error(
        error.response?.data?.detail
          || (!error.response
            ? 'Could not connect to the API. Start the backend and check that it is available at http://127.0.0.1:8000.'
            : 'Sign in failed. Check your credentials and try again.'),
        { cause: error }
      );
    }
  };
  const onSignup = async ({ name, roll, program, email, password }) => {
    try {
      await apiClient.post('/auth/register', {
        full_name: name,
        email,
        password,
        student_identifier: roll,
        college_id: roll,
        program,
        department: 'CSE',
        year: '',
        section: '',
        roll_no: roll,
        phone: '',
      });
      // Registration succeeded — account is pending_verification.
      // Do NOT log the user in or navigate. They must wait for admin approval,
      // then come back and use the Login tab with their credentials.
      showToast(`Registered! Wait for admin approval, then log in with your email & password.`);
      // Switch the modal to login mode so they know what to do next.
      setAuthMode('login');
    } catch (error) {
      const detail = error.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg).join(', ')
        : (typeof detail === 'string' ? detail : null);
      throw new Error(
        msg || (!error.response
          ? 'Could not connect to the API. Start the backend first.'
          : 'Registration failed. Check your details and try again.'),
        { cause: error }
      );
    }
  };
  const onGuest = () => {
    loginAsGuest();
    setAuthMode(null);
    setMenuOpen(false);
    showToast('Browsing as guest — event registration and profile features are locked.');
    navigate('/student/dashboard');
  };

  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <div className={cx('root js')} ref={rootRef}>
      <header className={cx('navbar')} id="top" ref={navRef}>
        <div className={cx('container navbar-inner')}>
          <a href="#hero" className={cx('brand')} aria-label="GNIOT CSE Tech Club — home">
            <span className={cx('brand-emblem')} aria-hidden="true"><BrandEmblem /></span>
            <span className={cx('brand-copy')}>
              <span className={cx('brand-name')}>GNIOT CSE TECH CLUB</span>
              <span className={cx('brand-tag')}>INSPIRE • IGNITE • INNOVATE</span>
            </span>
          </a>

          <nav className={cx('nav-links')} aria-label="Primary">
            <NavLinks active={active} />
          </nav>

          <div className={cx('nav-actions')}>
            <button type="button" className={cx('theme-toggle')} aria-label={`Switch to ${nextTheme} theme`} onClick={toggleTheme}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
              </svg>
              <span className={cx('t-label')}>{theme === 'dark' ? 'Dark' : 'Light'}</span>
            </button>
            <button type="button" className={cx('btn btn-ghost')} onClick={() => openAuth('login')}>Login</button>
            <button type="button" className={cx('btn btn-gold')} onClick={() => openAuth('signup')}>Sign Up</button>
            <button
              type="button"
              className={cx('menu-btn')}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobileMenu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className={cx('bar')} />
            </button>
          </div>
        </div>

        <div className={cx('mobile-menu', menuOpen && 'is-open')} id="mobileMenu">
          <nav aria-label="Mobile">
            <NavLinks active={active} onNavigate={() => setMenuOpen(false)} />
          </nav>
          <div className={cx('mobile-actions')}>
            <button type="button" className={cx('btn btn-ghost')} onClick={() => openAuth('login')}>Login</button>
            <button type="button" className={cx('btn btn-gold')} onClick={() => openAuth('signup')}>Sign Up</button>
            <button type="button" className={cx('btn btn-ghost')} onClick={onGuest}>Guest</button>
          </div>
        </div>
      </header>

      <main>
        <Hero onGuest={onGuest} />

        <section className={cx('section rise')} id="intro" aria-labelledby="introTitle">
          <Reveal className={cx('container about-grid')}>
            <div>
              <div className={cx('eyebrow')}>Club Introduction</div>
              <h2 className={cx('section-title')} id="introTitle">A student-driven builder community</h2>
            </div>
            <div>
              <p className={cx('about-lead')} style={{ marginTop: 0 }}>
                A student-driven computer science community building practical software, AI systems, open-source tools, and hackathon projects through hands-on peer learning.
              </p>
              <div className={cx('facts')}>
                <div><b>4</b><span>Teams</span></div>
                <div><b>20</b><span>Core team members</span></div>
                <div><b>6</b><span>Monthly highlights</span></div>
              </div>
            </div>
          </Reveal>
        </section>

        <section className={cx('section')} id="what" aria-labelledby="whatTitle">
          <div className={cx('container')}>
            <Reveal className={cx('section-head')}>
              <div><div className={cx('eyebrow')}>What We Do</div><h2 className={cx('section-title')} id="whatTitle">Four ways we build</h2></div>
            </Reveal>
            <Reveal className={cx('pillars pillars-wide')}>
              <div className={cx('pillar')}><i>01</i><b>Practical Software</b><span>Full-stack API jams and backend architecture workshops.</span></div>
              <div className={cx('pillar')}><i>02</i><b>AI Systems</b><span>Hands-on labs building RAG pipelines and evaluation scripts.</span></div>
              <div className={cx('pillar')}><i>03</i><b>Open Source</b><span>Guided pull-request days and Git workflow clinics.</span></div>
              <div className={cx('pillar')}><i>04</i><b>Hackathons &amp; Demos</b><span>24-hour builds and live project demo days.</span></div>
            </Reveal>
          </div>
        </section>

        <section className={cx('section')} id="why" aria-labelledby="whyTitle">
          <div className={cx('container')}>
            <Reveal className={cx('section-head')}>
              <div><div className={cx('eyebrow')}>Why Join</div><h2 className={cx('section-title')} id="whyTitle">Benefits of being a member</h2></div>
            </Reveal>
            <Reveal className={cx('pillars pillars-wide')}>
              <div className={cx('pillar')}><i>01</i><b>Learn by building</b><span>Every event is hands-on: labs, jams, clinics and 24-hour builds.</span></div>
              <div className={cx('pillar')}><i>02</i><b>A steady monthly calendar</b><span>A flagship event each month, from AI sprints to Demo Day.</span></div>
              <div className={cx('pillar')}><i>03</i><b>Peer learning &amp; mentorship</b><span>Learn alongside peers in guided sessions led by student leads.</span></div>
              <div className={cx('pillar')}><i>04</i><b>Show your work</b><span>Present your projects live at the Demo Day &amp; Summer Showcase.</span></div>
            </Reveal>
            <Reveal className={cx('section-cta')}>
              <button type="button" className={cx('btn btn-gold')} onClick={() => openAuth('signup')}>Join the Club</button>
            </Reveal>
          </div>
        </section>

        <EventsOrbit onInspect={(item) => setDetail({ type: 'event', item })} />
        <MembersSlider onOpenMember={(item) => setDetail({ type: 'member', item })} />
        <HistoryTimeline />

        <section className={cx('section')} id="about" aria-labelledby="aboutTitle">
          <Reveal className={cx('container about-grid')}>
            <div>
              <div className={cx('eyebrow')}>About</div>
              <h2 className={cx('section-title')} id="aboutTitle">GNIOT CSE Tech Club</h2>
            </div>
            <div>
              <p className={cx('about-lead')} style={{ marginTop: 0 }}>
                A computer science student community. The 2026–27 core team has 20 members across four teams: Club Leadership, Technical, Events &amp; Operations, and Growth &amp; Marketing.
              </p>
              <p className={cx('hero-kicker')} style={{ marginTop: 20 }}>INSPIRE • IGNITE • INNOVATE</p>
              <div className={cx('section-cta')}>
                <button type="button" className={cx('btn btn-gold')} onClick={() => openAuth('signup')}>Join the Club</button>
                <a href="#members" className={cx('btn btn-secondary')}>Meet the Team</a>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className={cx('footer')}>
        <div className={cx('container footer-inner')}>
          <div><strong>GNIOT CSE TECH CLUB</strong> • Department of Computer Science &amp; Engineering</div>
          <div className={cx('footer-right')}><div className={cx('footer-tag')}>INSPIRE • IGNITE • INNOVATE</div></div>
        </div>
      </footer>

      <DetailModal detail={detail} onClose={closeDetail} />
      <AuthModal
        key={authKey}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={closeAuth}
        onLogin={onLogin}
        onSignup={onSignup}
        onGuest={onGuest}
      />
    </div>
  );
}
