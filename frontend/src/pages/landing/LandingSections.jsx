import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CLUB_HISTORY, MEMBERS, MONTHLY_EVENTS, TEAMS, cx, initials, pad2 } from './landingData';
import { ChevronLeft, ChevronRight, Reveal } from './LandingParts';
import { useClubData } from '../../context/ClubDataContext';

/* ============================================================== Hero */
export function Hero({ onGuest }) {
  const heroRef = useRef(null);
  const visualRef = useRef(null);
  const [evIndex, setEvIndex] = useState(0);
  const [evOut, setEvOut] = useState(false);

  // Rotate the "NEXT UP" card every 3.4s with a short fade.
  useEffect(() => {
    let swap;
    const timer = setInterval(() => {
      setEvOut(true);
      swap = setTimeout(() => {
        setEvIndex((k) => (k + 1) % MONTHLY_EVENTS.length);
        setEvOut(false);
      }, 350);
    }, 3400);
    return () => {
      clearInterval(timer);
      clearTimeout(swap);
    };
  }, []);

  const onPointerMove = (e) => {
    const r = heroRef.current.getBoundingClientRect();
    visualRef.current.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5) * 2);
    visualRef.current.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5) * 2);
  };
  const onPointerLeave = () => {
    visualRef.current.style.setProperty('--mx', 0);
    visualRef.current.style.setProperty('--my', 0);
  };

  const ev = MONTHLY_EVENTS[evIndex];
  return (
    <section
      className={cx('hero')}
      id="hero"
      aria-label="GNIOT CSE Tech Club"
      ref={heroRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div className={cx('hero-grid')}>
        <div className={cx('hero-copy')}>
          <div className={cx('hero-kicker')}>INSPIRE • IGNITE • INNOVATE</div>
          <h1 className={cx('hero-title')} id="heroTitle">
            GNIOT CSE
            <br />
            Tech Club
          </h1>
          <p className={cx('hero-motive')}>
            A student-driven community building software, AI systems and open-source projects through hands-on peer learning.
          </p>
          <div className={cx('hero-cta')}>
            <a href="#events" className={cx('btn btn-gold')}>Explore</a>
            <a href="#members" className={cx('btn btn-secondary')}>Meet the Team</a>
            {/* TEMP-GUEST: demo bypass into the student portal */}
            <button type="button" className={cx('btn btn-ghost')} onClick={onGuest}>Continue as Guest</button>
          </div>
          <div className={cx('hero-stats')}>
            <div><b>{MEMBERS.length}</b><span>Members</span></div>
            <div><b>{TEAMS.length}</b><span>Teams</span></div>
            <div><b>{MONTHLY_EVENTS.length}</b><span>Monthly highlights</span></div>
          </div>
        </div>

        <div className={cx('hero-visual')} ref={visualRef} aria-hidden="true">
          <div className={cx('hv-orb')} />
          <div className={cx('hv-ring r1')} />
          <div className={cx('hv-ring r2')} />
          <div className={cx('hv-ring r3')} />
          <div className={cx('hv-card hv-code')}>
            <div className={cx('hv-dots')}><i /><i /><i /><em>club.js</em></div>
            <pre>
              <span className={cx('ln l1')}><b className={cx('k')}>const</b> club = {'{'}</span>{'\n'}
              <span className={cx('ln l2')}>  name: <b className={cx('s')}>&quot;GNIOT CSE Tech Club&quot;</b>,</span>{'\n'}
              <span className={cx('ln l3')}>  motto: [<b className={cx('s')}>&quot;Inspire&quot;</b>, <b className={cx('s')}>&quot;Ignite&quot;</b>, <b className={cx('s')}>&quot;Innovate&quot;</b>],</span>{'\n'}
              <span className={cx('ln l4')}>  members: <b className={cx('n')}>{MEMBERS.length}</b>, teams: <b className={cx('n')}>{TEAMS.length}</b>,</span>{'\n'}
              <span className={cx('ln l5')}>{'};'}<i className={cx('cur')} /></span>
            </pre>
          </div>
          <div className={cx('hv-card hv-event')}>
            <div className={cx('hv-label')}>NEXT UP</div>
            <div className={cx('hv-ev', evOut && 'out')}>
              <span className={cx('mo')}>{ev.month}</span>
              <h4>{ev.title}</h4>
              <p>{ev.date} · {ev.venue}</p>
            </div>
          </div>
          <div className={cx('hv-card hv-team')}>
            <div className={cx('hv-avs')}>
              {MEMBERS.slice(0, 6).map((m) => (
                <span key={m.name} className={cx('hv-av')}>{initials(m.name)}</span>
              ))}
            </div>
            <div className={cx('hv-label')}>{MEMBERS.length} MEMBERS · {TEAMS.length} TEAMS</div>
          </div>
          <span className={cx('hv-chip c1')}>Web</span>
          <span className={cx('hv-chip c2')}>AI / ML</span>
          <span className={cx('hv-chip c3')}>Open Source</span>
          <span className={cx('hv-chip c4')}>Hackathons</span>
        </div>
      </div>
    </section>
  );
}


