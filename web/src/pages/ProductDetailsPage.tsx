import { Illustration } from '../features/customizer3d/Illustration';
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, Heart, Box } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { Reviews } from '../features/reviews/Reviews';
import { DroneDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';

export const ProductDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const signIn = () => navigate('/login', { state: { from: location.pathname + location.search } });
  const [drone, setDrone] = useState<DroneDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<DroneDto>(`/drones/${slug}`);
      setDrone(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [slug, locale]);

  if (loading) return <LoadingState />;
  if (error || !drone) return <ErrorState message={error ?? t('missing')} onRetry={() => void load()} />;

  return (
    <div className="glass-card" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <span style={{ color: 'var(--neon-cyan)', fontSize: '0.85rem', fontWeight: 600 }}>{drone.categoryName}</span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginTop: 4 }}>{drone.name}</h1>
        </div>
        <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--neon-cyan)' }}>${drone.basePrice}</div>
      </div>

      <Illustration droneSku={drone.sku} categorySlug={drone.categorySlug}/>
<p style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>{drone.description ?? drone.shortDesc}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
        <div className="glass-card" style={{ padding: 14 }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{t('flightTime')}</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{drone.maxFlightTimeMin} {t('minutes')}</div>
        </div>
        <div className="glass-card" style={{ padding: 14 }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{t('maxSpeed')}</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{drone.maxSpeedKmh} {t('kmh')}</div>
        </div>
        <div className="glass-card" style={{ padding: 14 }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{t('range')}</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{drone.maxRangeKm} {t('km')}</div>
        </div>
      </div>

      {statusMsg && <div style={{ color: 'var(--neon-cyan)' }}>{statusMsg}</div>}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <button disabled={drone.stockQty < 1} className="btn-neon" onClick={async () => {
          if (!user) return signIn();
          try {
            await apiClient.post('/cart/items', { droneId: drone.id, quantity: 1 });
            setStatusMsg(t('added'));
          } catch (e) { setStatusMsg(extractApiError(e)); }
        }}>
          <ShoppingCart size={18} /> {t(drone.stockQty ? 'addToCart' : 'soldOut')}
        </button>

        <button className="btn-secondary" onClick={async () => {
          if (!user) return signIn();
          try {
            await apiClient.post('/favorites', { droneId: drone.id });
            setStatusMsg(t('liked'));
          } catch (e) { setStatusMsg(extractApiError(e)); }
        }}>
          <Heart size={18} /> {t('addToFavorites')}
        </button>

        {drone.customizable && (
          <Link to={`/customizer?droneId=${drone.id}`} className="btn-secondary">
            <Box size={18} /> {t('customize3d')}
          </Link>
        )}
      </div>
      <Reviews key={drone.id} droneId={drone.id} />
    </div>
  );
};
