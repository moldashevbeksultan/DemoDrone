import React, { useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { OrderDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const OrdersPage: React.FC = () => {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<OrderDto[]>('/orders');
      setOrders(res.data);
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
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{t('navOrders')}</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && orders.length === 0 && <EmptyState />}
      {!loading && !error && orders.map((order) => (
        <div key={order.id} className="glass-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--neon-cyan)' }}>{order.orderNumber}</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{new Date(order.createdAt).toLocaleString()}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700 }}>${order.totalAmount}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--neon-purple)' }}>{order.status}</div>
          </div>
        </div>
      ))}
    </div>
  );
};
