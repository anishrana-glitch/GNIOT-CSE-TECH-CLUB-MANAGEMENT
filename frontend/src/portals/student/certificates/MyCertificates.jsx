import { useEffect, useState } from 'react';
import { Award, Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import apiClient from '../../../services/apiClient';

function requestError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  if (!error.response) return 'Could not reach the API. Check the backend connection and try again.';
  return detail || 'Could not load certificates.';
}

export function MyCertificates() {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiClient.get('/certificates/my')
      .then(({ data }) => {
        if (active) setCertificates(data);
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
  }, []);

  const downloadCertificate = async (certificate) => {
    setDownloadingId(certificate.id);
    setError('');
    try {
      const { data } = await apiClient.get(`/certificates/my/${certificate.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificate-${certificate.verification_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <p className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--pink)' }}>Earned credentials</p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">My Certificates</h1>
        </div>
        <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>{certificates.length} Records</span>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>Loading your certificates…</div>
      ) : certificates.length === 0 ? (
        <div className="vibrant-card space-y-2 p-10 text-center">
          <Award className="mx-auto h-8 w-8" style={{ color: 'var(--gold)' }} />
          <h2 className="font-semibold">No certificates issued yet</h2>
          <p className="text-xs" style={{ color: 'var(--text-mute)' }}>Certificates for attended events will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {certificates.map((certificate) => (
            <article key={certificate.id} className="vibrant-card relative flex flex-col justify-between overflow-hidden p-5">
              <div className="absolute inset-x-0 top-0 h-1" style={{ background: certificate.issue_state === 'issued' ? 'linear-gradient(90deg, var(--gold), var(--cyan))' : 'var(--danger)' }} />
              <div className="space-y-2">
                <p className="font-mono text-xs font-bold" style={{ color: 'var(--cyan)' }}>{certificate.verification_code}</p>
                <h2 className="font-display text-lg font-bold">{certificate.event_title || 'Club event'}</h2>
                <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                  Issued {certificate.created_at ? new Date(certificate.created_at).toLocaleDateString() : '—'}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                  Email delivery: {certificate.email_status || 'not_sent'}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                {certificate.issue_state === 'issued' ? (
                  <Link to={`/verify/${encodeURIComponent(certificate.verification_code)}`} className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--emerald)' }}>
                    <ShieldCheck className="h-3.5 w-3.5" /> Verify certificate
                  </Link>
                ) : (
                  <span className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>Certificate {certificate.issue_state}</span>
                )}
                <div className="flex gap-2">
                  <Link to={`/verify/${encodeURIComponent(certificate.verification_code)}`} aria-label="Open certificate verification" className="btn-ghost px-3 py-2 text-xs">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  {certificate.issue_state === 'issued' && (
                    <button type="button" disabled={downloadingId === certificate.id} onClick={() => downloadCertificate(certificate)} className="btn-cyber px-3 py-2 text-xs">
                      <Download className="h-3.5 w-3.5" /> {downloadingId === certificate.id ? 'Preparing…' : 'Download PDF'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
