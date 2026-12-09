"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

function toSnakeCase(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120)
    .replace(/_+$/g, "");
}

export default function SubmitCertificateTemplatePage() {
  const [form, setForm] = useState({
    displayName: "",
    category: "participation",
    tags: "",
    description: "",
    submittedBy: "",
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((response) => response.json())
      .then((session) => {
        if (!session.authenticated) {
          window.location.assign("/");
        } else if (session.role !== "admin2") {
          window.location.assign("/");
        } else {
          setAuthorized(true);
        }
      })
      .catch(() => setError("Could not verify your session. Return to sign in and try again."));
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF, PNG, or JPEG certificate template.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("The template must be 8 MB or smaller.");
      return;
    }
    const body = new FormData();
    body.append("template", file);
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/certificate-templates/submissions", {
        method: "POST",
        credentials: "include",
        body,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not submit the template.");
      }
      setNotice(`“${data.name}” was submitted for Core Admin review. Template key: ${data.templateKey}.`);
      setForm({ displayName: "", category: "participation", tags: "", description: "", submittedBy: "" });
      setFile(null);
      event.target.reset();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  const templateKey = toSnakeCase(form.displayName);

  if (!authorized && !error) {
    return <main className="screen-center"><p className="muted">Checking Admin 2 access...</p></main>;
  }
  if (!authorized) {
    return <main className="screen-center"><section className="login-card">
      <p className="error-message" role="alert">{error}</p>
      <Link className="button button-primary" href="/">Back to sign in</Link>
    </section></main>;
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark small">C</span> Campus Certificate Desk</Link>
        <Link className="button button-quiet" href="/admin2/templates">← Template library</Link>
      </header>
      <div className="dashboard-content template-submit-content">
        <div className="breadcrumbs"><Link href="/admin2/templates">Admin 2</Link><span>/</span><span>Submit template</span></div>
        <div className="page-heading">
          <div>
            <p className="eyebrow">ADMIN 2 · MEDIA TEAM</p>
            <h1>Submit a certificate design</h1>
            <p className="muted">Upload a PDF or image design. Core Admin will review it before it can be assigned to an event.</p>
          </div>
        </div>
        <section className="panel template-submit-panel">
          <form className="stack-form" onSubmit={submit}>
            <label htmlFor="submitted-template-file">Certificate design</label>
            <input id="submitted-template-file" type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required
              onChange={(event) => setFile(event.target.files?.[0] || null)} />
            <p className="template-requirements">PDF (one page), PNG, or JPEG · up to 8 MB · images should be landscape. Keep clear space for recipient, event, date, QR, and certificate ID.</p>

            <label htmlFor="template-display-name">Certificate name</label>
            <input id="template-display-name" value={form.displayName} maxLength={120} required
              placeholder="e.g. Annual Tech Symposium"
              onChange={(event) => setForm({ ...form, displayName: event.target.value })} />
            <div className="template-key-preview">
              <span>Generated template key</span><code>{templateKey || "certificate_name"}</code>
            </div>

            <label htmlFor="template-category">Category</label>
            <select id="template-category" value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}>
              <option value="participation">Participation</option>
              <option value="workshop">Workshop</option>
              <option value="volunteer">Volunteer</option>
              <option value="achievement">Achievement</option>
              <option value="other">Other</option>
            </select>

            <label htmlFor="template-tags">Tags <span className="optional">Optional · comma separated</span></label>
            <input id="template-tags" value={form.tags} maxLength={500}
              placeholder="technology, annual, 2026"
              onChange={(event) => setForm({ ...form, tags: event.target.value })} />

            <label htmlFor="template-description">Design notes <span className="optional">Optional</span></label>
            <textarea id="template-description" rows={4} maxLength={2000}
              placeholder="Describe the intended use or any placement guidance."
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })} />

            <label htmlFor="template-submitter">Your name or team <span className="optional">Optional</span></label>
            <input id="template-submitter" value={form.submittedBy} maxLength={120}
              placeholder="Media team"
              onChange={(event) => setForm({ ...form, submittedBy: event.target.value })} />
            {error && <p className="error-message" role="alert">{error}</p>}
            {notice && <p className="success-message" role="status">{notice}</p>}
            <button className="button button-primary" disabled={busy}>
              {busy ? "Submitting..." : "Submit for review"} <span>↑</span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
