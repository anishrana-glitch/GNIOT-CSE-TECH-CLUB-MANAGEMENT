import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera, CheckCircle2, Download, ExternalLink, Film, Images,
  Search, Trash2, UploadCloud, Video, XCircle,
} from 'lucide-react';
import apiClient from '../../../services/apiClient';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { Modal } from '../../../components/common/Modal';
import { QrMatrix } from '../../../components/common/QrMatrix';

const CATEGORIES = [
  'Event Highlights', 'Opening Ceremony', 'Technical Events', 'Cultural Events',
  'Workshops', 'Guest Sessions', 'Award Ceremonies', 'Closing Ceremony',
];

const API_ORIGIN = apiClient.defaults.baseURL.replace(/\/api\/v1\/?$/, '');

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`;
};

export function AdminGallery() {
  const { events } = useClubData();
  const { showToast } = useToast();
  const fileInput = useRef(null);
  const [dashboard, setDashboard] = useState({ totals: {}, recentUploads: [] });
  const [galleries, setGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [form, setForm] = useState({
    eventId: events[0]?.id || '',
    title: events[0]?.title || '',
    category: 'Event Highlights',
    caption: '',
    visibility: 'private',
  });
  const [files, setFiles] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, galleryRes] = await Promise.all([
        apiClient.get('/media/dashboard'),
        apiClient.get('/media/galleries', { params: { include_pending: true } }),
      ]);
      setDashboard(statsRes.data);
      setGalleries(galleryRes.data.galleries);
    } catch {
      showToast('Media API unavailable. Start the FastAPI backend.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    // Loading state is synchronized with the external media API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const allMedia = galleries.flatMap((gallery) =>
    gallery.media.map((media) => ({ ...media, galleryTitle: gallery.title, galleryId: gallery.id }))
  );
  const filtered = allMedia.filter((media) => {
    const matchStatus = statusFilter === 'all' || media.approval_status === statusFilter;
    const matchCategory = categoryFilter === 'all' || media.category === categoryFilter;
    const q = query.trim().toLowerCase();
    const matchQuery = !q || `${media.original_name} ${media.category} ${media.galleryTitle}`.toLowerCase().includes(q);
    return matchStatus && matchCategory && matchQuery;
  });

  const selectEvent = (eventId) => {
    const event = events.find((item) => item.id === eventId);
    setForm((prev) => ({ ...prev, eventId, title: event?.title || prev.title }));
  };

  const setSelectedFiles = (incoming) => {
    const list = Array.from(incoming || []);
    setFiles(list);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!files.length) {
      showToast('Select at least one image or video.', 'warning');
      return;
    }
    setUploading(true);
    setProgress(0);
    const body = new FormData();
    body.append('event_id', form.eventId);
    body.append('title', form.title);
    body.append('category', form.category);
    body.append('caption', form.caption);
    body.append('visibility', form.visibility);
    const eventData = events.find((item) => item.id === form.eventId);
    body.append('event_date', eventData?.date || '');
    files.forEach((file) => body.append('files', file));
    try {
      await apiClient.post('/media/upload', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          setProgress(Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1)));
        },
      });
      showToast(`${files.length} file${files.length > 1 ? 's' : ''} uploaded for approval`);
      setUploadOpen(false);
      setFiles([]);
      setProgress(0);
      await load();
    } catch (error) {
      showToast(error?.response?.data?.detail || 'Upload failed.', 'warning');
    } finally {
      setUploading(false);
    }
  };

  const review = async (media, status) => {
    let reason = '';
    if (status === 'rejected') {
      reason = window.prompt('Optional rejection reason') || '';
    }
    try {
      await apiClient.patch(`/media/${media.id}/approval`, { status, reason });
      showToast(`${media.original_name} ${status}`);
      await load();
    } catch (error) {
      showToast(error?.response?.data?.detail || `Could not ${status} media.`, 'warning');
    }
  };

  const removeMedia = async (media) => {
    if (!window.confirm(`Delete ${media.original_name}?`)) return;
    try {
      await apiClient.delete(`/media/${media.id}`);
      showToast('Media deleted', 'info');
      await load();
    } catch (error) {
      showToast(error?.response?.data?.detail || 'Could not delete media.', 'warning');
    }
  };

  const toggleVisibility = async (gallery) => {
    const visibility = gallery.visibility === 'public' ? 'private' : 'public';
    try {
      await apiClient.patch(`/media/galleries/${gallery.id}/visibility`, { visibility });
      showToast(`Gallery is now ${visibility}`);
      await load();
    } catch (error) {
      showToast(error?.response?.data?.detail || 'Could not update gallery access.', 'warning');
    }
  };

  const totals = dashboard.totals || {};
  const cards = [
    { label: 'Photos', value: totals.photos || 0, icon: Camera, color: 'var(--cyan)' },
    { label: 'Videos', value: totals.videos || 0, icon: Video, color: 'var(--violet)' },
    { label: 'Galleries', value: totals.galleries || 0, icon: Images, color: 'var(--orange)' },
    { label: 'Pending', value: totals.pending || 0, icon: UploadCloud, color: 'var(--gold)' },
  ];

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>Media Control</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Media Management</h1>
        </div>
        <button type="button" onClick={() => setUploadOpen(true)} className="btn-cyber shimmer-surface px-4 py-2.5 text-xs">
          <UploadCloud className="w-4 h-4" /><span>Upload Media</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="vibrant-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: 'var(--text-mute)' }}>{label}</span>
              <Icon className="w-4 h-4" style={{ color }} />
            </div>
            <div className="font-display text-2xl font-bold mt-2">{value}</div>
          </div>
        ))}
      </div>

      <div className="vibrant-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold">Storage Usage</div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>{formatBytes(totals.storageBytes)} stored locally</div>
        </div>
        <div className="w-full sm:w-64 h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-alt)' }}>
          <div className="h-full rounded-full" style={{ width: `${Math.min(100, ((totals.storageBytes || 0) / (2 * 1024 ** 3)) * 100)}%`, background: 'linear-gradient(90deg,var(--cyan),var(--violet))' }} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {['all', 'pending', 'approved', 'rejected'].map((status) => (
          <button key={status} type="button" onClick={() => setStatusFilter(status)}
            className="px-3 py-1.5 rounded-xl border text-xs font-semibold capitalize"
            style={statusFilter === status ? { background: 'var(--violet)', borderColor: 'var(--violet)', color: '#fff' } : { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-mute)' }}>
            {status}
          </button>
        ))}
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-1.5 rounded-xl border text-xs" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}>
          <option value="all">All categories</option>
          {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
        </select>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-mute)' }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search media..." className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
      </div>

      {loading ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>Loading media archive...</div>
      ) : filtered.length === 0 ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>No media matches this view.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((media) => (
            <div key={media.id} className="vibrant-card overflow-hidden">
              <button type="button" onClick={() => setPreview(media)} className="w-full h-44 block overflow-hidden" style={{ background: 'var(--surface-alt)' }}>
                {media.media_type === 'image' ? (
                  <img src={`${API_ORIGIN}${media.url}`} alt={media.caption || media.original_name} className="w-full h-full object-cover" />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center gap-2" style={{ color: 'var(--violet)' }}><Film className="w-9 h-9" /><span className="text-xs">Play video</span></div>
                )}
              </button>
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{media.original_name}</div>
                    <div className="text-[11px] mt-1 truncate" style={{ color: 'var(--text-mute)' }}>{media.galleryTitle} · {media.category}</div>
                  </div>
                  <span className="shrink-0 px-2 py-1 rounded-full text-[10px] font-bold uppercase" style={{ background: media.approval_status === 'approved' ? 'var(--emerald-soft)' : media.approval_status === 'rejected' ? 'var(--danger-soft)' : 'var(--gold-soft)', color: media.approval_status === 'approved' ? 'var(--emerald)' : media.approval_status === 'rejected' ? 'var(--danger)' : 'var(--gold)' }}>{media.approval_status}</span>
                </div>
                <div className="flex items-center gap-2">
                  {media.approval_status !== 'approved' && <button type="button" onClick={() => review(media, 'approved')} className="btn-ghost px-2.5 py-2 text-xs" style={{ color: 'var(--emerald)' }}><CheckCircle2 className="w-3.5 h-3.5" />Approve</button>}
                  {media.approval_status !== 'rejected' && <button type="button" onClick={() => review(media, 'rejected')} className="btn-ghost px-2.5 py-2 text-xs" style={{ color: 'var(--danger)' }}><XCircle className="w-3.5 h-3.5" />Reject</button>}
                  <a href={`${API_ORIGIN}${media.download_url}`} className="btn-ghost px-2.5 py-2 text-xs" title="Download"><Download className="w-3.5 h-3.5" /></a>
                  <button type="button" onClick={() => removeMedia(media)} className="btn-ghost px-2.5 py-2 text-xs ml-auto" style={{ color: 'var(--danger)' }} aria-label="Delete media"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold">Gallery Access & Sharing</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {galleries.map((gallery) => (
            <div key={gallery.id} className="vibrant-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold">{gallery.title}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>{gallery.event_date || 'Event date'} · {gallery.media.length} approved items</div>
                </div>
                <button type="button" onClick={() => toggleVisibility(gallery)} className="btn-ghost px-3 py-2 text-xs">{gallery.visibility === 'public' ? 'Make Private' : 'Publish Public'}</button>
              </div>
              {gallery.visibility === 'public' && gallery.share_token && (
                <div className="mt-4 flex items-center gap-4">
                  <QrMatrix seed={gallery.share_token} size={88} />
                  <div className="min-w-0">
                    <div className="text-xs" style={{ color: 'var(--text-mute)' }}>Share link</div>
                    <div className="text-xs font-mono truncate max-w-[260px]">{window.location.origin}/shared/gallery/{gallery.share_token}</div>
                    <div className="flex gap-2 mt-2">
                      <button type="button" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/shared/gallery/${gallery.share_token}`)} className="btn-ghost px-2.5 py-2 text-xs"><ExternalLink className="w-3.5 h-3.5" />Copy link</button>
                      <a href={`${API_ORIGIN}/api/v1/media/galleries/${gallery.id}/download`} className="btn-ghost px-2.5 py-2 text-xs"><Download className="w-3.5 h-3.5" />ZIP</a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <Modal open={uploadOpen} onClose={() => !uploading && setUploadOpen(false)} tag="MEDIA UPLOAD" title="Upload event media">
        <form onSubmit={handleUpload} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-mute)' }}>Event</label>
              <select value={form.eventId} onChange={(e) => selectEvent(e.target.value)} required className="w-full px-3 py-2.5 rounded-xl border text-sm" style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}>
                {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-mute)' }}>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border text-sm" style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-mute)' }}>Gallery title</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="w-full px-3 py-2.5 rounded-xl border text-sm" style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-mute)' }}>Caption</label>
            <input value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border text-sm" style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          </div>
          <div
            onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); setSelectedFiles(e.dataTransfer.files); }}
            className="rounded-xl border-2 border-dashed p-6 text-center cursor-pointer"
            style={{ borderColor: dragging ? 'var(--cyan)' : 'var(--border-strong)', background: 'var(--surface-alt)' }}
            onClick={() => fileInput.current?.click()}
          >
            <input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => setSelectedFiles(e.target.files)} />
            <UploadCloud className="w-8 h-8 mx-auto" style={{ color: 'var(--cyan)' }} />
            <div className="text-sm font-semibold mt-2">Drop images or videos here</div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>{files.length ? `${files.length} file(s) selected` : 'or click to browse · Images 20 MB · Videos 100 MB'}</div>
          </div>
          {uploading && <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-alt)' }}><div className="h-full" style={{ width: `${progress}%`, background: 'linear-gradient(90deg,var(--cyan),var(--violet))' }} /></div>}
          <button type="submit" disabled={uploading} className="btn-cyber w-full py-2.5 text-xs font-semibold">{uploading ? `Uploading ${progress}%` : 'Upload for Approval'}</button>
        </form>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} tag={preview?.category} title={preview?.original_name || 'Media preview'} maxWidth="max-w-3xl">
        {preview && (
          <div className="space-y-3">
            {preview.media_type === 'image' ? (
              <img src={`${API_ORIGIN}${preview.url}`} alt={preview.caption || preview.original_name} className="w-full max-h-[70vh] object-contain rounded-xl" />
            ) : (
              <video src={`${API_ORIGIN}${preview.url}`} controls className="w-full max-h-[70vh] rounded-xl" />
            )}
            {preview.caption && <p className="text-sm" style={{ color: 'var(--text-mute)' }}>{preview.caption}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
