import { useEffect, useState } from 'react';
import axios from 'axios';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import type { CartDto } from '../shared/api/types';

export const money = (amount: number) =>
  '$' + Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
export function message(error: unknown, ru: boolean) {
  const code = axios.isAxiosError(error) ? error.response?.data?.errorCode : '';
  const errors: Record<string, string> = {
    CART_CHANGED: 'Состав или цена изменились. Проверьте корзину и добавьте изменившиеся позиции заново.',
    EMPTY_CART: 'Корзина пуста. Проверьте историю заказов.',
    OUT_OF_STOCK: 'Недостаточно товара. Уменьшите количество или измените сборку.',
    INTERNAL_ERROR: 'Сервер не смог обработать запрос. Проверьте историю перед повтором.',
  };
  if (axios.isAxiosError(error) && !error.response)
    return ru
      ? 'Связь прервалась. Проверьте историю или повторите отправку.'
      : 'Connection interrupted. Check your orders or retry.';
  return (ru && errors[code]) || extractApiError(error);
}
export function useCart() {
  const ru = useLanguage().locale === 'ru';
  const [cart, setCart] = useState<CartDto>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setError('');
    try {
      setCart((await apiClient.get<CartDto>('/cart')).data);
    } catch (e) {
      setError(message(e, ru));
    }
  };
  useEffect(() => {
    void load();
  }, [ru]);
  return { cart, error, setError, busy, setBusy, load, ru };
}
