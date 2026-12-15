import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Images } from 'lucide-react';
import apiClient from '../services/apiClient';

export function SharedGallery() {
  const { token } = useParams();
  const [gallery, setGallery] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get(`/media/public/galleries/${token}`)
      .then((response) => setGallery(response.data.gallery))
      .catch((requestError) => setError(requestError?.response?.data?.detail || 'Gallery not found or private.'))
      .finally(() => setLoading(false));
  }, [token]);

  const apiOrigin = apiClient.defaults.baseURL.replace(/\/api\/v1\/?$/, '');

  return (
    <main className="min-h-screen p-4 sm:p-8" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <div className="gtc-container max-w-6xl">
        {loading ? (
          <div className="vibrant-card p-12 text-center">Loading public gallery...</div>
        ) : error ? (
          <div className="vibrant-card p-12 text-center">
            <Images className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--violet)' }} />
            <h1 className="font-display text-xl font-bold">{error}</h1>
          </div>
        ) : (
          <>
            <div className="pb-5 mb-6 border-b flex flex-wrap items-end justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--violet)' }}>Public Event Gallery</div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">{gallery.title}</h1>
                <div className="text-xs mt-1" style={{ color: 'var(--text-mute)' }}>{gallery.event_date || 'GNIOT CSE Tech Club'} · {gallery.media.length} published items</div>
              </div>
              <a href={`${apiOrigin}/api/v1/media/public/galleries/${gallery.share_token}/download`} className="btn-cyber px-4 py-2.5 text-xs">
                <Download className="w-4 h-4" />Download ZIP
              </a>
            </div>
            {gallery.media.length === 0 ? (
              <div className="vibrant-card p-12 text-center" style={{ color: 'var(--text-mute)' }}>No approved media has been published yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gallery.media.map((media) => (
                  <article key={media.id} className="vibrant-card overflow-hidden">
                    {media.media_type === 'image' ? (
                      <img src={`${apiOrigin}${media.url}`} alt={media.caption || media.original_name} className="w-full h-56 object-cover" />
                    ) : (
                      <video src={`${apiOrigin}${media.url}`} controls className="w-full h-56 object-cover" style={{ background: 'var(--surface-alt)' }} />
                    )}
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="text-xs truncate" style={{ color: 'var(--text-mute)' }}>{media.caption || media.original_name}</div>
                      <a href={`${apiOrigin}${media.download_url}`} className="btn-ghost p-2" title="Download"><Download className="w-3.5 h-3.5" /></a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
