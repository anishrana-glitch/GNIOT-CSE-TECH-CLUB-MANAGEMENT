import { useEffect, useMemo, useState } from 'react';
import { Award, Check, Download, FileText, Mail, RefreshCw, Send, Settings, Upload, X } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { useToast } from '../../../context/ToastContext';

const DEFAULT_POSITIONS = {
  name: { x: 50, y: 54 },
  team: { x: 56, y: 48 },
  event: { x: 50, y: 71 },
  date: { x: 50, y: 80 },
  qr: { x: 89, y: 84 },
  certificateId: { x: 50, y: 94 },
};
const DEFAULT_VISIBILITY = {
  name: true,
  team: true,
  event: true,
  date: true,
  qr: true,
  certificateId: true,
};

const POSITION_FIELDS = [
  ['name', 'Student name'],
  ['team', 'Team name'],
  ['event', 'Event name'],
  ['date', 'Event date'],
  ['qr', 'Verification QR'],
  ['certificateId', 'Certificate ID'],
];

const EMPTY_SETTINGS = {
  heading: 'Certificate of Participation',
  organization: 'GNIOT CSE TECH CLUB',
  style: 'classic',
  accent_color: '#b28a44',
  signatory_name: '',
  signatory_title: '',
  template_positions: { ...DEFAULT_POSITIONS },
  certificate_template_id: null,
  mail_account_id: null,
  email_subject: '',
  email_body: '',
};

function requestError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).join(' ');
  if (!error.response) return 'Could not reach the API. Check the backend connection and try again.';
  return detail || 'The certificate request failed.';
}

function inputClass() {
  return 'w-full rounded-xl border px-3 py-2.5 text-sm';
}

