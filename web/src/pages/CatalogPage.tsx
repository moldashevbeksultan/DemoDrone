import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ShoppingCart, Heart } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { DroneDto, PageResponse } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const CatalogPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [drones, setDrones] = useState<DroneDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const category = searchParams.get('category') ?? undefined;

  const fetchCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PageResponse<DroneDto>>('/drones', {
        params: { q: query || undefined, category, size: 24 },
      });
      setDrones(res.data.content);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCatalog();
  }, [category, locale]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (query) next.set('q', query);
    else next.delete('q');
    setSearchParams(next);
    void fetchCatalog();
  };

  const addToCart = async (droneId: string) => {
    try {
      await apiClient.post('/cart/items', { droneId, quantity: 1 });
      setActionMessage('OK');
    } catch (err) {
      setActionMessage(extractApiError(err));
    }
  };

  const addToFavorites = async (droneId: string) => {
    try {
      await apiClient.post('/favorites', { droneId });
      setActionMessage('OK');
    } catch (err) {
      setActionMessage(extractApiError(err));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>{t('navCatalog')}</h1>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, minWidth: 280 }}>
          <input
            className="input-dark"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
          />
          <button type="submit" className="btn-neon">
            <Search size={18} />
          </button>
        </form>
      </div>

      {actionMessage && (
        <div className="glass-card" style={{ padding: '10px 16px', color: 'var(--neon-cyan)' }}>
          {actionMessage}
        </div>
      )}

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void fetchCatalog()} />}
      {!loading && !error && drones.length === 0 && <EmptyState />}

      {!loading && !error && drones.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 20 }}>
          {drones.map((drone) => (
            <div key={drone.id} className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <Link to={`/drones/${drone.slug}`} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--neon-cyan)', fontSize: '0.8rem', fontWeight: 600 }}>{drone.categoryName}</span>
                  <span style={{ fontWeight: 700 }}>${drone.basePrice}</span>
                </div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{drone.name}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{drone.shortDesc}</p>
              </Link>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-neon" style={{ flex: 1 }} onClick={() => void addToCart(drone.id)}>
                  <ShoppingCart size={16} /> {t('addToCart')}
                </button>
                <button className="btn-secondary" onClick={() => void addToFavorites(drone.id)} title={t('addToFavorites')}>
                  <Heart size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
