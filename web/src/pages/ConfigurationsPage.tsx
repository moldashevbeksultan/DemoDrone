import React, { useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { ConfigurationDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const ConfigurationsPage: React.FC = () => {
  const { t } = useLanguage();
  const [configs, setConfigs] = useState<ConfigurationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<ConfigurationDto[]>('/configurations/my');
      setConfigs(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{t('navConfigs')}</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && configs.length === 0 && <EmptyState />}
      {!loading && !error && configs.map((cfg) => (
        <div key={cfg.id} className="glass-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700 }}>{cfg.title}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--neon-cyan)' }}>{cfg.sourceType}</div>
          </div>
          <div style={{ fontWeight: 700 }}>${cfg.calculatedPrice}</div>
        </div>
      ))}
    </div>
  );
};