const inputStyle = {
  background: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

export function AdminCertificates() {
  const { showToast } = useToast();
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [eligible, setEligible] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [mailAccounts, setMailAccounts] = useState([]);
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [settingsEventId, setSettingsEventId] = useState('');
  const [backgroundPreview, setBackgroundPreview] = useState(null);
  const [tab, setTab] = useState('issue');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [templateForm, setTemplateForm] = useState({
    displayName: '',
    category: 'participation',
    tags: '',
    description: '',
    file: null,
  });
  const [mailForm, setMailForm] = useState({
    name: '',
    host: '',
    port: 587,
    secure: false,
    username: '',
    password: '',
    from_email: '',
    from_name: '',
  });
  const [testRecipient, setTestRecipient] = useState('');
  const [preview, setPreview] = useState(null);

  const selectedEvent = useMemo(
    () => events.find((event) => String(event.id) === String(eventId)),
    [events, eventId]
  );

  const loadTemplates = async () => {
    const { data } = await apiClient.get('/certificates/templates', {
      params: { page_size: 100 },
    });
    setTemplates(data.items);
  };

  const loadMailAccounts = async () => {
    const { data } = await apiClient.get('/certificates/mail-accounts');
    setMailAccounts(data);
  };

  const loadEventData = async (id) => {
    if (!id) {
      setEligible([]);
      setCertificates([]);
      setSettings(EMPTY_SETTINGS);
      setSettingsEventId('');
      return;
    }
    const [eligibleResponse, certificatesResponse, settingsResponse] = await Promise.all([
      apiClient.get(`/certificates/events/${id}/eligible`),
      apiClient.get('/certificates', { params: { event_id: id, page_size: 100 } }),
      apiClient.get(`/certificates/events/${id}/settings`),
    ]);
    setEligible(eligibleResponse.data.items);
    setCertificates(certificatesResponse.data.items);
    setSettings({
      ...EMPTY_SETTINGS,
      ...settingsResponse.data,
      template_positions: {
        ...DEFAULT_POSITIONS,
        visibility: DEFAULT_VISIBILITY,
        ...(settingsResponse.data.template_positions || {}),
      },
    });
    setSettingsEventId(String(id));
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get('/events', { params: { page_size: 100 } }),
      apiClient.get('/certificates/templates', { params: { page_size: 100 } }),
      apiClient.get('/certificates/mail-accounts'),
    ])
      .then(([eventResponse, templateResponse, mailResponse]) => {
        if (!active) return;
        setEvents(eventResponse.data.items);
        setEventId((current) => current || String(eventResponse.data.items[0]?.id || ''));
        setTemplates(templateResponse.data.items);
        setMailAccounts(mailResponse.data);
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

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    Promise.all([
      apiClient.get(`/certificates/events/${eventId}/eligible`),
      apiClient.get('/certificates', { params: { event_id: eventId, page_size: 100 } }),
      apiClient.get(`/certificates/events/${eventId}/settings`),
    ])
      .then(([eligibleResponse, certificatesResponse, settingsResponse]) => {
        if (!active) return;
        setEligible(eligibleResponse.data.items);
        setCertificates(certificatesResponse.data.items);
        setSettings({
          ...EMPTY_SETTINGS,
          ...settingsResponse.data,
          template_positions: {
            ...DEFAULT_POSITIONS,
            visibility: DEFAULT_VISIBILITY,
            ...(settingsResponse.data.template_positions || {}),
          },
        });
        setSettingsEventId(String(eventId));
      })
      .catch((requestFailure) => {
        if (active) setError(requestError(requestFailure));
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  useEffect(() => {
    let active = true;
    let objectUrl;
    if (!eventId || settingsEventId !== String(eventId) || !settings.background_key) {
      return () => {
        active = false;
      };
    }

    apiClient.get(`/certificates/events/${eventId}/background`, { responseType: 'blob' })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data);
        if (active) setBackgroundPreview({ eventId: String(eventId), key: settings.background_key, url: objectUrl });
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((requestFailure) => {
        if (active) {
          setBackgroundPreview(null);
          setError(requestError(requestFailure));
        }
      });

    return () => {
      active = false;
    };
  }, [eventId, settingsEventId, settings.background_key]);

  useEffect(() => {
    if (!backgroundPreview?.url) return undefined;
    return () => URL.revokeObjectURL(backgroundPreview.url);
  }, [backgroundPreview]);

  const refresh = async () => {
    try {
      await Promise.all([loadEventData(eventId), loadTemplates(), loadMailAccounts()]);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    }
  };

  const issueCertificate = async (registrationId) => {
    setBusyId(registrationId);
    setError('');
    try {
      await apiClient.post('/certificates', { registration_id: registrationId });
      showToast('Certificate generated and added to the student portal.', 'success');
      await loadEventData(eventId);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const revokeCertificate = async (certificateId) => {
    setBusyId(certificateId);
    setError('');
    try {
      await apiClient.post(`/certificates/${certificateId}/revoke`, { reason: 'Revoked by super admin' });
      showToast('Certificate revoked.', 'warning');
      await loadEventData(eventId);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const retryEmail = async (certificateId) => {
    setBusyId(certificateId);
    setError('');
    try {
      await apiClient.post(`/certificates/${certificateId}/email`);
      showToast('Certificate email queued.', 'success');
      await loadEventData(eventId);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const downloadCertificate = async (certificate) => {
    try {
      const { data } = await apiClient.get(`/certificates/${certificate.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificate-${certificate.verification_code}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiClient.put(`/certificates/events/${eventId}/settings`, {
        ...settings,
        certificate_template_id: settings.certificate_template_id || null,
        mail_account_id: settings.mail_account_id || null,
      });
      showToast('Event certificate settings saved.', 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusy(false);
    }
  };

  const submitTemplate = async (event) => {
    event.preventDefault();
    if (!templateForm.file) return;
    const body = new FormData();
    body.append('template', templateForm.file);
    body.append('display_name', templateForm.displayName);
    body.append('category', templateForm.category);
    body.append('tags', templateForm.tags);
    body.append('description', templateForm.description);
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/certificates/templates/submissions', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTemplateForm({ displayName: '', category: 'participation', tags: '', description: '', file: null });
      event.target.reset();
      await loadTemplates();
      showToast('Template submitted for review.', 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusy(false);
    }
  };

  const reviewTemplate = async (templateId, action) => {
    setBusyId(templateId);
    setError('');
    try {
      await apiClient.post(`/certificates/templates/${templateId}/review`, { action });
      await loadTemplates();
      showToast(`Template ${action === 'approve' ? 'approved' : 'rejected'}.`, 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const previewTemplate = async (template) => {
    try {
      const { data } = await apiClient.get(`/certificates/templates/${template.id}/preview`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      setPreview({ name: template.name, url });
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    }
  };

  const createMailAccount = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/certificates/mail-accounts', {
        ...mailForm,
        port: Number(mailForm.port),
      });
      setMailForm({ name: '', host: '', port: 587, secure: false, username: '', password: '', from_email: '', from_name: '' });
      event.target.reset();
      await loadMailAccounts();
      showToast('SMTP sender saved. Verify it before using it for an event.', 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusy(false);
    }
  };

  const verifyMailAccount = async (accountId) => {
    setBusyId(accountId);
    setError('');
    try {
      await apiClient.post(`/certificates/mail-accounts/${accountId}/verify`);
      await loadMailAccounts();
      showToast('SMTP sender verified.', 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const sendTestEmail = async (accountId) => {
    setBusyId(accountId);
    setError('');
    try {
      await apiClient.post(`/certificates/mail-accounts/${accountId}/test`, { recipient: testRecipient });
      showToast('Test email sent.', 'success');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const updatePosition = (field, axis, value) => {
    setSettings((current) => ({
      ...current,
      template_positions: {
        ...current.template_positions,
        [field]: { ...current.template_positions[field], [axis]: Number(value) },
      },
    }));
  };

  const setFieldVisible = (field, visible) => {
    setSettings((current) => ({
      ...current,
      template_positions: {
        ...current.template_positions,
        visibility: {
          ...DEFAULT_VISIBILITY,
          ...(current.template_positions.visibility || {}),
          [field]: visible,
        },
      },
    }));
  };

  const downloadTemplate = async (template) => {
    try {
      const { data } = await apiClient.get(`/certificates/templates/${template.id}/file`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = template.original_filename || template.name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    }
  };

  const deleteTemplate = async (template) => {
    if (!window.confirm(`Delete the "${template.name}" template?`)) return;
    setBusyId(template.id);
    setError('');
    try {
      await apiClient.delete(`/certificates/templates/${template.id}`);
      await loadTemplates();
      showToast('Template deleted.', 'warning');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusyId(null);
    }
  };

  const removeBackground = async () => {
    setBusy(true);
    setError('');
    try {
      await apiClient.delete(`/certificates/events/${eventId}/background`);
      await loadEventData(eventId);
      showToast('Event background removed.', 'warning');
    } catch (requestFailure) {
      setError(requestError(requestFailure));
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: 'issue', label: 'Issue & settings', icon: Award },
    { id: 'templates', label: 'Templates', icon: FileText },
    { id: 'mail', label: 'Email senders', icon: Mail },
  ];
  const currentBackgroundPreview = backgroundPreview?.eventId === String(eventId)
    && backgroundPreview.key === settings.background_key
    && settingsEventId === String(eventId)
    ? backgroundPreview.url
    : null;

  return (
    <div className="space-y-6">
      <header className="vibrant-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: 'var(--pink-soft)', color: 'var(--pink)' }}>
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--pink)' }}>Certificate management</p>
            <h1 className="font-display text-2xl font-bold">Certificates Studio</h1>
          </div>
        </div>
        <button type="button" onClick={refresh} className="btn-ghost px-3 py-2 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </div>
      )}

      <nav className="flex flex-wrap gap-2" aria-label="Certificate tools">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={tab === id ? 'btn-cyber px-4 py-2 text-xs' : 'btn-ghost px-4 py-2 text-xs'}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="vibrant-card p-8 text-center text-sm" style={{ color: 'var(--text-mute)' }}>Loading certificate workspace…</div>
      ) : tab === 'issue' ? (
        <div className="space-y-6">
          <section className="vibrant-card flex flex-wrap items-end gap-3 p-5">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="certificate-event" className="mb-1.5 block text-xs font-medium">Club event</label>
              <select id="certificate-event" value={eventId} onChange={(event) => setEventId(event.target.value)} className={inputClass()} style={inputStyle}>
                <option value="">Select an event</option>
                {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
              </select>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-mute)' }}>
              {selectedEvent ? new Date(selectedEvent.starts_at).toLocaleDateString() : 'No event selected'}
            </span>
          </section>

          {eventId && (
            <div className="grid gap-6 xl:grid-cols-5">
              <form onSubmit={saveSettings} className="vibrant-card space-y-4 p-5 xl:col-span-2">
                <div className="flex items-center gap-2 border-b pb-3 font-display font-bold" style={{ borderColor: 'var(--border)' }}>
                  <Settings className="h-4 w-4" style={{ color: 'var(--cyan)' }} /> Event certificate design
                </div>
                <div>
                  <label htmlFor="certificate-heading" className="mb-1 block text-xs">Certificate heading</label>
                  <input id="certificate-heading" maxLength={120} value={settings.heading} onChange={(event) => setSettings({ ...settings, heading: event.target.value })} className={inputClass()} style={inputStyle} required />
                </div>
                <div>
                  <label htmlFor="certificate-organization" className="mb-1 block text-xs">Organization name</label>
                  <input id="certificate-organization" maxLength={160} value={settings.organization} onChange={(event) => setSettings({ ...settings, organization: event.target.value })} className={inputClass()} style={inputStyle} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="certificate-style" className="mb-1 block text-xs">Built-in style</label>
                    <select id="certificate-style" value={settings.style} onChange={(event) => setSettings({ ...settings, style: event.target.value })} className={inputClass()} style={inputStyle}>
                      {['classic', 'modern', 'minimal'].map((style) => <option key={style} value={style}>{style}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="certificate-accent" className="mb-1 block text-xs">Accent color</label>
                    <input id="certificate-accent" type="color" value={settings.accent_color} onChange={(event) => setSettings({ ...settings, accent_color: event.target.value })} className={`${inputClass()} h-10`} style={inputStyle} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="certificate-signatory" className="mb-1 block text-xs">Signatory</label>
                    <input id="certificate-signatory" value={settings.signatory_name} onChange={(event) => setSettings({ ...settings, signatory_name: event.target.value })} className={inputClass()} style={inputStyle} maxLength={120} />
                  </div>
                  <div>
                    <label htmlFor="certificate-signatory-title" className="mb-1 block text-xs">Title</label>
                    <input id="certificate-signatory-title" value={settings.signatory_title} onChange={(event) => setSettings({ ...settings, signatory_title: event.target.value })} className={inputClass()} style={inputStyle} maxLength={120} />
                  </div>
                </div>
                <div>
                  <label htmlFor="certificate-template" className="mb-1 block text-xs">Approved design template</label>
                  <select id="certificate-template" value={settings.certificate_template_id || ''} onChange={(event) => setSettings({ ...settings, certificate_template_id: event.target.value || null })} className={inputClass()} style={inputStyle}>
                    <option value="">Use built-in style / background</option>
                    {templates.filter((template) => template.status === 'approved').map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="certificate-background" className="mb-1 block text-xs">Event background (PNG/JPEG)</label>
                  <input id="certificate-background" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" className="w-full text-xs" onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const body = new FormData();
                    body.append('background', file);
                    setBusy(true);
                    try {
                      await apiClient.put(`/certificates/events/${eventId}/background`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
                      await loadEventData(eventId);
                      showToast('Event background uploaded.', 'success');
                    } catch (failure) {
                      setError(requestError(failure));
                    } finally {
                      setBusy(false);
                      event.target.value = '';
                    }
                  }} />
                </div>
                {currentBackgroundPreview && (
                  <div className="space-y-2">
                    <div className="relative aspect-[1.414] overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                      <img src={currentBackgroundPreview} alt="Current event certificate background" className="absolute inset-0 h-full w-full object-fill" />
                      {POSITION_FIELDS.filter(([key]) => settings.template_positions.visibility?.[key] ?? DEFAULT_VISIBILITY[key]).map(([key, label]) => (
                        <span key={key} className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-black/70 px-1 py-0.5 text-[8px] text-white" style={{ left: `${settings.template_positions[key]?.x ?? DEFAULT_POSITIONS[key].x}%`, top: `${settings.template_positions[key]?.y ?? DEFAULT_POSITIONS[key].y}%` }}>{label}</span>
                      ))}
                    </div>
                    <button type="button" disabled={busy} onClick={removeBackground} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--danger)' }}>Remove event background</button>
                  </div>
                )}
                <details className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}>
                  <summary className="cursor-pointer text-xs font-semibold">Overlay field positions</summary>
                  <div className="mt-3 space-y-3">
                    {POSITION_FIELDS.map(([key, label]) => (
                      <div key={key}>
                        <div className="mb-1 flex justify-between text-[11px]">
                          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.template_positions.visibility?.[key] ?? DEFAULT_VISIBILITY[key]} onChange={(event) => setFieldVisible(key, event.target.checked)} /> {label}</label><span style={{ color: 'var(--text-mute)' }}>{settings.template_positions[key]?.x ?? DEFAULT_POSITIONS[key].x}% × {settings.template_positions[key]?.y ?? DEFAULT_POSITIONS[key].y}%</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[10px]" style={{ color: 'var(--text-mute)' }}>X
                            <input aria-label={`${label} horizontal position`} type="range" min="0" max="100" value={settings.template_positions[key]?.x ?? DEFAULT_POSITIONS[key].x} onChange={(event) => updatePosition(key, 'x', event.target.value)} className="w-full" />
                          </label>
                          <label className="text-[10px]" style={{ color: 'var(--text-mute)' }}>Y
                            <input aria-label={`${label} vertical position`} type="range" min="0" max="100" value={settings.template_positions[key]?.y ?? DEFAULT_POSITIONS[key].y} onChange={(event) => updatePosition(key, 'y', event.target.value)} className="w-full" />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
                <div className="border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                  <p className="mb-3 text-xs font-semibold">Certificate email</p>
                  <label htmlFor="certificate-sender" className="mb-1 block text-xs">Verified sender</label>
                  <select id="certificate-sender" value={settings.mail_account_id || ''} onChange={(event) => setSettings({ ...settings, mail_account_id: event.target.value || null })} className={inputClass()} style={inputStyle}>
                    <option value="">No sender selected</option>
                    {mailAccounts.filter((account) => account.verified_at).map((account) => <option key={account.id} value={account.id}>{account.name} · {account.from_email}</option>)}
                  </select>
                  <label htmlFor="certificate-email-subject" className="mb-1 mt-3 block text-xs">Subject</label>
                  <input id="certificate-email-subject" value={settings.email_subject || ''} onChange={(event) => setSettings({ ...settings, email_subject: event.target.value })} className={inputClass()} style={inputStyle} maxLength={200} placeholder="Your certificate for {event}" />
                  <label htmlFor="certificate-email-body" className="mb-1 mt-3 block text-xs">Message</label>
                  <textarea id="certificate-email-body" value={settings.email_body || ''} onChange={(event) => setSettings({ ...settings, email_body: event.target.value })} className={inputClass()} style={inputStyle} rows={4} maxLength={10000} placeholder={'Hello {name}, your certificate for {event} is attached. {verify_url}'} />
                  <p className="mt-1 text-[10px]" style={{ color: 'var(--text-mute)' }}>Placeholders: {'{name}, {event}, {event_date}, {team}, {roll_number}, {certificate_id}, {verify_url}'}</p>
                </div>
                <button type="submit" disabled={busy} className="btn-cyber w-full px-4 py-2.5 text-xs">{busy ? 'Saving…' : 'Save event settings'}</button>
              </form>

              <div className="space-y-6 xl:col-span-3">
                <section className="vibrant-card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <h2 className="font-display font-bold">Eligible registrations</h2>
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>Certificates are generated after club attendance is recorded.</p>
                    </div>
                    <button type="button" onClick={() => apiClient.post(`/certificates/events/${eventId}/certificate-emails/retry-failed`).then(({ data }) => showToast(`${data.queued_count} failed email(s) queued.`, 'success')).catch((failure) => setError(requestError(failure)))} className="btn-ghost px-3 py-2 text-[11px]">
                      <Send className="h-3.5 w-3.5" /> Retry failed email
                    </button>
                  </div>
                  {eligible.length === 0 ? (
                    <p className="p-6 text-sm" style={{ color: 'var(--text-mute)' }}>No active registrations for this event.</p>
                  ) : (
                    <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {eligible.map((person) => {
                        const certificate = certificates.find((item) => item.registration_id === person.registration_id);
                        return (
                          <div key={person.registration_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                            <div>
                              <p className="text-sm font-semibold">{person.student_name}</p>
                              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-mute)' }}>{person.student_identifier || `Registration #${person.registration_id}`} · {person.attended ? 'Attended' : 'Not checked in'}</p>
                              {certificate && <p className="mt-1 text-[10px]" style={{ color: certificate.email_status === 'failed' ? 'var(--danger)' : 'var(--text-mute)' }}>Certificate {certificate.issue_state} · Email {certificate.email_status}{certificate.email_error ? `: ${certificate.email_error}` : ''}</p>}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {!certificate && person.attended && (
                                <button type="button" disabled={busyId === person.registration_id} onClick={() => issueCertificate(person.registration_id)} className="btn-cyber px-3 py-2 text-[11px]">
                                  <Award className="h-3.5 w-3.5" /> {busyId === person.registration_id ? 'Generating…' : 'Issue certificate'}
                                </button>
                              )}
                              {certificate?.issue_state === 'issued' && (
                                <>
                                  {certificate.email_status === 'failed' && <button type="button" disabled={busyId === certificate.id} onClick={() => retryEmail(certificate.id)} className="btn-ghost px-3 py-2 text-[11px]"><Send className="h-3.5 w-3.5" /> Retry email</button>}
                                  <button type="button" disabled={busyId === certificate.id} onClick={() => revokeCertificate(certificate.id)} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--danger)' }}><X className="h-3.5 w-3.5" /> Revoke</button>
                                </>
                              )}
                              {certificate?.issue_state === 'revoked' && person.attended && (
                                <button type="button" disabled={busyId === person.registration_id} onClick={() => issueCertificate(person.registration_id)} className="btn-cyber px-3 py-2 text-[11px]"><Award className="h-3.5 w-3.5" /> Reissue</button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                <section className="vibrant-card overflow-hidden">
                  <div className="border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
                    <h2 className="font-display font-bold">Issued certificate ledger</h2>
                  </div>
                  {certificates.length ? certificates.map((certificate) => (
                    <div key={certificate.id} className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 last:border-0" style={{ borderColor: 'var(--border)' }}>
                      <div>
                        <p className="font-mono text-xs font-bold" style={{ color: 'var(--cyan)' }}>{certificate.verification_code}</p>
                        <p className="mt-1 text-sm">{certificate.student_name || 'Student'} · {certificate.issue_state} · email {certificate.email_status}</p>
                      </div>
                      {certificate.issue_state === 'issued' && <button type="button" className="btn-ghost px-3 py-2 text-[11px]" onClick={() => downloadCertificate(certificate)}><Download className="h-3.5 w-3.5" /> PDF</button>}
                    </div>
                  )) : <p className="p-5 text-sm" style={{ color: 'var(--text-mute)' }}>No certificates have been issued for this event.</p>}
                </section>
              </div>
            </div>
          )}
        </div>
      ) : tab === 'templates' ? (
        <div className="grid gap-6 xl:grid-cols-5">
          <form onSubmit={submitTemplate} className="vibrant-card space-y-4 p-5 xl:col-span-2">
            <h2 className="font-display font-bold">Submit a design template</h2>
            <div>
              <label htmlFor="template-name" className="mb-1 block text-xs">Template name</label>
              <input id="template-name" required minLength={3} maxLength={120} value={templateForm.displayName} onChange={(event) => setTemplateForm({ ...templateForm, displayName: event.target.value })} className={inputClass()} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="template-category" className="mb-1 block text-xs">Category</label>
              <select id="template-category" value={templateForm.category} onChange={(event) => setTemplateForm({ ...templateForm, category: event.target.value })} className={inputClass()} style={inputStyle}>
                {['participation', 'workshop', 'volunteer', 'achievement', 'other'].map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="template-tags" className="mb-1 block text-xs">Tags</label>
              <input id="template-tags" value={templateForm.tags} onChange={(event) => setTemplateForm({ ...templateForm, tags: event.target.value })} className={inputClass()} style={inputStyle} maxLength={500} placeholder="club, workshop" />
            </div>
            <div>
              <label htmlFor="template-description" className="mb-1 block text-xs">Notes</label>
              <textarea id="template-description" value={templateForm.description} onChange={(event) => setTemplateForm({ ...templateForm, description: event.target.value })} className={inputClass()} style={inputStyle} rows={3} maxLength={2000} />
            </div>
            <div>
              <label htmlFor="template-file" className="mb-1 block text-xs">PDF, PNG, or JPEG (max 8 MB)</label>
              <input id="template-file" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required onChange={(event) => setTemplateForm({ ...templateForm, file: event.target.files?.[0] || null })} className="w-full text-xs" />
            </div>
            <button type="submit" disabled={busy} className="btn-cyber w-full px-4 py-2.5 text-xs"><Upload className="h-3.5 w-3.5" /> {busy ? 'Uploading…' : 'Submit template'}</button>
          </form>
          <section className="vibrant-card overflow-hidden xl:col-span-3">
            <div className="border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-display font-bold">Template library and review</h2>
            </div>
            {templates.length ? templates.map((template) => (
              <div key={template.id} className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 last:border-0" style={{ borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{template.name}</p>
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>{template.category || 'General'} · {template.original_filename || 'Uploaded design'} · {template.status}{template.review_note ? ` · ${template.review_note}` : ''}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => previewTemplate(template)} className="btn-ghost px-3 py-2 text-[11px]"><FileText className="h-3.5 w-3.5" /> Preview</button>
                  <button type="button" onClick={() => downloadTemplate(template)} className="btn-ghost px-3 py-2 text-[11px]"><Download className="h-3.5 w-3.5" /> Download</button>
                  <button type="button" disabled={busyId === template.id} onClick={() => deleteTemplate(template)} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--danger)' }}>Delete</button>
                  {template.status !== 'approved' && <button type="button" disabled={busyId === template.id} onClick={() => reviewTemplate(template.id, 'approve')} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--emerald)' }}><Check className="h-3.5 w-3.5" /> Approve</button>}
                  {template.status !== 'rejected' && <button type="button" disabled={busyId === template.id} onClick={() => reviewTemplate(template.id, 'reject')} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--danger)' }}><X className="h-3.5 w-3.5" /> Reject</button>}
                </div>
              </div>
            )) : <p className="p-6 text-sm" style={{ color: 'var(--text-mute)' }}>No certificate designs yet.</p>}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-5">
          <form onSubmit={createMailAccount} className="vibrant-card space-y-4 p-5 xl:col-span-2">
            <h2 className="font-display font-bold">Add an SMTP sender</h2>
            {[
              ['name', 'Display name'],
              ['host', 'SMTP host'],
              ['username', 'Username'],
              ['password', 'Password / app password'],
              ['from_email', 'From email'],
              ['from_name', 'From name'],
            ].map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`mail-${key}`} className="mb-1 block text-xs">{label}</label>
                <input id={`mail-${key}`} type={key === 'password' ? 'password' : 'text'} required={key !== 'from_name'} value={mailForm[key]} onChange={(event) => setMailForm({ ...mailForm, [key]: event.target.value })} className={inputClass()} style={inputStyle} />
              </div>
            ))}
            <div className="grid grid-cols-2 items-end gap-3">
              <div>
                <label htmlFor="mail-port" className="mb-1 block text-xs">Port</label>
                <input id="mail-port" type="number" min="1" max="65535" value={mailForm.port} onChange={(event) => setMailForm({ ...mailForm, port: event.target.value })} className={inputClass()} style={inputStyle} />
              </div>
              <label className="flex items-center gap-2 pb-3 text-xs"><input type="checkbox" checked={mailForm.secure} onChange={(event) => setMailForm({ ...mailForm, secure: event.target.checked })} /> Implicit TLS</label>
            </div>
            <button type="submit" disabled={busy} className="btn-cyber w-full px-4 py-2.5 text-xs">{busy ? 'Saving…' : 'Save sender securely'}</button>
          </form>
          <section className="vibrant-card overflow-hidden xl:col-span-3">
            <div className="border-b px-5 py-4" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-display font-bold">Configured senders</h2>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>SMTP passwords are encrypted at rest and never returned to the browser.</p>
            </div>
            {mailAccounts.length ? mailAccounts.map((account) => (
              <div key={account.id} className="space-y-3 border-b p-5 last:border-0" style={{ borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{account.name}</p>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>{account.from_email} · {account.host}:{account.port}</p>
                    <p className="mt-1 text-[11px]" style={{ color: account.verified_at ? 'var(--emerald)' : 'var(--gold)' }}>{account.verified_at ? 'Verified sender' : 'Verification required'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => verifyMailAccount(account.id)} disabled={busyId === account.id} className="btn-ghost px-3 py-2 text-[11px]">{busyId === account.id ? 'Checking…' : 'Verify SMTP'}</button>
                    <button type="button" onClick={async () => {
                      setError('');
                      try {
                        await apiClient.delete(`/certificates/mail-accounts/${account.id}`);
                        await loadMailAccounts();
                        showToast('SMTP sender deleted.', 'warning');
                      } catch (failure) {
                        setError(requestError(failure));
                      }
                    }} className="btn-ghost px-3 py-2 text-[11px]" style={{ color: 'var(--danger)' }}>Remove</button>
                  </div>
                </div>
                {account.verified_at && (
                  <div className="flex flex-wrap gap-2">
                    <input type="email" aria-label="Test email recipient" value={testRecipient} onChange={(event) => setTestRecipient(event.target.value)} className={`${inputClass()} max-w-xs`} style={inputStyle} placeholder="Test recipient email" />
                    <button type="button" disabled={!testRecipient || busyId === account.id} onClick={() => sendTestEmail(account.id)} className="btn-ghost px-3 py-2 text-[11px]"><Send className="h-3.5 w-3.5" /> Send test</button>
                  </div>
                )}
              </div>
            )) : <p className="p-6 text-sm" style={{ color: 'var(--text-mute)' }}>No senders configured.</p>}
          </section>
        </div>
      )}

      {preview && (
        <div role="dialog" aria-modal="true" aria-label={`${preview.name} preview`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>
          <div className="vibrant-card max-h-[90vh] max-w-5xl overflow-auto p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="font-display font-bold">{preview.name}</h2>
              <button type="button" aria-label="Close preview" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }} className="btn-ghost p-2"><X className="h-4 w-4" /></button>
            </div>
            <img src={preview.url} alt={`${preview.name} design preview`} className="max-h-[75vh] max-w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
