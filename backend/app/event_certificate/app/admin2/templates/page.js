"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, credentials: "include" });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The API returned an unexpected response.");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) window.location.assign("/");
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

export default function Admin2TemplateLibraryPage() {
  const [templates, setTemplates] = useState([]);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");

  const loadTemplates = useCallback(async () => {
    try {
      const data = await api("/api/certificate-templates/approved");
      setTemplates(data.templates);
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  useEffect(() => {
    api("/api/auth/session")
      .then((session) => {
        if (!session.authenticated) {
          window.location.assign("/");
          return;
        }
        if (session.role !== "admin2") {
          window.location.assign("/");
          return;
        }
        setAuthorized(true);
        loadTemplates();
      })
      .catch((accessError) => setError(accessError.message))
      .finally(() => setCheckingAccess(false));
  }, [loadTemplates]);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      window.location.assign("/");
    } catch (signOutError) {
      setError(signOutError.message);
    }
  }

  if (checkingAccess) {
    return <main className="screen-center"><p className="muted">Checking Admin 2 access...</p></main>;
  }
  if (!authorized) {
    return <main className="screen-center"><section className="login-card">
      <p className="error-message" role="alert">{error || "Admin 2 sign-in is required."}</p>
      <Link className="button button-primary" href="/">Back to sign in</Link>
    </section></main>;
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/admin2/templates"><span className="brand-mark small">C</span> Template Library</Link>
        <button className="button button-quiet" onClick={signOut}>Sign out</button>
      </header>
      <div className="dashboard-content">
        <div className="breadcrumbs"><span>Admin 2</span><span>/</span><span>Template library</span></div>
        <div className="page-heading">
          <div>
            <p className="eyebrow">ADMIN 2</p>
            <h1>Certificate template library</h1>
            <p className="muted">Browse approved designs or submit a new PDF or image for Core Admin review.</p>
          </div>
          <Link className="button button-primary" href="/admin2/templates/submit">Submit a template ↑</Link>
        </div>
        {error && <p className="error-message page-message" role="alert">{error}</p>}
        {templates.length === 0 ? <section className="panel empty-state">
          <h3>No approved templates yet</h3>
          <p className="muted">Submit a one-page PDF. It will appear here after Core Admin approves it.</p>
          <Link className="button button-primary" href="/admin2/templates/submit">Submit a template</Link>
        </section> : <>
          <section className="stat-grid template-stat-grid" aria-label="Approved template totals">
            <article className="stat-card"><span>Approved templates</span><strong>{templates.length}</strong></article>
          </section>
          <div className="submitted-template-grid">
            {templates.map((template) => <article className="submitted-template-card" key={template.id}>
              <div className="submitted-template-meta">
                <div>
                  <span className="template-status template-status-approved">Approved</span>
                  <h3>{template.display_name}</h3>
                  <p className="muted">{template.file_type} · {template.category} · {template.template_key}</p>
                </div>
              </div>
              <div className="template-tag-list">
                {(template.tags || "").split(",").filter(Boolean).map((tag) =>
                  <span key={tag.trim()}>{tag.trim()}</span>)}
              </div>
              {template.description && <p className="template-description">{template.description}</p>}
              <img className="submitted-template-preview" alt={`${template.display_name} design preview`}
                src={`/api/certificate-templates/${template.id}/preview`} />
              <a className="download-link template-download-link" href={`/api/certificate-templates/${template.id}/file`}>
                Download original design ↓
              </a>
            </article>)}
          </div>
        </>}
      </div>
    </main>
  );
}
