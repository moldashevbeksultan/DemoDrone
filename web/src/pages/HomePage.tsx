import { Illustration } from '../features/customizer3d/Illustration';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, Zap } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { CategoryDto, DroneDto, PageResponse } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const HomePage: React.FC = () => {
  const { t, locale } = useLanguage();
  const [featured, setFeatured] = useState<DroneDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dronesRes, catsRes] = await Promise.all([
        apiClient.get<PageResponse<DroneDto>>('/drones', { params: { featured: true, size: 6 } }),
        apiClient.get<CategoryDto[]>('/categories'),
      ]);
      setFeatured(dronesRes.data.content);
      setCategories(catsRes.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [locale]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      <section className="glass-card" style={{
        padding: 'clamp(22px, 5vw, 48px) clamp(16px, 4vw, 32px)',
        background: 'radial-gradient(circle at top right, rgba(0,240,255,0.14), rgba(139,92,246,0.12), rgba(13,17,23,0.96))',
      }}>
        <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span style={{ color: 'var(--neon-cyan)', fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.12em' }}>
            {t('lesson')}
          </span>
          <h1 style={{ fontSize: 'clamp(1.7rem, 4vw, 3rem)', fontWeight: 800, lineHeight: 1.15 }}>
            <span className="neon-text">{t('heroTitle')}</span>
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>{t('heroSubtitle')}</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
            <Link to="/catalog" className="btn-neon">
              {t('exploreCatalog')} <ArrowRight size={18} />
            </Link>
            <Link to="/customizer" className="btn-secondary">
              <Cpu size={18} /> {t('launchCustomizer')}
            </Link>
          </div>
        </div>
      </section>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void loadData()} />}

      {!loading && !error && (
        <>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{t('navCategories')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 14 }}>
              {categories.map((cat) => (
                <Link key={cat.id} to={`/catalog?category=${cat.slug}`} className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <Zap size={20} style={{ color: 'var(--neon-purple)' }} />
                  <span style={{ fontWeight: 600 }}>{cat.name}</span>
                </Link>
              ))}
            </div>
          </section>

          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{t('navCatalog')}</h2>
            {featured.length === 0 ? (
              <EmptyState />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: 20 }}>
                {featured.map((drone) => (
                  <Link key={drone.id} to={`/drones/${drone.slug}`} className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Illustration droneSku={drone.sku} categorySlug={drone.categorySlug}/>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--neon-cyan)', fontWeight: 600 }}>{drone.categoryName}</span>
                      <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>${drone.basePrice}</span>
                    </div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{drone.name}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{drone.shortDesc}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
