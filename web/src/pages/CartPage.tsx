import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { CartDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState, EmptyState } from '../shared/ui/FeedbackStates';

export const CartPage: React.FC = () => {
  const { t } = useLanguage();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<CartDto>('/cart');
      setCart(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const removeItem = async (itemId: string) => {
    try {
      await apiClient.delete(`/cart/items/${itemId}`);
      await load();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{t('navCart')}</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && (!cart || cart.items.length === 0) && <EmptyState />}
      {!loading && !error && cart && cart.items.length > 0 && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {cart.items.map((item) => (
              <div key={item.id} className="glass-card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{item.title}</div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                    {item.quantity} × ${item.unitPrice} = <strong style={{ color: 'var(--neon-cyan)' }}>${item.lineTotal}</strong>
                  </div>
                </div>
                <button className="btn-secondary" onClick={() => void removeItem(item.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="glass-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>
              {t('total')}: <span style={{ color: 'var(--neon-cyan)' }}>${cart.totalAmount}</span>
            </div>
            <Link to="/checkout" className="btn-neon">{t('checkout')}</Link>
          </div>
        </>
      )}
    </div>
  );
};
