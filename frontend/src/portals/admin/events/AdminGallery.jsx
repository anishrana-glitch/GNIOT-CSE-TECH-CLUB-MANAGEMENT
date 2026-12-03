import { useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { GalleryArtwork } from '../../../components/common/GalleryArtwork';
import { Modal } from '../../../components/common/Modal';

export function AdminGallery() {
  const { gallery, addGalleryAlbum } = useClubData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    date: 'Dec 03, 2026',
    venue: 'Block II Lab 304',
    category: 'Systems',
    accent: 'cyan',
    photos: 20,
    summary: '',
  });

  const handlePublish = (e) => {
    e.preventDefault();
    const album = addGalleryAlbum({ ...form, photos: Number(form.photos) || 20 });
    showToast(`Published album ${album.code} to Student Event Gallery!`);
    setModalOpen(false);
    setForm({
      title: '',
      date: 'Dec 03, 2026',
      venue: 'Block II Lab 304',
      category: 'Systems',
      accent: 'cyan',
      photos: 20,
      summary: '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>
            Media Archives
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Event Gallery Manager
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-cyber shimmer-surface px-4 py-2.5 text-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Publish Album</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {gallery.map((item, idx) => (
          <div key={item.code} className="vibrant-card overflow-hidden flex flex-col">
            <div className="p-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-mono font-bold" style={{ color: 'var(--cyan)' }}>
                  {item.code}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                  <Camera className="w-3 h-3" />
                  {item.photos} Photos
                </span>
              </div>
              <GalleryArtwork accent={item.accent} variant={idx} height={126} />
            </div>
            <div className="p-4 space-y-1">
              <h2 className="font-display font-bold text-base">{item.title}</h2>
              <div className="text-xs" style={{ color: 'var(--text-mute)' }}>
                {item.date} · {item.venue}
              </div>
              <p className="text-xs pt-1 line-clamp-2" style={{ color: 'var(--text-mute)' }}>
                {item.summary}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        tag="GALLERY ARCHIVE"
        title="Publish New Event Album"
      >
        <form onSubmit={handlePublish} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Album Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Systems Hackathon Highlight Reel"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Category
              </label>
              <input
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
                Cover Theme
              </label>
              <select
                value={form.accent}
                onChange={(e) => setForm({ ...form, accent: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
              >
                <option value="cyan">Cyber Cyan</option>
                <option value="orange">Solar Orange</option>
                <option value="violet">Ultraviolet</option>
                <option value="emerald">Neon Emerald</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-mute)' }}>
              Recap Summary
            </label>
            <textarea
              rows={3}
              required
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Key moments and outcomes from the session..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border-strong)', color: 'var(--text)' }}
            />
          </div>

          <button type="submit" className="btn-cyber w-full py-2.5 text-xs font-semibold">
            Publish to Student Gallery
          </button>
        </form>
      </Modal>
    </div>
  );
}
