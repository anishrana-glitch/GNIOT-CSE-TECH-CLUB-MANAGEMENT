import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../../../context/ToastContext';
import { useAuth } from '../../../../context/AuthContext';
import {
  ACTION, DONE_TXT, MK, MONTH_STORE_KEY, N, STATUS_TXT,
  art, clamp, flagship, fmt, isSoundOn, labelOf, loadActed, monthEvents, range,
  saveActed, setSoundOn, sfx, startIndex, status,
} from './monthlyEventsData';
import './monthlyEvents.css';

const ChevronLeft = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);
const ChevronRight = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
);

/* ===================================================== ambient canvas */
const TOKENS = ['{ }', '</>', 'git', '$_', '24h', 'AI', 'PR', '=>', '//', '0x1F'];

function AmbientCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const cx = cv.getContext('2d');
    if (!cx) return undefined;
    const ptr = { x: -999, y: -999 };
    const rip = [];
    let W = 0;
    let H = 0;
    let P = [];
    let T = [];
    let col = '#FF7A00';
    let gold = '#FFB000';
    let f = 0;
    let raf = 0;
    const readColours = () => {
      const cs = getComputedStyle(document.documentElement);
      const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fb);
      col = hex(cs.getPropertyValue('--orange'), col);
      gold = hex(cs.getPropertyValue('--gold'), gold);
    };
    const size = () => {
      const r = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * r;
      cv.height = H * r;
      cx.setTransform(r, 0, 0, r, 0, 0);
      P = Array.from({ length: Math.min(70, Math.round((W * H) / 22000)) }, () => ({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2,
        r: Math.random() * 1.3 + 0.6, z: Math.random() * 0.8 + 0.2,
      }));
      T = Array.from({ length: W < 700 ? 6 : 13 }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H, vy: -(Math.random() * 0.12 + 0.05), s: Math.random() * 8 + 12,
        t: TOKENS[i % TOKENS.length], a: Math.random() * 6,
      }));
    };
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      f++;
      if (f % 90 === 1) readColours();
      cx.clearRect(0, 0, W, H);
      if (ptr.x > -900) {
        const g = cx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 230);
        g.addColorStop(0, `${col}26`);
        g.addColorStop(1, `${col}00`);
        cx.fillStyle = g;
        cx.fillRect(ptr.x - 230, ptr.y - 230, 460, 460);
      }
      const pos = P.map((p) => {
        p.x += p.vx;
        p.y += p.vy;
        const dx = p.x - ptr.x;
        const dy = p.y - ptr.y;
        const d = dx * dx + dy * dy;
        if (d < 16000) {
          const k = (1 - d / 16000) * 0.05;
          p.x += dx * k;
          p.y += dy * k;
        }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10;
        if (p.y > H + 10) p.y = -10;
        return [p.x, (((p.y - window.scrollY * 0.06 * p.z) % H) + H) % H, p];
      });
      cx.strokeStyle = col;
      cx.lineWidth = 0.6;
      for (let i = 0; i < pos.length; i++) {
        for (let j = i + 1; j < pos.length; j++) {
          const dx = pos[i][0] - pos[j][0];
          const dy = pos[i][1] - pos[j][1];
          const d = dx * dx + dy * dy;
          if (d < 12100) {
            cx.globalAlpha = (1 - d / 12100) * 0.16;
            cx.beginPath();
            cx.moveTo(pos[i][0], pos[i][1]);
            cx.lineTo(pos[j][0], pos[j][1]);
            cx.stroke();
          }
        }
      }
      cx.fillStyle = col;
      for (const [x, y, p] of pos) {
        cx.globalAlpha = 0.25 + 0.25 * p.z;
        cx.beginPath();
        cx.arc(x, y, p.r, 0, 6.283);
        cx.fill();
      }
      cx.fillStyle = gold;
      for (const t of T) {
        t.y += t.vy;
        if (t.y < -30) {
          t.y = H + 30;
          t.x = Math.random() * W;
        }
        cx.globalAlpha = 0.1 + 0.05 * Math.sin(f / 70 + t.a);
        cx.font = `500 ${t.s}px "JetBrains Mono",monospace`;
        cx.fillText(t.t, t.x, t.y);
      }
      cx.strokeStyle = gold;
      cx.lineWidth = 1.2;
      for (let i = rip.length; i--;) {
        const r = rip[i];
        r.r += 3.4;
        r.a -= 0.017;
        if (r.a <= 0) {
          rip.splice(i, 1);
          continue;
        }
        cx.globalAlpha = r.a;
        cx.beginPath();
        cx.arc(r.x, r.y, r.r, 0, 6.283);
        cx.stroke();
      }
      cx.globalAlpha = 1;
    };
    const onMove = (e) => {
      ptr.x = e.clientX;
      ptr.y = e.clientY;
    };
    const onLeave = () => {
      ptr.x = -999;
      ptr.y = -999;
    };
    const onDown = (e) => rip.push({ x: e.clientX, y: e.clientY, r: 0, a: 0.4 });
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('resize', size);
    size();
    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', size);
    };
  }, []);
  return <canvas ref={ref} className="me-fx" aria-hidden="true" />;
}

