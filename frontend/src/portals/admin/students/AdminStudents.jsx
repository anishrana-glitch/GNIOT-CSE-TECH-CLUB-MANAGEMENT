import { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { apiClient } from '../../../services/apiClient';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';

const PAGE_SIZE = 50;

export function AdminStudents() {
  const { session } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('members');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [directory, setDirectory] = useState({ items: [], total: 0, total_pages: 0 });
  const [loadedQuery, setLoadedQuery] = useState('');
  const [error, setError] = useState('');
  const [promotingUserId, setPromotingUserId] = useState(null);
  const queryKey = JSON.stringify([search, role, page]);
  const loading = loadedQuery !== queryKey;
  const actorRoles = (session?.user?.roles || []).map((item) => item.name);
  const canPromote = actorRoles.includes('admin') || actorRoles.includes('super_admin');

  useEffect(() => {
    let active = true;
    apiClient.get('/students', {
      params: {
        search: search.trim() || undefined,
        role: role || undefined,
        page,
        page_size: PAGE_SIZE,
      },
    })
      .then(({ data }) => {
        if (active) {
          setDirectory(data);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.detail || 'Could not load accounts.');
        }
      })
      .finally(() => {
        if (active) setLoadedQuery(queryKey);
      });
    return () => {
      active = false;
    };
  }, [search, role, page, queryKey]);

  const promoteGuest = async (user) => {
    setPromotingUserId(user.user_id);
    setError('');
    try {
      const { data } = await apiClient.post(`/students/${user.user_id}/promote`);
      setDirectory((current) => role === 'guest'
        ? { ...current, items: current.items.filter((item) => item.user_id !== user.user_id), total: Math.max(0, current.total - 1) }
        : {
            ...current,
            items: current.items.map((item) => item.user_id === user.user_id ? data : item),
          });
      showToast(`Account #${user.user_id} promoted to Student.`);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not promote this account.');
    } finally {
      setPromotingUserId(null);
    }
  };

  const changeRole = (value) => {
    setRole(value);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
            Account Directory
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Accounts &amp; Requests
          </h1>
        </div>

        <div className="flex items-center gap-2" role="tablist" aria-label="Accounts and membership requests">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'members'}
            onClick={() => setTab('members')}
            className="px-4 py-2 rounded-xl border text-xs font-semibold transition"
            style={tab === 'members'
              ? { background: 'linear-gradient(135deg, var(--cyan), var(--violet))', borderColor: 'transparent', color: '#FFFFFF' }
              : { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-mute)' }}
          >
            Accounts ({directory.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'requests'}
            onClick={() => setTab('requests')}
            className="px-4 py-2 rounded-xl border text-xs font-semibold transition"
            style={tab === 'requests'
              ? { background: 'linear-gradient(135deg, var(--orange), #FF3D71)', borderColor: 'transparent', color: '#FFFFFF' }
              : { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-mute)' }}
          >
            Requests (0)
          </button>
        </div>
      </div>

      {tab === 'members' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative max-w-sm flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-mute)' }} />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search account ID, name, or email"
                aria-label="Search accounts"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs"
                style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
            <select
              value={role}
              onChange={(event) => changeRole(event.target.value)}
              aria-label="Filter by role"
              className="px-3.5 py-2.5 rounded-xl border text-xs"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            >
              <option value="">All roles</option>
              <option value="guest">Guest</option>
              <option value="student">Student</option>
              <option value="event_manager">Event manager</option>
              <option value="admin">Admin</option>
              <option value="super_admin">Super admin</option>
            </select>
          </div>

          {error && <div role="alert" className="vibrant-card p-4 text-sm" style={{ color: 'var(--danger)' }}>{error}</div>}
          {loading ? (
            <div className="vibrant-card p-8 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
              Loading accounts…
            </div>
          ) : directory.items.length === 0 ? (
            <div className="vibrant-card p-8 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
              No accounts found.
            </div>
          ) : (
            <div className="vibrant-card overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase tracking-wide" style={{ borderColor: 'var(--border)', color: 'var(--text-mute)' }}>
                    <th scope="col" className="px-4 py-3">Account ID</th>
                    <th scope="col" className="px-4 py-3">Name</th>
                    <th scope="col" className="px-4 py-3">Login email</th>
                    <th scope="col" className="px-4 py-3">Roles</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    {canPromote && <th scope="col" className="px-4 py-3">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {directory.items.map((user) => (
                    <tr key={user.user_id} className="border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                      <td className="px-4 py-3 font-mono">#{user.user_id}</td>
                      <td className="px-4 py-3">{user.full_name || '—'}</td>
                      <td className="px-4 py-3">{user.email}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {user.roles.map((userRole) => (
                            <span key={userRole} className="rounded-full px-2 py-1 text-[11px] font-semibold" style={{ background: 'var(--surface)', color: 'var(--cyan)' }}>
                              {userRole.replaceAll('_', ' ')}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 capitalize">{user.account_status.replaceAll('_', ' ')}</td>
                      {canPromote && (
                        <td className="px-4 py-3">
                          {user.roles.includes('guest') && (
                            <button
                              type="button"
                              disabled={promotingUserId === user.user_id}
                              onClick={() => promoteGuest(user)}
                              className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-50"
                            >
                              {promotingUserId === user.user_id ? 'Promoting…' : 'Promote to Student'}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {directory.total_pages > 1 && (
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-mute)' }}>
              <span>Sorted by account ID · Page {page} of {directory.total_pages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="btn-ghost px-3 py-1.5 disabled:opacity-50">Previous</button>
                <button type="button" disabled={page >= directory.total_pages} onClick={() => setPage((value) => value + 1)} className="btn-ghost px-3 py-1.5 disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
          {!loading && directory.items.length > 0 && directory.total_pages <= 1 && (
            <p className="text-xs" style={{ color: 'var(--text-mute)' }}>Sorted by unique account ID.</p>
          )}
        </div>
      ) : (
        <div className="vibrant-card p-10 text-center space-y-3">
          <Users className="w-8 h-8 mx-auto" style={{ color: 'var(--orange)' }} />
          <h2 className="font-display font-bold">Membership requests</h2>
          <p className="max-w-lg mx-auto text-sm" style={{ color: 'var(--text-mute)' }}>
            This is where users will apply to join the club. Applications are not enabled yet, so this tab is intentionally empty.
          </p>
        </div>
      )}
    </div>
  );
}
