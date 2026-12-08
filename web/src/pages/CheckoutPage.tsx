import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { OrderDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';

export const CheckoutPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [streetLine, setStreetLine] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiClient.post<OrderDto>(
        '/orders',
        {
          shippingAddress: { country, city, streetLine, postalCode },
          paymentMethod: 'CARD_ONLINE',
          customerNote: note || undefined,
        },
        { headers: { 'Idempotency-Key': crypto.randomUUID() } }
      );
      navigate('/orders');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <form onSubmit={handleOrder} className="glass-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('checkout')}</h1>
        {error && <div style={{ color: '#fca5a5' }}>{error}</div>}
        <input className="input-dark" required placeholder="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
        <input className="input-dark" required placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <input className="input-dark" required placeholder="Street, building, apt" value={streetLine} onChange={(e) => setStreetLine(e.target.value)} />
        <input className="input-dark" required placeholder="Postal Code" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
        <textarea className="input-dark" rows={3} placeholder="Comment" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" className="btn-neon" disabled={loading}>
          {loading ? t('loading') : t('placeOrder')}
        </button>
      </form>
    </div>
  );
};