/* ===================================================== shared shell (toolbar + canvas) */
function Shell({ children }) {
  const [soundOn, setSound] = useState(isSoundOn);
  const toggle = () => {
    const on = !soundOn;
    setSoundOn(on);
    setSound(on);
    if (on) sfx.ok();
  };
  return (
    <div className="me-root">
      <AmbientCanvas />
      <div className="me-bar">
        <div className="me-bar-title">GNIOT CSE TECH CLUB<small>MONTHLY EVENTS</small></div>
        <button type="button" className="me-sfx" aria-pressed={soundOn} aria-label="Toggle sound effects" onClick={toggle}>♪</button>
      </div>
      {children}
    </div>
  );
}

/* ===================================================== view A: month fan */
const initialIndex = () => {
  try {
    const s = sessionStorage.getItem(MONTH_STORE_KEY);
    if (s !== null && !Number.isNaN(+s)) return clamp(+s, 0, N - 1);
  } catch {
    // ignore
  }
  return startIndex();
};
const monthPath = (k) => `/student/events/${k}`;

function Fan() {
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const frameRefs = useRef([]);
  const api = useRef({ goIdx: () => {}, curIndex: () => 0 });
  const [initial] = useState(initialIndex);
  const [active, setActive] = useState(initial);
  const [introIdx, setIntroIdx] = useState(initial);
  const [swap, setSwap] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    const frames = frameRefs.current;
    const a = { cur: initial, tgt: initial, raf: 0, shown: initial, swapT: 0 };

    // Scroll geometry: the stage sticks under the portal header while the tall wrapper scrolls past.
    const metrics = () => {
      const top = parseFloat(getComputedStyle(stage).top) || 0;
      const span = Math.max(1, wrap.offsetHeight - stage.offsetHeight);
      const start = window.scrollY + wrap.getBoundingClientRect().top - top;
      return { span, start };
    };
    const yOf = (i) => {
      const { span, start } = metrics();
      return start + (i / Math.max(1, N - 1)) * span;
    };

    const showActive = (i) => {
      if (i === a.shown) return;
      a.shown = i;
      sfx.tick();
      setActive(i);
      setSwap(true);
      clearTimeout(a.swapT);
      a.swapT = setTimeout(() => {
        setIntroIdx(i);
        setSwap(false);
      }, 160);
    };

    const layout = () => {
      if (!frames[0]) return;
      const fw = frames[0].offsetWidth;
      const step = fw * (window.innerWidth < 700 ? 0.9 : 1.2);
      frames.forEach((fr, i) => {
        if (!fr) return;
        const d = i - a.cur;
        const ad = Math.abs(d);
        const s = Math.sign(d);
        const x = s * (Math.min(ad, 1) * step + Math.max(0, ad - 1) * step * 0.92);
        const rot = clamp(d, -2.4, 2.4) * 12;
        const y = ad * ad * 20;
        fr.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px)) rotate(${rot.toFixed(2)}deg) scale(${(1 - 0.09 * Math.min(ad, 2.2)).toFixed(3)})`;
        fr.style.opacity = Math.max(0.35, 1 - 0.2 * ad).toFixed(3);
        fr.style.zIndex = String(100 - Math.round(ad * 10));
      });
      showActive(clamp(Math.round(a.cur), 0, N - 1));
    };

    const tick = () => {
      a.raf = 0;
      a.cur += (a.tgt - a.cur) * 0.16;
      if (Math.abs(a.tgt - a.cur) < 0.002) a.cur = a.tgt;
      layout();
      if (a.cur !== a.tgt) a.raf = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      const { span, start } = metrics();
      a.tgt = clamp((window.scrollY - start) / span) * (N - 1);
      if (!a.raf) a.raf = requestAnimationFrame(tick);
    };
    // Scroll position is the single source of truth: arrows, clicks and keys just move the page.
    const goIdx = (i) => window.scrollTo({ top: yOf(clamp(i, 0, N - 1)), behavior: 'smooth' });
    const openMonth = (i) => {
      try {
        sessionStorage.setItem(MONTH_STORE_KEY, String(i));
      } catch {
        // ignore
      }
      navigate(monthPath(MK[i]));
    };
    api.current = { goIdx, openMonth, curIndex: () => Math.round(a.cur), tgtIndex: () => Math.round(a.tgt) };

    const onResize = () => {
      window.scrollTo({ top: yOf(Math.round(a.tgt)), behavior: 'instant' });
      onScroll();
      layout();
    };
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goIdx(Math.round(a.tgt) - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goIdx(Math.round(a.tgt) + 1);
      } else if (e.key === 'Enter' && document.activeElement === document.body) {
        openMonth(Math.round(a.cur));
      }
    };

    wrap.style.setProperty('--n', String(N - 1));
    window.scrollTo({ top: yOf(initial), behavior: 'instant' });
    layout();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    document.fonts?.ready.then(layout);
    return () => {
      cancelAnimationFrame(a.raf);
      clearTimeout(a.swapT);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [initial, navigate]);

  const k = MK[introIdx];
  const e = flagship(k);
  const L = labelOf(k);
  return (
    <div className="me-view-fan">
      <div className="me-wrap" ref={wrapRef}>
        <div className="me-stage" ref={stageRef}>
          <div key={active} className="me-ghost" aria-hidden="true">{labelOf(MK[active]).mon}</div>
          <div className="me-frames" role="list" aria-label="Months">
            <button
              type="button"
              className="me-arrow me-prev"
              aria-label="Previous month"
              aria-disabled={active === 0}
              onClick={() => api.current.goIdx(api.current.tgtIndex() - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              className="me-arrow me-next"
              aria-label="Next month"
              aria-disabled={active === N - 1}
              onClick={() => api.current.goIdx(api.current.tgtIndex() + 1)}
            >
              <ChevronRight />
            </button>
            {MK.map((mk, i) => {
              const ev = flagship(mk);
              return (
                <button
                  key={mk}
                  type="button"
                  ref={(el) => {
                    frameRefs.current[i] = el;
                  }}
                  className="me-frame"
                  style={{ '--i': i }}
                  role="listitem"
                  aria-label={`${labelOf(mk).long}: ${ev.title}`}
                  aria-current={i === active ? 'true' : undefined}
                  onClick={() => (i === api.current.curIndex() ? api.current.openMonth(i) : api.current.goIdx(i))}
                >
                  <img src={art(ev)} alt="" draggable="false" />
                  <span className="me-lbl">{labelOf(mk).short}</span>
                </button>
              );
            })}
          </div>
          <div className={`me-intro${swap ? ' me-swap' : ''}`} aria-live="polite">
            <div className="me-kick">{L.upper} / FEATURED EVENT</div>
            <h1>{e.title}</h1>
            <p className="me-meta">{range(e)} · {e.venue} · {e.track}</p>
            <Link
              className="me-cta"
              to={monthPath(k)}
              onClick={() => {
                try {
                  sessionStorage.setItem(MONTH_STORE_KEY, String(introIdx));
                } catch {
                  // ignore
                }
              }}
            >
              View {L.month} events
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===================================================== view B: month directory + details panel */
function Directory({ mk }) {
  const { showToast } = useToast();
  const { isGuest } = useAuth();
  const navigate = useNavigate();
  const [cat, setCat] = useState('All');
  const [sel, setSel] = useState(() => flagship(mk)?.id ?? null);
  const [open, setOpen] = useState(false);
  const [acted, setActed] = useState(loadActed);
  const lastCard = useRef(null);
  const closeBtn = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    sfx.open();
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      sessionStorage.setItem(MONTH_STORE_KEY, String(MK.indexOf(mk)));
    } catch {
      // ignore
    }
  }, [mk]);

  // Panel: lock page scroll, Escape to close, focus the close button; restore focus on close.
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (panelRef.current) panelRef.current.scrollTop = 0;
    const t = setTimeout(() => closeBtn.current?.focus({ preventScroll: true }), 60);
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      if (lastCard.current && document.contains(lastCard.current)) lastCard.current.focus({ preventScroll: true });
    };
  }, [open]);

  const all = monthEvents(mk);
  const shownEvents = all.filter((e) => cat === 'All' || e.cat === cat);
  const cats = ['All', ...new Set(all.map((e) => e.cat))];
  const activeCount = all.filter((e) => status(e) !== 'completed').length;
  const selId = shownEvents.find((e) => e.id === sel) ? sel : shownEvents[0]?.id ?? null;
  const groups = ['ongoing', 'upcoming', 'completed']
    .map((g) => [g, shownEvents.filter((e) => status(e) === g)])
    .filter(([, L]) => L.length);
  const ev = all.find((x) => x.id === selId);

  const act = () => {
    const st = status(ev);
    if (st === 'upcoming' && ev.registrationUrl) {
      window.open(ev.registrationUrl, '_blank', 'noopener');
      return;
    }
    const next = { ...acted, [ev.id]: !acted[ev.id] };
    setActed(next);
    saveActed(next);
    if (next[ev.id]) sfx.ok();
    else sfx.chip();
    showToast(
      !next[ev.id]
        ? 'Cancelled'
        : st === 'upcoming'
          ? `Registered for ${ev.title}`
          : st === 'ongoing'
            ? `Checked in to ${ev.title}`
            : 'The recap for this event is not available yet'
    );
  };
  const copyLink = () => {
    const u = `${window.location.origin}${monthPath(mk)}`;
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject())
      .then(() => showToast('Link copied'))
      .catch(() => showToast(u));
  };
  const nativeShare = () => navigator.share({ title: ev.title, text: ev.summary, url: `${window.location.origin}${monthPath(mk)}` }).catch(() => {});

  const st = ev ? status(ev) : null;
  const done = ev ? !!acted[ev.id] : false;
  const avail = st === 'upcoming' ? 'Open' : st === 'ongoing' ? 'Check-in open' : 'Closed';

  return (
    <div className="me-view-month">
      <div className="me-ghostm" aria-hidden="true">{labelOf(mk).mon}</div>
      <Link className="me-back" to="/student/events">← ALL MONTHS</Link>
      <div className="me-mh">
        <h2>{labelOf(mk).long}</h2>
        <p>{activeCount} ACTIVE · {all.length} TOTAL</p>
      </div>
      <div className="me-filters" role="group" aria-label="Filter by category">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            className="me-chip"
            aria-pressed={c === cat}
            onClick={() => {
              sfx.chip();
              setCat(c);
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="me-layout">
        <div>
          {groups.length ? (
            groups.map(([g, L]) => (
              <section key={g} className="me-grp">
                <h3>{STATUS_TXT[g]}</h3>
                <div className="me-grid">
                  {L.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className="me-card"
                      aria-current={e.id === selId}
                      onClick={(evt) => {
                        sfx.tick();
                        lastCard.current = evt.currentTarget;
                        setSel(e.id);
                        setOpen(true);
                      }}
                    >
                      <div className="me-cimg">
                        <img src={art(e, true)} alt="" />
                        <span className="me-pill me-s">{STATUS_TXT[g]}</span>
                        {e.price && <span className="me-pill me-p">{e.price}</span>}
                      </div>
                      <h4>{e.title}</h4>
                      <div className="me-cm"><b>{e.cat}</b><span>{range(e)}</span><span>{e.venue}</span></div>
                      <p>{e.summary}</p>
                    </button>
                  ))}
                </div>
              </section>
            ))
          ) : (
            <p className="me-empty">No {cat === 'All' ? '' : `${cat.toLowerCase()} `}events this month.</p>
          )}
        </div>
      </div>

      {createPortal(
        <div className="me-root me-portal">
          <div className={`me-scrim${open ? ' me-on' : ''}`} onClick={() => setOpen(false)} />
          <aside
            ref={panelRef}
            className={`me-panel${open ? ' me-open' : ''}`}
            aria-label="Event details"
            role="dialog"
            aria-modal="true"
            aria-hidden={!open}
          >
            {ev ? (
              <>
                <div className="me-pbar">
                  <button ref={closeBtn} type="button" className="me-pclose" aria-label="Close details" onClick={() => setOpen(false)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </div>
                <div className="me-pgrid">
                  <div className="me-pl">
                    <div className="me-pcover"><img src={art(ev, true)} alt="" /></div>
                    <h4>{ev.title}</h4>
                    <p className="me-desc">{ev.summary} {ev.details}</p>
                    <div className="me-tags">
                      <span className="me-tag">{ev.cat}</span>
                      <span className="me-tag">{ev.track}</span>
                      <span className="me-tag">{STATUS_TXT[st]}</span>
                      {ev.sample && <span className="me-tag">Sample</span>}
                    </div>
                    <div className="me-sh">SHARE THIS EVENT</div>
                    <div className="me-shr">
                      <button type="button" onClick={copyLink}>Copy link</button>
                      {typeof navigator !== 'undefined' && navigator.share && <button type="button" onClick={nativeShare}>Share…</button>}
                    </div>
                  </div>
                  <div className="me-pr">
                    <div className="me-sh">EVENT DETAILS</div>
                    <dl>
                      <div><dt>START DATE</dt><dd>{fmt(ev.start)}</dd></div>
                      <div><dt>END DATE</dt><dd>{fmt(ev.end)}</dd></div>
                      <div><dt>START TIME</dt><dd>{ev.startTime || 'To be announced'}</dd></div>
                      <div><dt>END TIME</dt><dd>{ev.endTime || 'To be announced'}</dd></div>
                      <div><dt>STATUS</dt><dd>{STATUS_TXT[st]}</dd></div>
                      <div><dt>VENUE</dt><dd>{ev.venue}</dd></div>
                      <div><dt>REGISTRATION</dt><dd>{avail}</dd></div>
                    </dl>
                    {isGuest ? (
                      <div style={{ marginTop: 18, padding: '14px 16px', borderRadius: 14, border: '1px dashed var(--line, rgba(255,255,255,.18))', textAlign: 'center' }}>
                        <div style={{ fontSize: '1.3rem', marginBottom: 6 }}>🔒</div>
                        <p style={{ margin: '0 0 10px', fontSize: '0.82rem', opacity: 0.75 }}>
                          Event registration requires a verified student account.
                        </p>
                        <button
                          type="button"
                          style={{ padding: '8px 20px', borderRadius: 999, background: 'linear-gradient(90deg,var(--gold,#FFB000),var(--orange,#FF7A00))', color: '#111', fontWeight: 700, fontSize: '0.78rem', border: 0, cursor: 'pointer' }}
                          onClick={() => navigate('/')}
                        >
                          Sign Up / Log In
                        </button>
                      </div>
                    ) : (
                      <button type="button" className={`me-act${done ? ' me-done' : ''}`} onClick={act}>
                        {done ? DONE_TXT[st] : ACTION[st]}
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="me-empty">Select an event to see its details.</p>
            )}
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}

/* ===================================================== routes */
export function MonthlyEvents() {
  return (
    <Shell>
      <Fan />
    </Shell>
  );
}

export function MonthlyEventsMonth() {
  const { month } = useParams();
  if (!MK.includes(month)) return <Navigate to="/student/events" replace />;
  return (
    <Shell>
      <Directory key={month} mk={month} />
    </Shell>
  );
}

