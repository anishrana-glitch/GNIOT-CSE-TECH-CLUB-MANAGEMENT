import { useState } from 'react';
import { Award, Check, Copy, ExternalLink, Printer, ShieldCheck } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { getAccentByKey } from '../../../utils/accentMap';
import { Modal } from '../../../components/common/Modal';
import { BrandMark } from '../../../components/common/BrandMark';

export function MyCertificates() {
  const { studentCertificates, currentStudent } = useClubData();
  const { showToast } = useToast();

  const [selectedCert, setSelectedCert] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyVerify = (certId) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(certId).catch(() => {});
    }
    setCopiedId(true);
    showToast(`Copied Verification ID ${certId}`);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--pink)' }}>
            Earned Credentials
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">My Certificates</h1>
        </div>
        <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
          {studentCertificates.length} Verified Records
        </span>
      </div>

      {studentCertificates.length === 0 ? (
        <div className="vibrant-card p-10 text-center space-y-2">
          <Award className="w-8 h-8 mx-auto" style={{ color: 'var(--gold)' }} />
          <div className="font-semibold">No certificates issued yet</div>
          <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
            Attend workshops or ask an Admin in the Admin Console to issue a certificate!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {studentCertificates.map((cert) => {
            const token = getAccentByKey(cert.accent);
            return (
              <div
                key={cert.id}
                className="vibrant-card p-5 flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-0 inset-x-0 h-1" style={{ background: token.gradient }} />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold" style={{ color: token.color }}>
                      {cert.id}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ background: token.soft, color: token.color }}
                    >
                      {cert.role}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold">{cert.title}</h2>
                  <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
                    Issued {cert.date} · {cert.venue}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                    {cert.issuer}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--emerald)' }}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(cert)}
                    className="btn-cyber px-4 py-2 text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View &amp; Print</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Certificate Verification & Print Modal */}
      <Modal
        open={!!selectedCert}
        onClose={() => setSelectedCert(null)}
        tag="VERIFIED CREDENTIAL"
        title="Official Club Certificate"
        maxWidth="max-w-xl"
      >
        {selectedCert && (
          <div className="space-y-5">
            <div
              className="print-area rounded-2xl p-6 sm:p-8 border-2 relative overflow-hidden space-y-5"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--gold)',
              }}
            >
              <div className="flex items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2.5">
                  <BrandMark size={28} />
                  <div>
                    <div className="font-display font-bold text-sm">GNIOT CSE TECH CLUB</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--text-mute)' }}>
                      GREATER NOIDA INSTITUTE OF TECHNOLOGY
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold" style={{ color: 'var(--gold)' }}>
                  {selectedCert.id}
                </span>
              </div>

              <div className="space-y-2 py-2">
                <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
                  Certificate of {selectedCert.role}
                </div>
                <h3 className="font-display text-2xl font-bold">{selectedCert.title}</h3>
                <p className="text-sm pt-2" style={{ color: 'var(--text-mute)' }}>
                  Proudly awarded to{' '}
                  <strong style={{ color: 'var(--text)' }}>{selectedCert.studentName || currentStudent.name}</strong>{' '}
                  (Roll <span className="font-mono">{selectedCert.roll || currentStudent.roll}</span>) for
                  active engineering participation and successful completion.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div style={{ color: 'var(--text-mute)' }}>Date &amp; Venue</div>
                  <div className="font-semibold mt-0.5">
                    {selectedCert.date} · {selectedCert.venue}
                  </div>
                </div>
                <div className="text-right">
                  <div style={{ color: 'var(--text-mute)' }}>Authorized By</div>
                  <div className="font-semibold mt-0.5" style={{ color: 'var(--gold)' }}>
                    {selectedCert.issuer}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 no-print">
              <button
                type="button"
                onClick={() => handleCopyVerify(selectedCert.id)}
                className="btn-ghost px-4 py-2 text-xs font-semibold"
              >
                {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'Copied ID' : 'Copy Verify ID'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-vibrant px-4 py-2 text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