/* ============================================================== Events orbit */

/**
 * Normalise an admin-portal event (from ClubDataContext) into the orbit shape.
 * Falls back to the static MONTHLY_EVENTS when the context list is empty.
 */
function normaliseEvent(ev, idx) {
  const monthMatch = String(ev.date || '').match(/^([A-Za-z]{3})/);
  const month = monthMatch ? monthMatch[1].toUpperCase() : `EV${idx + 1}`;
  return {
    month,
    title: ev.title || '',
    date: ev.date || '',
    venue: ev.venue || '',
    track: ev.category || 'General',
    summary: ev.summary || '',
    details: '',
  };
}

export function EventsOrbit({ onInspect }) {
  const { events: contextEvents } = useClubData();

  const DISPLAY_EVENTS =
    contextEvents && contextEvents.length > 0
      ? contextEvents.map(normaliseEvent)
      : MONTHLY_EVENTS;

  const N_EVENTS = DISPLAY_EVENTS.length || 1;
  const STEP_DEG = 360 / N_EVENTS;

  const ringRef = useRef(null);
  const [active, setActive] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [geo, setGeo] = useState({ tile: 132, r: 180, compact: false });

  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    const layout = () => {
      const W = ring.clientWidth;
      if (!W) return;
      const tile = Math.min(136, Math.round(W * 0.28));
      setGeo({ tile, r: W * 0.355, compact: tile < 108 });
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(ring);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (active >= N_EVENTS) setActive(Math.max(0, N_EVENTS - 1));
  }, [N_EVENTS, active]);

  const go = useCallback(
    (next) => {
      const target = ((next % N_EVENTS) + N_EVENTS) % N_EVENTS;
      let d = (target - active + N_EVENTS) % N_EVENTS;
      if (d > N_EVENTS / 2) d -= N_EVENTS;
      setRotation((r) => r - d * STEP_DEG);
      setActive(target);
    },
    [active, N_EVENTS, STEP_DEG]
  );

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
  };

  const ev = DISPLAY_EVENTS[active] || {};
  return (
    <section className={cx('section')} id="events" aria-labelledby="eventsTitle">
      <div className={cx('container')}>
        <Reveal className={cx('section-head')}>
          <div>
            <div className={cx('eyebrow')}>Monthly Event Orbit</div>
            <h2 className={cx('section-title')} id="eventsTitle">Monthly Event Highlights</h2>
          </div>
          <p className={cx('section-sub')}>
            Rotate the orbit with the arrows beside it, pick a chip, or click a tile to inspect each event.
          </p>
        </Reveal>

        <Reveal className={cx('orbit-stage')}>
          <div className={cx('orbit-layout')}>
            <div className={cx('orbit-arena')} role="group" aria-roledescription="carousel" aria-label="Monthly events orbit" onKeyDown={onKeyDown}>
              <button type="button" className={cx('icon-btn')} aria-label="Previous event" onClick={() => go(active - 1)}>
                <ChevronLeft />
              </button>
              <div
                className={cx('orbit-ring', geo.compact && 'compact')}
                ref={ringRef}
                style={{ '--tile': `${geo.tile}px`, '--r': `${geo.r}px` }}
              >
                <div className={cx('orbit-track')} aria-hidden="true" />
                <div className={cx('orbit-core')} aria-hidden="true">
                  <b>{pad2(active + 1)}</b>
                  <span>of {pad2(N_EVENTS)}</span>
                </div>
                <div className={cx('orbit-rotator')} style={{ transform: `rotate(${rotation}deg)` }}>
                  {DISPLAY_EVENTS.map((m, i) => {
                    const a = (i / N_EVENTS) * 2 * Math.PI - Math.PI / 2;
                    const on = i === active;
                    return (
                      <div
                        key={`${m.month}-${i}`}
                        className={cx('orbit-slot', on && 'is-active')}
                        style={{ transform: `translate(${Math.cos(a) * geo.r}px, ${Math.sin(a) * geo.r}px)` }}
                      >
                        <button
                          type="button"
                          className={cx('month-tile')}
                          aria-label={`${m.month}: ${m.title}, ${m.date}`}
                          aria-current={on ? 'true' : undefined}
                          style={{ transform: `rotate(${-rotation}deg)${on ? ' scale(1.08)' : ''}` }}
                          onClick={() => (on ? onInspect(m) : go(i))}
                        >
                          <span className={cx('month-code')}>{m.month}</span>
                          <div>
                            <div className={cx('month-tile-title')}>{m.title}</div>
                            <div className={cx('month-tile-date')}>{m.date}</div>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
              <button type="button" className={cx('icon-btn')} aria-label="Next event" onClick={() => go(active + 1)}>
                <ChevronRight />
              </button>
            </div>

            <div className={cx('orbit-card')} aria-live="polite">
              <div className={cx('badge')}>{ev.month} • {ev.date}</div>
              <h3 className={cx('orbit-headline')}>{ev.title}</h3>
              <p className={cx('orbit-summary')}>{ev.summary}</p>
              <div className={cx('month-pills')} role="group" aria-label="Select event">
                {DISPLAY_EVENTS.map((m, i) => (
                  <button
                    key={`${m.month}-pill-${i}`}
                    type="button"
                    className={cx('month-pill', i === active && 'is-active')}
                    aria-pressed={i === active}
                    aria-label={`Show ${m.month}: ${m.title}`}
                    onClick={() => go(i)}
                  >
                    {m.month}
                  </button>
                ))}
              </div>
              <button type="button" className={cx('btn btn-gold')} onClick={() => onInspect(ev)}>Inspect Event</button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ============================================================== Members */
export function MembersSlider({ onOpenMember }) {
  const trackRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [nav, setNav] = useState({ prev: true, next: false, noOverflow: false });

  const update = useCallback(() => {
    const t = trackRef.current;
    if (!t) return;
    const max = t.scrollWidth - t.clientWidth;
    setNav({ prev: t.scrollLeft <= 2, next: t.scrollLeft >= max - 2, noOverflow: max <= 2 });
  }, []);

  useEffect(() => {
    const ro = new ResizeObserver(update);
    ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [update]);

  // New filter: jump back to the start and recompute the arrow states.
  useLayoutEffect(() => {
    trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    update();
  }, [filter, update]);

  const step = () => Math.max(200, trackRef.current.clientWidth * 0.8);
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const cards = [...trackRef.current.querySelectorAll('[data-member-card]')];
    const i = cards.indexOf(document.activeElement);
    if (i < 0) return;
    const t = cards[i + (e.key === 'ArrowRight' ? 1 : -1)];
    if (t) {
      e.preventDefault();
      t.focus();
    }
  };

  const chips = [
    { id: 'all', label: 'All', n: MEMBERS.length },
    ...TEAMS.map((t) => ({ id: t.id, label: t.short, n: t.members.length })),
  ];

  return (
    <section className={cx('section')} id="members" aria-labelledby="membersTitle">
      <div className={cx('container')}>
        <Reveal className={cx('section-head')}>
          <div>
            <div className={cx('eyebrow')}>2026–27 Roster</div>
            <h2 className={cx('section-title')} id="membersTitle">Current Members</h2>
          </div>
          <p className={cx('section-sub')}>
            The official core team across leadership, technical, events &amp; operations, and growth &amp; marketing.
          </p>
        </Reveal>

        <Reveal className={cx('group-chips')} role="group" aria-label="Filter members by team">
          {chips.map((c) => (
            <button key={c.id} type="button" className={cx('chip')} aria-pressed={c.id === filter} onClick={() => setFilter(c.id)}>
              {c.label}
              <small>{c.n}</small>
            </button>
          ))}
        </Reveal>

        <Reveal className={cx('slider', nav.noOverflow && 'no-overflow')}>
          <button
            type="button"
            className={cx('icon-btn')}
            aria-label="Scroll members left"
            disabled={nav.prev}
            onClick={() => trackRef.current.scrollBy({ left: -step(), behavior: 'smooth' })}
          >
            <ChevronLeft />
          </button>
          <div
            className={cx('members-track')}
            ref={trackRef}
            role="group"
            aria-label="Club members"
            onScroll={() => requestAnimationFrame(update)}
            onKeyDown={onKeyDown}
          >
            {TEAMS.map((t, ti) =>
              filter !== 'all' && filter !== t.id ? null : (
                <TeamGroup key={t.id} team={t} index={ti} onOpenMember={onOpenMember} />
              )
            )}
          </div>
          <button
            type="button"
            className={cx('icon-btn')}
            aria-label="Scroll members right"
            disabled={nav.next}
            onClick={() => trackRef.current.scrollBy({ left: step(), behavior: 'smooth' })}
          >
            <ChevronRight />
          </button>
        </Reveal>
      </div>
    </section>
  );
}

function TeamGroup({ team, index, onOpenMember }) {
  return (
    <>
      <div className={cx('group-marker')}>
        <b>{pad2(index + 1)}</b>
        <span>{team.name}</span>
        <small>{team.members.length} members</small>
      </div>
      {MEMBERS.filter((m) => m.teamId === team.id).map((m) => (
        <button
          key={m.name}
          type="button"
          data-member-card
          className={cx('member-card')}
          aria-label={`${m.name}, ${m.role}, ${m.team}. Open profile`}
          onClick={() => onOpenMember(m)}
        >
          <div className={cx('member-portrait')}>
            <span className={cx('team-tag')}>{m.team}</span>
            <div className={cx('avatar')} aria-hidden="true">{initials(m.name)}</div>
          </div>
          <div className={cx('member-body')}>
            <div className={cx('member-role')}>{m.role}</div>
            <div className={cx('member-name')}>{m.name}</div>
            <div className={cx('member-hint')}>View profile →</div>
          </div>
        </button>
      ))}
    </>
  );
}

/* ============================================================== History */
export function HistoryTimeline() {
  const [active, setActive] = useState(CLUB_HISTORY.length - 1);
  return (
    <section className={cx('section history-band')} id="history" aria-labelledby="historyTitle">
      <div className={cx('container')}>
        <Reveal className={cx('section-head')}>
          <div>
            <div className={cx('eyebrow')}>Club Timeline</div>
            <h2 className={cx('section-title')} id="historyTitle">Club History</h2>
          </div>
          <p className={cx('section-sub')}>
            Scroll across the milestones to trace how the club grew from a study circle into a builder community.
          </p>
        </Reveal>
        <Reveal className={cx('timeline-scroll')} tabIndex={0} aria-label="Club history timeline">
          <div className={cx('timeline-row')}>
            <div className={cx('timeline-rail')} aria-hidden="true" />
            {CLUB_HISTORY.map((h, i) => (
              <button
                key={h.year}
                type="button"
                className={cx('milestone', i === active && 'is-active')}
                aria-pressed={i === active}
                onClick={() => setActive(i)}
              >
                <span className={cx('milestone-node')}>
                  <span className={cx('milestone-dot')} aria-hidden="true" />
                  <span className={cx('milestone-year')}>{h.year}</span>
                </span>
                <span className={cx('milestone-card')}>
                  <span className={cx('milestone-title')} style={{ display: 'block' }}>{h.title}</span>
                  <span className={cx('milestone-desc')} style={{ display: 'block' }}>{h.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
