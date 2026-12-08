import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { apiClient } from '../shared/api/apiClient';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';
import { money, message, useCart } from './commerce';
import './commerce.css';

export function CartPage() {
  const { cart, error, setError, busy, setBusy, load, ru } = useCart();
  async function change(id: string, quantity?: number) {
    setBusy(true);
    try {
      if (quantity === undefined) await apiClient.delete('/cart/items/' + id);
      else await apiClient.patch('/cart/items/' + id, { quantity });
      await load();
    } catch (e) {
      setError(message(e, ru));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="shop">
      <h1>{ru ? 'Корзина' : 'Cart'}</h1>
      {error && <ErrorState message={error} onRetry={load} />}
      {!cart && !error && <LoadingState />}
      {cart && !cart.items.length && (
        <p>
          {ru ? 'Корзина пока пуста.' : 'Your cart is empty.'}{' '}
          <Link to="/catalog">{ru ? 'Открыть каталог' : 'Browse drones'}</Link>
        </p>
      )}
      {cart?.items.map((i) => (
        <article className="glass-card shop-row" key={i.id}>
          <div>
            <strong>{i.title}</strong>
            <small>
              {money(i.unitPrice)} × {i.quantity}
            </small>
          </div>
          <div className="shop-actions">
            <button
              className="btn-secondary"
              aria-label={ru ? 'Уменьшить' : 'Decrease'}
              disabled={busy || i.quantity <= 1}
              onClick={() => change(i.id, i.quantity - 1)}
            >
              −
            </button>
            <output>{i.quantity}</output>
            <button
              className="btn-secondary"
              aria-label={ru ? 'Увеличить' : 'Increase'}
              disabled={busy || i.quantity >= 99}
              onClick={() => change(i.id, i.quantity + 1)}
            >
              +
            </button>
            <button
              className="btn-secondary"
              aria-label={ru ? 'Удалить' : 'Remove'}
              disabled={busy}
              onClick={() => change(i.id)}
            >
              <Trash2 size={18} />
            </button>
          </div>
          <strong>{money(i.lineTotal)}</strong>
        </article>
      ))}
      {!!cart?.items.length && (
        <footer className="shop-row">
          <strong>
            {ru ? 'Итого' : 'Total'} {money(cart.totalAmount)}
          </strong>
          {!busy && (
            <Link className="btn-neon" to="/checkout">
              {ru ? 'Оформить заказ' : 'Checkout'}
            </Link>
          )}
        </footer>
      )}
    </section>
  );
}
