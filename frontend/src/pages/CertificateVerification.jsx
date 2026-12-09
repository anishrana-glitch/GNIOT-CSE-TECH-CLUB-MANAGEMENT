import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ShieldAlert } from 'lucide-react';
import apiClient from '../services/apiClient';
import { BrandMark } from '../components/common/BrandMark';

function requestError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  if (!error.response) return 'Certificate verification is temporarily unavailable.';
  return detail || 'Certificate verification is temporarily unavailable.';
}

export function CertificateVerification() {
  const { verificationCode } = useParams();
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient.get(`/certificates/verify/${encodeURIComponent(verificationCode)}`)
      .then(({ data }) => {
        if (active) setCertificate(data);
      })
      .catch((requestFailure) => {
        if (active) setError(requestError(requestFailure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [verificationCode]);

  return (
    <main className="flex min-h-screen items-center justify-center p-5" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <section className="vibrant-card w-full max-w-xl space-y-6 p-6 sm:p-8">
        <header className="flex items-center gap-3 border-b pb-5" style={{ borderColor: 'var(--border)' }}>
          <BrandMark size={38} />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>GNIOT CSE Tech Club</p>
            <h1 className="font-display text-xl font-bold">Certificate verification</h1>
          </div>
        </header>

        {loading ? (
          <p role="status" className="py-6 text-center text-sm" style={{ color: 'var(--text-mute)' }}>Checking verification record…</p>
        ) : error ? (
          <div role="alert" className="rounded-xl border p-4 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>{error}</div>
        ) : certificate?.valid ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3" style={{ color: 'var(--emerald)' }}>
              <BadgeCheck className="h-7 w-7" />
              <div>
                <p className="font-display text-lg font-bold">Certificate is valid</p>
                <p className="text-xs">This record is currently active.</p>
              </div>
            </div>
            <dl className="grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2" style={{ borderColor: 'var(--border)' }}>
              <div><dt className="text-xs" style={{ color: 'var(--text-mute)' }}>Awarded to</dt><dd className="mt-1 font-semibold">{certificate.student_name || 'Verified student'}</dd></div>
              <div><dt className="text-xs" style={{ color: 'var(--text-mute)' }}>Event</dt><dd className="mt-1 font-semibold">{certificate.event_title || 'GNIOT CSE Tech Club event'}</dd></div>
              <div><dt className="text-xs" style={{ color: 'var(--text-mute)' }}>Issue date</dt><dd className="mt-1 font-semibold">{certificate.issued_at ? new Date(certificate.issued_at).toLocaleDateString() : '—'}</dd></div>
              <div><dt className="text-xs" style={{ color: 'var(--text-mute)' }}>Verification code</dt><dd className="mt-1 break-all font-mono text-xs">{certificate.verification_code}</dd></div>
            </dl>
          </div>
        ) : (
          <div role="status" className="flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <div>
              <p className="font-semibold">Certificate is not valid</p>
              <p className="mt-1 text-xs">{certificate?.issue_state === 'not_found' ? 'No certificate record matches this verification code.' : `Status: ${certificate?.issue_state || 'unknown'}`}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <span className="font-mono text-[10px]" style={{ color: 'var(--text-mute)' }}>GNIOT CSE · Official records</span>
          <Link to="/" className="btn-ghost px-3 py-2 text-xs">Club website</Link>
        </div>
      </section>
    </main>
  );
}
