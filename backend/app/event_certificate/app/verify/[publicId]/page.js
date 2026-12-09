"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function VerifyPage() {
  const { publicId } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/certificates/${publicId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Certificate could not be verified.");
        }
        setResult(data);
      })
      .catch((err) => setError(err.message));
  }, [publicId]);

  return (
    <main className="screen-center verify-screen">
      <section className="verify-card">
        <Link className="brand" href="/"><span className="brand-mark small">C</span> Campus Certificate Desk</Link>
        {!result && !error && <div className="verify-loading"><span className="loading-dot" />Checking certificate...</div>}
        {error && <div className="verify-result"><span className="status-icon status-invalid">!</span>
          <p className="eyebrow">CERTIFICATE CHECK</p><h1>Certificate not found</h1>
          <p className="muted">{error}</p></div>}
        {result && <div className="verify-result">
          <span className={`status-icon ${result.valid ? "status-valid" : "status-invalid"}`}>{result.valid ? "✓" : "!"}</span>
          <p className="eyebrow">{result.valid ? "VERIFIED CERTIFICATE" : "CERTIFICATE REVOKED"}</p>
          <h1>{result.valid ? "This certificate is authentic." : "This certificate is no longer valid."}</h1>
          <div className="certificate-details">
            <div><span>Presented to</span><strong>{result.certificate.recipient}</strong></div>
            <div><span>Event</span><strong>{result.certificate.event}</strong></div>
            <div><span>Event date</span><strong>{new Date(`${result.certificate.eventDate}T00:00:00`).toLocaleDateString("en-IN", {
              day: "numeric", month: "long", year: "numeric",
            })}</strong></div>
            <div><span>Certificate ID</span><strong className="certificate-id">{result.certificate.id}</strong></div>
          </div>
          {result.valid && <a className="button button-primary button-wide" href={`/api/certificates/${publicId}/pdf`}>Download certificate PDF</a>}
        </div>}
        <p className="verify-footnote">Certificate status is checked against the issuing event&apos;s records.</p>
      </section>
    </main>
  );
}
