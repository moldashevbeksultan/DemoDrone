import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiClient } from '../shared/api/apiClient';
import type { OrderDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';
import { money, message } from './commerce';
import './commerce.css';

type Line = {
  id: string;
  title: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  snapshot: {
    hullName?: string;
    baseDroneName?: string;
    colorScheme?: { hull?: string; led?: string };
    selectedComponents?: { componentId: string; name: string; nameEn?: string; priceDelta: number }[];
  };
};
type Detail = OrderDto & { paymentMethod: string; items: Line[] };
const statuses: Record<string, string> = {
  PENDING: 'Принят',
  CONFIRMED: 'Подтверждён',
  ASSEMBLING: 'Сборка',
  QUALITY_CHECK: 'Проверка',
  SHIPPED: 'Отправлен',
  DELIVERED: 'Завершён',
  CANCELLED: 'Отменён',
};
export function OrdersPage() {
  const ru = useLanguage().locale === 'ru';
  const created = useLocation().state?.created;
  const [orders, setOrders] = useState<Detail[]>();
  const [error, setError] = useState('');
  async function load() {
    setError('');
    try {
      setOrders((await apiClient.get<Detail[]>('/orders')).data);
    } catch (e) {
      setError(message(e, ru));
    }
  }
  useEffect(() => {
    void load();
  }, [ru]);
  return (
    <section className="shop">
      <div className="shop-row">
        <h1>{ru ? 'Мои заказы' : 'My orders'}</h1>
        <button className="btn-secondary" onClick={load}>
          {ru ? 'Обновить' : 'Refresh'}
        </button>
      </div>
      {created && (
        <p role="status">
          {ru ? 'Заказ сохранён' : 'Order saved'} · {created}
        </p>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {!orders && !error && <LoadingState />}
      {orders?.length === 0 && (
        <Link to="/catalog">{ru ? 'Заказов пока нет. Открыть каталог' : 'No orders yet. Browse drones'}</Link>
      )}
      {orders?.map((o) => (
        <details className="glass-card" key={o.id} open={created === o.orderNumber}>
          <summary>
            {o.orderNumber} · {money(o.totalAmount)}
            <small>
              {new Date(o.createdAt).toLocaleString(ru ? 'ru' : 'en')} ·{' '}
              {ru ? (statuses[o.status] ?? o.status) : o.status.replace(/_/g, ' ')} ·{' '}
              {o.paymentMethod === 'DEMO' ? (ru ? 'Учебный заказ' : 'Classroom order') : o.paymentStatus}
            </small>
          </summary>
          {o.items.map((i) => (
            <article key={i.id}>
              <div className="shop-row">
                <strong>{i.title}</strong>
                <span>
                  {i.quantity} × {money(i.unitPrice)} = {money(i.lineTotal)}
                </span>
              </div>
              {i.snapshot.baseDroneName !== i.title && <p>{i.snapshot.baseDroneName}</p>}
              {i.snapshot.colorScheme && (
                <small>
                  {ru ? 'Корпус' : 'Hull'} ·{' '}
                  {ru && i.snapshot.hullName
                    ? i.snapshot.hullName
                    : i.snapshot.colorScheme.hull?.replace(/_/g, ' ')}{' '}
                  / LED · {i.snapshot.colorScheme.led}
                </small>
              )}
              {i.snapshot.selectedComponents?.map((c) => (
                <p key={c.componentId}>
                  {ru ? c.name : (c.nameEn ?? c.name)} · {money(c.priceDelta)}
                </p>
              ))}
            </article>
          ))}
        </details>
      ))}
    </section>
  );
}
