"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const today = new Date().toISOString().slice(0, 10);

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The API returned an unexpected response. Check that the API server and database are running.");
  }
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

export default function HomePage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [password, setPassword] = useState("");
  const [loginRole, setLoginRole] = useState("core_admin");
  const [events, setEvents] = useState([]);
  const [eventForm, setEventForm] = useState({ title: "", eventDate: today, description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadEvents = useCallback(async () => {
    try {
      const data = await api("/api/events");
      setEvents(data.events);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    api("/api/auth/session")
      .then((data) => {
        if (data.authenticated && data.role === "admin2") {
          window.location.assign("/admin2/templates");
        } else if (data.authenticated) {
          setAuthenticated(true);
          loadEvents();
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setCheckingSession(false));
  }, [loadEvents]);

  async function signIn(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password, role: loginRole }),
      });
      setPassword("");
      if (session.role === "admin2") {
        window.location.assign("/admin2/templates");
        return;
      }
      setAuthenticated(true);
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function createEvent(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/events", { method: "POST", body: JSON.stringify(eventForm) });
      setEventForm({ title: "", eventDate: today, description: "" });
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      setAuthenticated(false);
      setEvents([]);
    } catch (err) {
      setError(err.message);
    }
  }

  if (checkingSession) {
    return <main className="screen-center"><p className="muted">Loading your workspace...</p></main>;
  }

  if (!authenticated) {
    return (
      <main className="screen-center">
        <section className="login-card">
          <div className="brand-mark">C</div>
          <p className="eyebrow">COLLEGE EVENT MANAGEMENT</p>
          <h1>{loginRole === "core_admin" ? "Certificates, without the paperwork." : "Your certificate template library."}</h1>
          <p className="muted">
            {loginRole === "core_admin"
              ? "Core Admin can manage events, attendance, email, and certificate approvals."
              : "Admin 2 can submit designs and view approved templates. Event and participant data stays private."}
          </p>
          <div className="login-role-selector" role="group" aria-label="Choose an administrator account">
            <button type="button" className={loginRole === "core_admin" ? "login-role-active" : ""}
              aria-pressed={loginRole === "core_admin"} onClick={() => { setLoginRole("core_admin"); setError(""); }}>
              <strong>Core Admin</strong><span>Full event workspace</span>
            </button>
            <button type="button" className={loginRole === "admin2" ? "login-role-active" : ""}
              aria-pressed={loginRole === "admin2"} onClick={() => { setLoginRole("admin2"); setError(""); }}>
              <strong>Admin 2</strong><span>Template library only</span>
            </button>
          </div>
          <form className="stack-form" onSubmit={signIn}>
            <label htmlFor="admin-password">{loginRole === "core_admin" ? "Core Admin password" : "Admin 2 password"}</label>
            <input id="admin-password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)} required />
            {error && <p className="error-message" role="alert">{error}</p>}
            <button className="button button-primary button-wide" disabled={busy}>
              {busy ? "Signing in..." : `Sign in as ${loginRole === "core_admin" ? "Core Admin" : "Admin 2"}`}
            </button>
          </form>
          <p className="hint">
            Set {loginRole === "core_admin" ? "ADMIN_PASSWORD" : "ADMIN2_PASSWORD"} in the project&apos;s <code>.env</code> file.
          </p>
        </section>
      </main>
    );
  }

  const totalAttendees = events.reduce((sum, event) => sum + Number(event.attendee_count), 0);
  const totalCertificates = events.reduce((sum, event) => sum + Number(event.certificate_count), 0);

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark small">C</span> Campus Certificate Desk</Link>
        <div className="topbar-actions">
          <Link className="button button-outline" href="/admin/templates">Template library</Link>
          <button className="button button-quiet" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <div className="dashboard-content">
        <div className="page-heading">
          <div><p className="eyebrow">ADMIN WORKSPACE</p><h1>Your events, all in one place.</h1>
            <p className="muted">Create an event, add participants, and issue certificates as attendance is confirmed.</p></div>
        </div>
        <section className="stat-grid" aria-label="Event totals">
          <article className="stat-card"><span>Events</span><strong>{events.length}</strong></article>
          <article className="stat-card"><span>Participants</span><strong>{totalAttendees}</strong></article>
          <article className="stat-card"><span>Certificates issued</span><strong>{totalCertificates}</strong></article>
        </section>
        <div className="content-grid">
          <section className="panel">
            <div className="section-heading"><div><p className="eyebrow">EVENTS</p><h2>Manage your events</h2></div></div>
            {events.length === 0 ? <div className="empty-state"><span className="empty-icon">✳</span><h3>No events yet</h3>
              <p className="muted">Create your first event to start tracking attendance and certificates.</p></div> :
              <div className="event-list">{events.map((event) => (
                <Link className="event-card" href={`/events/${event.id}`} key={event.id}>
                  <div className="event-date"><strong>{new Date(`${event.event_date}T00:00:00`).getDate()}</strong>
                    <span>{new Date(`${event.event_date}T00:00:00`).toLocaleDateString("en", { month: "short" })}</span></div>
                  <div className="event-info"><h3>{event.title}</h3><p>{event.description || "No description"}</p>
                    <span>{event.attended_count}/{event.attendee_count} attended · {event.certificate_count} certificates</span></div>
                  <span className="chevron">›</span>
                </Link>
              ))}</div>}
          </section>
          <aside className="panel create-panel">
            <p className="eyebrow">GET STARTED</p><h2>Create an event</h2>
            <form className="stack-form" onSubmit={createEvent}>
              <label htmlFor="event-title">Event name</label>
              <input id="event-title" value={eventForm.title} maxLength={120} required placeholder="e.g. Annual Tech Symposium"
                onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })} />
              <label htmlFor="event-date">Event date</label>
              <input id="event-date" type="date" value={eventForm.eventDate} required
                onChange={(event) => setEventForm({ ...eventForm, eventDate: event.target.value })} />
              <label htmlFor="event-description">Description <span className="optional">Optional</span></label>
              <textarea id="event-description" rows={3} maxLength={2000} placeholder="What is this event about?"
                value={eventForm.description}
                onChange={(event) => setEventForm({ ...eventForm, description: event.target.value })} />
              {error && <p className="error-message" role="alert">{error}</p>}
              <button className="button button-primary" disabled={busy}>{busy ? "Creating..." : "Create event"} <span>↗</span></button>
            </form>
          </aside>
        </div>
        <p className="footer-note">Attendance confirmation automatically creates a unique, QR-verifiable certificate.</p>
      </div>
    </main>
  );
}
