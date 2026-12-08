import { Illustration } from '../features/customizer3d/Illustration';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ShoppingCart, Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { DroneDto, PageResponse } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const CatalogPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const signIn = () => navigate('/login', { state: { from: location.pathname + location.search } });
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [drones, setDrones] = useState<DroneDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const category = searchParams.get('category') ?? undefined;

  const term = searchParams.get('q') ?? '';
  const sort = searchParams.get('sort') ?? 'name';
  const page = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
  const [pages, setPages] = useState(0);
  const latest = React.useRef(0);
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    next.set(key, value);
    setSearchParams(next);
  };
  const fetchCatalog = async () => {
    const request = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PageResponse<DroneDto>>('/drones', {
        params: { q: term || undefined, category, page, sort, size: 24 },
      });
      if (request !== latest.current) return;
      setPages(res.data.totalPages);
      setDrones(res.data.content);
    } catch (err) {
      if (request === latest.current) setError(extractApiError(err));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCatalog();
  }, [category, locale, term, page, sort]);
  useEffect(() => setQuery(term), [term]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    next.delete('page');
    if (query) next.set('q', query);
    else next.delete('q');
    setSearchParams(next);
  };

  const addToCart = async (droneId: string) => {
    if (!user) return signIn();
    try {
      await apiClient.post('/cart/items', { droneId, quantity: 1 });
      setActionMessage(t('added'));
    } catch (err) {
      setActionMessage(extractApiError(err));
    }
  };

  const addToFavorites = async (droneId: string) => {
    if (!user) return signIn();
    try {
      await apiClient.post('/favorites', { droneId });
      setActionMessage(t('liked'));
    } catch (err) {
      setActionMessage(extractApiError(err));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>{t('navCatalog')}</h1>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, maxWidth: '100%' }}>
          <input aria-label={t('searchPlaceholder')}
            className="input-dark"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
          />
          <button aria-label={t('searchPlaceholder')} type="submit"  className="btn-neon">
            <Search size={18} />
          </button>
        </form>
        <label>{t('sort')}
          <select className="input-dark" value={sort} onChange={e => change('sort', e.target.value)}>
            {['name', 'priceAsc', 'priceDesc'].map(key => <option value={key} key={key}>{t(key)}</option>)}
          </select>
        </label>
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(290px, 100%), 1fr))', gap: 20 }}>
          {drones.map((drone) => (
            <div key={drone.id} className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <Link to={`/drones/${drone.slug}`} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Illustration droneSku={drone.sku} categorySlug={drone.categorySlug}/>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--neon-cyan)', fontSize: '0.8rem', fontWeight: 600 }}>{drone.categoryName}</span>
                  <span style={{ fontWeight: 700 }}>${drone.basePrice}</span>
                </div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{drone.name}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{drone.shortDesc}</p>
              </Link>
              {drone.customizable && <Link className="btn-secondary" style={{textAlign:'center'}} to={'/customizer?droneId='+drone.id}>{t('customize3d')}</Link>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button disabled={!drone.stockQty} className="btn-neon" style={{ flex: 1 }} onClick={() => void addToCart(drone.id)}>
                  <ShoppingCart size={16} /> {t(drone.stockQty ? 'addToCart' : 'soldOut')}
                </button>
                <button className="btn-secondary" onClick={() => void addToFavorites(drone.id)} title={t('addToFavorites')}>
                  <Heart size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {!loading && !error && pages > 1 && <div style={{display:'flex', alignItems:'center', gap:12, flexWrap:'wrap'}}>
        <button className="btn-secondary" disabled={!page} onClick={() => change('page', String(page-1))}>{t('previous')}</button>
        {page+1} / {pages}
        <button className="btn-secondary" disabled={page+1 >= pages} onClick={() => change('page', String(page+1))}>{t('next')}</button>
      </div>}
    </div>
  );
};
