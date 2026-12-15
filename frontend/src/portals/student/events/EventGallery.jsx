import { useEffect, useState } from 'react';
import { Calendar, Camera, MapPin, Sparkles } from 'lucide-react';
import { getAccentByKey } from '../../../utils/accentMap';
import { GalleryArtwork } from '../../../components/common/GalleryArtwork';
import { Modal } from '../../../components/common/Modal';
import apiClient from '../../../services/apiClient';

export function EventGallery() {
  const [filterCat, setFilterCat] = useState('All');
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [apiGalleries, setApiGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiClient.get('/media/public/galleries')
      .then((response) => {
        if (active) setApiGalleries(response.data.galleries || []);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.detail || 'Could not load event galleries.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const apiOrigin = apiClient.defaults.baseURL.replace(/\/api\/v1\/?$/, '');
  const liveGalleries = apiGalleries.map((item) => ({
    code: `ARC-${item.id}`,
    title: item.title,
    date: item.event_date || 'Event archive',
    venue: 'GNIOT CSE Tech Club',
    category: item.media?.[0]?.category || 'Event Highlights',
    accent: 'cyan',
    photos: item.media?.filter((media) => media.media_type === 'image').length || 0,
    summary: `${item.media?.length || 0} approved media items`,
    frames: item.media?.map((media) => ({
      label: media.original_name,
      caption: media.caption || 'Approved event media',
      url: `${apiOrigin}${media.url}`,
      mediaType: media.media_type,
    })) || [],
  }));
  const categories = ['All', ...Array.from(new Set(liveGalleries.map((g) => g.category)))];

  const items =
    filterCat === 'All' ? liveGalleries : liveGalleries.filter((g) => g.category === filterCat);

  const openAlbum = (album) => {
    setActiveAlbum(album);
    setFrameIndex(0);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b flex flex-wrap items-end justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>
            Past Highlights
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">Event Gallery</h1>
        </div>
        <span className="font-mono text-xs" style={{ color: 'var(--text-mute)' }}>
          {items.length} Curated Archives
        </span>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {categories.map((cat) => {
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition"
              style={
                active
                  ? {
                      background: 'linear-gradient(135deg, var(--violet), var(--pink))',
                      borderColor: 'transparent',
                      color: 'var(--on-accent)',
                    }
                  : {
                      background: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-mute)',
                    }
              }
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      {error && (
        <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>{error}</p>
      )}
      {loading ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          Loading published galleries…
        </div>
      ) : items.length === 0 ? (
        <div className="vibrant-card p-10 text-center text-sm" style={{ color: 'var(--text-mute)' }}>
          No public event galleries have been published yet.
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item, idx) => {
          const token = getAccentByKey(item.accent);
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => openAlbum(item)}
              className="vibrant-card text-left overflow-hidden group flex flex-col"
            >
              <div className="p-3.5 border-b relative" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span
                    className="font-mono font-bold px-2 py-0.5 rounded-md"
                    style={{ background: token.soft, color: token.color }}
                  >
                    {item.code}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                    <Camera className="w-3 h-3" />
                    {item.photos} Photos
                  </span>
                </div>
                <div className="transition-transform duration-300 group-hover:scale-[1.03]">
                  <GalleryArtwork accent={item.accent} variant={idx} height={132} />
                </div>
              </div>

              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h2 className="font-display font-bold text-base group-hover:text-[var(--cyan)] transition">
                    {item.title}
                  </h2>
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-mute)' }}>
                    {item.summary}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" style={{ color: token.color }} />
                    {item.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" style={{ color: token.color }} />
                    {item.venue}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      )}

      {/* Lightbox Modal */}
      <Modal
        open={!!activeAlbum}
        onClose={() => setActiveAlbum(null)}
        tag={activeAlbum?.code}
        title={activeAlbum?.title || ''}
        maxWidth="max-w-2xl"
      >
        {activeAlbum && (
          <div className="space-y-4">
            {activeAlbum.frames?.[frameIndex]?.url ? (
              activeAlbum.frames[frameIndex].mediaType === 'video' ? (
                <video
                  src={activeAlbum.frames[frameIndex].url}
                  controls
                  className="w-full max-h-[420px] rounded-xl"
                  style={{ background: 'var(--surface-alt)' }}
                />
              ) : (
                <img
                  src={activeAlbum.frames[frameIndex].url}
                  alt={activeAlbum.frames[frameIndex].label}
                  className="w-full max-h-[420px] object-contain rounded-xl"
                  style={{ background: 'var(--surface-alt)' }}
                />
              )
            ) : (
              <GalleryArtwork
                accent={activeAlbum.accent}
                variant={frameIndex}
                height={210}
              />
            )}

            {/* Interactive Frame Switcher */}
            {activeAlbum.frames?.length > 0 && (
              <div className="space-y-3">
                <div
                  className="p-3.5 rounded-xl border"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <div className="font-mono text-xs font-bold" style={{ color: 'var(--cyan)' }}>
                    FRAME 0{frameIndex + 1} · {activeAlbum.frames[frameIndex]?.label}
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>
                    {activeAlbum.frames[frameIndex]?.caption}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {activeAlbum.frames.map((fr, i) => (
                    <button
                      key={fr.label}
                      type="button"
                      onClick={() => setFrameIndex(i)}
                      className="px-3 py-2 rounded-xl border text-left text-xs transition"
                      style={
                        frameIndex === i
                          ? {
                              background: 'var(--violet-soft)',
                              borderColor: 'var(--violet)',
                              color: 'var(--text)',
                            }
                          : {
                              background: 'var(--surface-alt)',
                              borderColor: 'var(--border)',
                              color: 'var(--text-mute)',
                            }
                      }
                    >
                      <div className="font-mono text-[10px]">0{i + 1}</div>
                      <div className="font-semibold truncate">{fr.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-mute)' }}>
              {activeAlbum.summary}
            </p>

            {activeAlbum.highlights?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeAlbum.highlights.map((hl) => (
                  <span
                    key={hl}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{
                      background: 'var(--surface-alt)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <Sparkles className="w-3 h-3" style={{ color: 'var(--gold)' }} />
                    {hl}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
