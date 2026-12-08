import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { CategoryDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const CategoriesPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<CategoryDto[]>('/categories');
      setCategories(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [locale]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>{t('navCategories')}</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && categories.length === 0 && <EmptyState />}
      {!loading && !error && categories.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 18 }}>
          {categories.map((c) => (
            <Link key={c.id} to={`/catalog?category=${c.slug}`} className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--neon-cyan)' }}>{c.name}</h3>
              {c.description && <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{c.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
