import { useEffect, useMemo, useState } from 'react';
import { BellRing, Send, Users } from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { useToast } from '../../../context/ToastContext';

function errorMessage(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((issue) => issue.msg).join(' ');
  }
  if (!error.response) {
    return 'Could not reach the API. Start the backend and check its URL, then try again.';
  }
  return detail || 'The notification request failed.';
}

function audienceKey(type, value) {
  return `${type}:${value}`;
}

export function AdminNotifications() {
  const { showToast } = useToast();
  const [roles, setRoles] = useState([]);
  const [audienceType, setAudienceType] = useState('role');
  const [roleName, setRoleName] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [actionUrl, setActionUrl] = useState('');
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const currentAudienceKey = audienceKey(audienceType, roleName);
  const audience = useMemo(
    () => audienceType === 'all_accounts'
      ? { type: 'all_accounts' }
      : { type: 'role', role_name: roleName },
    [audienceType, roleName]
  );
  const previewIsCurrent = preview?.key === currentAudienceKey;

  useEffect(() => {
    let active = true;
    apiClient
      .get('/notifications/admin/audience-options')
      .then(({ data }) => {
        if (!active) return;
        setRoles(data.roles);
        setRoleName(data.roles[0]?.name || '');
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const changeAudienceType = (nextType) => {
    setAudienceType(nextType);
    setPreview(null);
    setSuccess('');
  };

  const previewAudience = async () => {
    if (audienceType === 'role' && !roleName) return;
    setPreviewing(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await apiClient.post('/notifications/admin/audience-preview', {
        audience,
      });
      setPreview({ key: currentAudienceKey, count: data.recipient_count });
    } catch (requestError) {
      setError(errorMessage(requestError));
      setPreview(null);
    } finally {
      setPreviewing(false);
    }
  };

  const sendNotification = async (event) => {
    event.preventDefault();
    if (!previewIsCurrent || !preview?.count) return;

    setSending(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await apiClient.post('/notifications/admin/send', {
        title,
        body,
        action_url: actionUrl.trim() || null,
        audience,
        expected_recipient_count: preview.count,
      });
      const message = `Notification sent to ${data.recipient_count} account${data.recipient_count === 1 ? '' : 's'}.`;
      setTitle('');
      setBody('');
      setActionUrl('');
      setPreview(null);
      setSuccess(`${message} It will appear in recipients' header inbox.`);
      showToast(message, 'success');
      window.dispatchEvent(new Event('notification-inbox-refresh'));
    } catch (requestError) {
      setError(errorMessage(requestError));
      if (requestError.response?.status === 409) setPreview(null);
    } finally {
      setSending(false);
    }
  };

  const hasAudienceOptions = audienceType === 'all_accounts' || roles.length > 0;
  const audienceLabel = audienceType === 'all_accounts'
    ? 'All active accounts'
    : roleName === 'super_admin'
      ? 'Super admin account'
      : roles.find((role) => role.name === roleName)?.name;

  return (
    <div className="space-y-6">
      <header className="vibrant-card p-6">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center"
            style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}
          >
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--violet)' }}>
              Notification Center
            </p>
            <h1 className="font-display text-2xl font-bold">Create notification</h1>
          </div>
        </div>
        <p className="mt-3 text-sm" style={{ color: 'var(--text-mute)' }}>
          Compose a one-time in-app notification for a role, the super admin account, or all active accounts.
        </p>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--emerald)', color: 'var(--emerald)' }}>
          {success}
        </div>
      )}

      <form onSubmit={sendNotification} className="vibrant-card p-5 sm:p-6 space-y-4 max-w-3xl">
        <h2 className="font-display font-bold">Notification details</h2>
        <div>
          <label htmlFor="notification-title" className="block text-xs font-medium mb-1.5">Title</label>
          <input
            id="notification-title"
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm"
            style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
        </div>
        <div>
          <label htmlFor="notification-body" className="block text-xs font-medium mb-1.5">Message</label>
          <textarea
            id="notification-body"
            required
            maxLength={4000}
            rows={5}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm"
            style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
          <div className="mt-1 text-right text-[11px]" style={{ color: 'var(--text-mute)' }}>{body.length}/4000</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="notification-audience-type" className="block text-xs font-medium mb-1.5">Send to</label>
            <select
              id="notification-audience-type"
              value={audienceType}
              onChange={(event) => changeAudienceType(event.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            >
              <option value="role">A role</option>
              <option value="all_accounts">All active accounts</option>
            </select>
          </div>
          {audienceType === 'role' && (
            <div>
              <label htmlFor="notification-role" className="block text-xs font-medium mb-1.5">Role</label>
              <select
                id="notification-role"
                required
                value={roleName}
                onChange={(event) => {
                  setRoleName(event.target.value);
                  setPreview(null);
                  setSuccess('');
                }}
                disabled={loading || !roles.length}
                className="w-full rounded-xl border px-3 py-2.5 text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                {roles.map((role) => (
                  <option key={role.name} value={role.name}>
                    {role.name === 'super_admin' ? 'Super admin account' : role.name}
                  </option>
                ))}
              </select>
              {!loading && !roles.length && (
                <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>No roles are available.</p>
              )}
            </div>
          )}
        </div>
        {audienceType === 'all_accounts' && (
          <p className="text-xs" style={{ color: 'var(--text-mute)' }}>
            Includes the admin account. Suspended and inactive accounts are excluded.
          </p>
        )}
        <div>
          <label htmlFor="notification-action-url" className="block text-xs font-medium mb-1.5">In-app link (optional)</label>
          <input
            id="notification-action-url"
            maxLength={500}
            placeholder="/student/events"
            value={actionUrl}
            onChange={(event) => setActionUrl(event.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm"
            style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
          />
          <p className="mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>Use an internal path beginning with /.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={previewAudience}
            disabled={loading || previewing || (audienceType === 'role' && !roleName) || !hasAudienceOptions}
            className="btn-ghost px-4 py-2.5 text-xs"
          >
            <Users className="w-4 h-4" />
            {previewing ? 'Checking audience…' : 'Preview audience'}
          </button>
          {previewIsCurrent && (
            <span className="text-xs" role="status" style={{ color: preview.count ? 'var(--emerald)' : 'var(--danger)' }}>
              {preview.count} active recipient{preview.count === 1 ? '' : 's'} · {audienceLabel}
            </span>
          )}
          <button
            type="submit"
            disabled={sending || !previewIsCurrent || !preview?.count || !title.trim() || !body.trim()}
            className="btn-cyber shimmer-surface px-4 py-2.5 text-xs sm:ml-auto"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? 'Sending…' : previewIsCurrent && preview?.count ? `Send to ${preview.count}` : 'Preview before sending'}
          </button>
        </div>
      </form>
    </div>
  );
}
