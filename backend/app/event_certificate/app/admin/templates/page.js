"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  let data;
  try {
    data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : {};
  } catch {
    throw new Error("The API returned an unexpected response.");
  }
  if (!response.ok) {
    if (response.status === 401) window.location.assign("/");
    if (response.status === 403) window.location.assign("/admin2/templates");
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

function TemplateCard({ template, busy, onReview, onDelete }) {
  const [reviewNote, setReviewNote] = useState(template.review_note || "");
  const created = new Date(template.created_at).toLocaleDateString();
  return (
    <article className="submitted-template-card">
      <div className="submitted-template-meta">
        <div>
          <span className={`template-status template-status-${template.status}`}>{template.status}</span>
          <h3>{template.display_name}</h3>
          <p className="muted">{template.file_type} · {template.category} · {template.template_key}</p>
        </div>
        <span className="count-pill">{template.assigned_event_count} events</span>
      </div>
      <div className="template-tag-list">
        {(template.tags || "").split(",").filter(Boolean).map((tag) => <span key={tag.trim()}>{tag.trim()}</span>)}
      </div>
      {template.description && <p className="template-description">{template.description}</p>}
      <p className="template-submitter">
        {template.submitted_by ? `Submitted by ${template.submitted_by}` : "No submitter name"} · {created} · {template.original_filename}
      </p>
      <img className="submitted-template-preview" alt={`${template.display_name} design preview`}
        src={`/api/certificate-templates/${template.id}/preview`} />
      <a className="download-link template-download-link" href={`/api/certificate-templates/${template.id}/file`}>
        Download original design ↓
      </a>
      {template.status === "pending" && <>
        <label className="review-note-label" htmlFor={`review-note-${template.id}`}>Review note <span className="optional">Optional</span></label>
        <input id={`review-note-${template.id}`} value={reviewNote} maxLength={500}
          placeholder="Add feedback if this design needs changes"
          onChange={(event) => setReviewNote(event.target.value)} />
        <div className="template-card-actions">
          <button className="button button-primary" disabled={busy}
            onClick={() => onReview(template, "approve", reviewNote)}>Approve for events</button>
          <button className="button button-outline" disabled={busy}
            onClick={() => onReview(template, "reject", reviewNote)}>Reject</button>
        </div>
      </>}
      {template.status === "rejected" && template.review_note &&
        <p className="template-review-note">Review note: {template.review_note}</p>}
      <button className="button-delete template-delete-button" disabled={busy || Number(template.assigned_event_count) > 0}
        title={Number(template.assigned_event_count) ? "Unassign from events before deleting" : "Delete this submission"}
        onClick={() => onDelete(template)}>
        Delete submission
      </button>
    </article>
  );
}

export default function CertificateTemplateManagementPage() {
  const [templates, setTemplates] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTemplates = useCallback(async () => {
    try {
      const data = await api("/api/certificate-templates");
      setTemplates(data.templates);
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);

  async function review(template, action, reviewNote) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/certificate-templates/${template.id}/review`, {
        method: "POST",
        body: JSON.stringify({ action, reviewNote }),
      });
      setNotice(`${template.display_name} ${action === "approve" ? "approved and available for events" : "rejected"}.`);
      await loadTemplates();
    } catch (reviewError) {
      setError(reviewError.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(template) {
    if (!window.confirm(`Delete “${template.display_name}”? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/api/certificate-templates/${template.id}`, { method: "DELETE" });
      setNotice(`${template.display_name} was deleted.`);
      await loadTemplates();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = templates.filter((template) => template.status === "pending").length;
  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark small">C</span> Campus Certificate Desk</Link>
        <Link className="button button-quiet" href="/">← Core Admin</Link>
      </header>
      <div className="dashboard-content">
        <div className="breadcrumbs"><Link href="/">Admin workspace</Link><span>/</span><span>Certificate templates</span></div>
        <div className="page-heading">
          <div><p className="eyebrow">CORE ADMIN</p><h1>Certificate template library</h1>
            <p className="muted">Review Admin 2 submissions and approve designs for event assignment.</p></div>
        </div>
        <section className="stat-grid template-stat-grid" aria-label="Template submission totals">
          <article className="stat-card"><span>Submissions</span><strong>{templates.length}</strong></article>
          <article className="stat-card"><span>Awaiting review</span><strong>{pendingCount}</strong></article>
          <article className="stat-card"><span>Approved</span><strong>{templates.filter((template) => template.status === "approved").length}</strong></article>
        </section>
        {error && <p className="error-message page-message" role="alert">{error}</p>}
        {notice && <p className="success-message page-message" role="status">{notice}</p>}
        {templates.length === 0 ? <section className="panel empty-state">
          <h3>No submitted designs yet</h3>
          <p className="muted">Admin 2 can submit PDF or image designs from the template library.</p>
        </section> : <div className="submitted-template-grid">
          {templates.map((template) => <TemplateCard key={template.id} template={template}
            busy={busy} onReview={review} onDelete={remove} />)}
        </div>}
      </div>
    </main>
  );
}
