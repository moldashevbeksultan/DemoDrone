import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { ConfigurationDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';
import '../features/customizer3d/build.css';

export function ConfigurationsPage() {
  const { locale, t } = useLanguage();
  const en = locale === 'en';
  const navigate = useNavigate();
  const [items, setItems] = useState<ConfigurationDto[]>();
  const [error, setError] = useState('');
  const [cartError, setCartError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => {
    setError('');
    apiClient
      .get<ConfigurationDto[]>('/configurations/my')
      .then((r) => setItems(r.data))
      .catch((e) => setError(extractApiError(e)));
  };
  useEffect(load, []);
  async function add(id: string) {
    setBusy(true);
    setCartError('');
    try {
      await apiClient.post('/cart/items', { configurationId: id, quantity: 1 });
      navigate('/cart');
    } catch (e) {
      setCartError(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!items) return <LoadingState />;
  return (
    <div className="build-stack">
      <div className="build-row between">
        <h1>{t('navConfigs')}</h1>
        <Link className="btn-neon" to="/catalog">
          {en ? 'New build' : 'Новая сборка'}
        </Link>
      </div>
      {!items.length && <EmptyState />}
      {cartError && (
        <p className="build-error" role="alert">
          {cartError}
        </p>
      )}
      {items.map((c) => (
        <article key={c.id} className="glass-card build-panel">
          <div className="build-row between">
            <h2>{c.title}</h2>
            <strong className="build-price">${c.calculatedPrice.toFixed(2)}</strong>
          </div>
          <p className="build-note">
            {c.sourceType === 'AI_GENERATED'
              ? en
                ? 'With assistant'
                : 'С помощником'
              : en
                ? 'Saved build'
                : 'Сборка'}{' '}
            · {new Date(c.updatedAt).toLocaleString(locale)}
          </p>
          <div className="build-row">
            <Link className="btn-secondary" to={'/customizer?configId=' + c.id}>
              {en ? 'Open build' : 'Открыть сборку'}
            </Link>
            <Link className="btn-secondary" to={'/arena?configId=' + c.id}>
              {en ? 'Arena' : 'Арена'}
            </Link>
            <button disabled={busy} className="btn-neon" onClick={() => add(c.id)}>
              {en ? 'Add to cart' : 'В корзину'}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
