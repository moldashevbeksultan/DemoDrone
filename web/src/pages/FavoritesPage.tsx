import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

interface FavoriteItem {
  id: string;
  title: string;
  price: number;
}

export const FavoritesPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<FavoriteItem[]>('/favorites');
      setItems(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [locale]);

  const remove = async (id: string) => {
    try {
      await apiClient.delete(`/favorites/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{t('navFavorites')}</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && items.length === 0 && <EmptyState />}
      {!loading && !error && items.map((item) => (
        <div key={item.id} className="glass-card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700 }}>{item.title}</div>
            <div style={{ color: 'var(--neon-cyan)' }}>${item.price}</div>
          </div>
          <button aria-label={t('remove') + ' ' + item.title} className="btn-secondary" onClick={() => void remove(item.id)}>
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};
