import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { apiClient } from '../shared/api/apiClient';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';
import { money, message, useCart } from './commerce';
import './commerce.css';

// getRandomValues is available on classroom HTTP. Reuse the key after a lost response or reload.
function retryKey(scope: string) {
  const prior = localStorage.getItem(scope);
  if (prior) return prior;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('');
  localStorage.setItem(scope, key);
  return key;
}
export function CheckoutPage() {
  const { cart, error, setError, busy, setBusy, load, ru } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const sending = useRef(false);
  const [note, setNote] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending.current || !cart?.items.length || !user) return;
    sending.current = true;
    setBusy(true);
    setError('');
    const entries = cart.items.map((i) => [i.id, i.quantity] as const).sort(([a], [b]) => a.localeCompare(b));
    const scope = 'dl.order.' + user.id + '.' + JSON.stringify(entries);
    try {
      const response = await apiClient.post(
        '/orders',
        {
          paymentMethod: 'DEMO',
          customerNote: note.trim(),
          expectedItems: Object.fromEntries(entries),
          expectedTotal: cart.totalAmount,
        },
        { headers: { 'Idempotency-Key': retryKey(scope) } },
      );
      localStorage.removeItem(scope);
      navigate('/orders', { replace: true, state: { created: response.data.orderNumber } });
    } catch (err) {
      setError(message(err, ru));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="shop">
      <h1>{ru ? 'Учебный заказ' : 'Classroom order'}</h1>
      <p>
        {ru
          ? 'Заказ увидит преподаватель. Оплата и доставка не требуются.'
          : 'Your teacher will see this order. No payment or shipping is required.'}
      </p>
      {error && <ErrorState message={error} onRetry={load} />}
      {!cart && !error && <LoadingState />}
      {cart && !cart.items.length && <p>{ru ? 'Корзина пуста.' : 'Your cart is empty.'}</p>}
      {!!cart?.items.length && (
        <form className="glass-card shop-form" onSubmit={submit}>
          {cart.items.map((i) => (
            <div className="shop-row" key={i.id}>
              <span>
                {i.quantity} × {i.title}
              </span>
              <b>{money(i.lineTotal)}</b>
            </div>
          ))}
          <label>
            {ru ? 'Комментарий преподавателю (необязательно)' : 'Note to your teacher (optional)'}
            <textarea
              className="input-dark"
              maxLength={500}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="shop-row">
            <strong>
              {ru ? 'Итого' : 'Total'} {money(cart.totalAmount)}
            </strong>
            <button className="btn-neon" disabled={busy}>
              {busy ? '…' : ru ? 'Подтвердить заказ' : 'Place order'}
            </button>
          </div>
        </form>
      )}
      <div className="shop-row">
        <Link to="/cart">{ru ? 'Вернуться в корзину' : 'Back to cart'}</Link>
        <Link to="/orders">{ru ? 'Мои заказы' : 'My orders'}</Link>
      </div>
    </section>
  );
}
