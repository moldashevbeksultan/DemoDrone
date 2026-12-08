import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { PasswordForm } from '../features/auth/PasswordForm';
import './AdminPage.css';

const sections = ['students', 'builds', 'orders', 'inventory'] as const;
type Section = (typeof sections)[number];
const states = {
  PENDING: ['Новый', 'Pending'],
  CONFIRMED: ['Подтверждён', 'Confirmed'],
  ASSEMBLING: ['Сборка', 'Assembling'],
  QUALITY_CHECK: ['Проверка', 'Quality check'],
  SHIPPED: ['Отправлен', 'Shipped'],
  DELIVERED: ['Доставлен', 'Delivered'],
  CANCELLED: ['Отменён', 'Cancelled'],
};
type State = keyof typeof states;
type Part = {
  name?: string;
  nameRu?: string;
  nameEn?: string;
  sku?: string;
  slotKey?: string;
  componentId?: string;
  priceDelta?: number;
};
type Snapshot = {
  hullHex?: string;
  hullName?: string;
  baseDroneName?: string;
  baseDroneNameEn?: string;
  baseDroneId?: string;
  basePrice?: number;
  colorPrice?: number;
  colorScheme?: Record<string, string>;
  selectedComponents?: Part[];
  calculatedSpecs?: Record<string, number>;
};
type Row = Snapshot & {
  kind: 'DRONE' | 'COMPONENT';
  sku: string;
  stock: number;
  flightCount: number;
  cartCount: number;
  flights: {
    id: string;
    trackSlug: string;
    gameMode: string;
    score: number;
    lapTimeMs: number;
    recordedAt: string;
  }[];
  cart: {
    id: string;
    configurationId?: string;
    title?: string;
    nameRu?: string;
    nameEn?: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  userId?: string;
  customerNote?: string;
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  active: boolean;
  buildCount: number;
  orderCount: number;
  title: string;
  nameRu: string;
  nameEn: string;
  calculatedPrice: number;
  orderNumber: string;
  status: State;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  paymentMethod: string;
  items: {
    id: string;
    title: string;
    configurationId?: string;
    snapshot: Snapshot;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  history: { createdAt: string; email: string; fromStatus: State; toStatus: State }[];
};
type Page = { content: Row[]; totalElements: number; totalPages: number };
type Overview = {
  totalClients: number;
  totalOrders: number;
  totalBuilds: number;
  amounts: { currency: string; demoAmount: number; paidAmount: number }[];
};

function useData<T>(path: string | null, revision: number): { data?: T; error?: string } {
  const key = path + ':' + revision;
  const [result, set] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    let current = true;
    const abort = new AbortController();
    apiClient
      .get<T>('/admin/' + path, { signal: abort.signal })
      .then(({ data }) => {
        if (current) set({ key, data });
      })
      .catch((err) => {
        if (current) set({ key, error: extractApiError(err) });
      });
    return () => {
      current = false;
      abort.abort();
    };
  }, [key, path]);
  return result?.key === key ? result : {};
}

function useLabels() {
  const { locale } = useLanguage();
  const en = locale === 'en';
  const t = (ru: string, english: string) => (en ? english : ru);
  return {
    en,
    t,
    sections: {
      students: t('Студенты', 'Students'),
      builds: t('Сборки', 'Builds'),
      orders: t('Заказы', 'Orders'),
      inventory: t('Склад', 'Inventory'),
    },
    status: (s: State) => states[s]?.[en ? 1 : 0] ?? s,
    date: (d: string) => new Date(d).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }),
    money: (n: number, currency = 'USD') =>
      n.toLocaleString(locale, { style: 'currency', currency, currencyDisplay: 'code' }),
  };
}

function Composition({ value, currency }: { value: Snapshot; currency?: string }) {
  const { t, en, money } = useLabels();
  const labels: Record<string, string> = {
    hull: t('Корпус', 'Hull'),
    led: t('Подсветка', 'LED'),
    totalWeightG: t('Масса, г', 'Weight, g'),
    estimatedFlightTimeMin: t('Полёт, мин', 'Flight, min'),
    payloadG: t('Нагрузка, г', 'Payload, g'),
    PROPELLER: t('Винты', 'Propellers'),
    MOTOR: t('Мотор', 'Motor'),
    BATTERY: t('Батарея', 'Battery'),
    CAMERA_GIMBAL: t('Камера', 'Camera'),
    LED_KIT: t('Подсветка', 'Lights'),
    PROP_GUARD: t('Защита', 'Guards'),
  };
  return (
    <div className="teach-composition">
      <strong>
        {(en ? value.baseDroneNameEn : undefined) ?? value.baseDroneName ?? value.baseDroneId}{' '}
        {value.basePrice != null && money(value.basePrice, currency)}
      </strong>
      {Object.entries(value.colorScheme ?? {}).map(([key, color]) => (
        <div key={key}>
          {labels[key] ?? key} · {/^(#[0-9a-f]{6})$/i.test(color) && <i style={{ background: color }} />}
          {key === 'hull' && value.hullHex && <i style={{ background: value.hullHex }} />}
          {key === 'hull' && !en && value.hullName ? value.hullName : String(color).replace(/_/g, ' ')}{' '}
          {key === 'hull' && value.colorPrice != null && money(value.colorPrice, currency)}
        </div>
      ))}
      {Array.isArray(value.selectedComponents) ? (
        value.selectedComponents.map((part, index) => (
          <div className="teach-line" key={index}>
            <span>
              {labels[part.slotKey ?? ''] ?? part.slotKey} ·{' '}
              {(en ? part.nameEn : part.nameRu) ?? part.name ?? part.sku ?? part.componentId}
              <small>{part.sku ?? part.componentId}</small>
            </span>
            {part.priceDelta != null && <span>{money(part.priceDelta, currency)}</span>}
          </div>
        ))
      ) : (
        <p>{t('Состав не сохранён', 'No saved component list')}</p>
      )}
      {value.selectedComponents?.length === 0 && (
        <p>{t('Без дополнительных компонентов', 'No extra components')}</p>
      )}
      <small>
        {Object.entries(value.calculatedSpecs ?? {})
          .map(([key, n]) => (labels[key] ?? key) + ' ' + String(n))
          .join(' · ')}
      </small>
    </div>
  );
}

function StudentActivity({ row }: { row: Row }) {
  const { t, en, money, date } = useLabels();
  const { t: translate } = useLanguage();
  const recent = t('Показаны последние 20', 'Showing the latest 20');
  return (
    <>
      <h3>
        {t('Текущая корзина', 'Current cart')} · {row.cartCount}
      </h3>
      {row.cartCount > 20 && <small>{recent}</small>}
      {!row.cart.length && <small>{t('Корзина пуста', 'The cart is empty')}</small>}
      {row.cart.map((item) => (
        <div className="teach-line" key={item.id}>
          <span>
            {item.configurationId ? (
              <Link to={'?section=builds&id=' + item.configurationId + '&userId=' + row.id}>
                {item.title}
              </Link>
            ) : (
              ((en ? item.nameEn : item.nameRu) ?? t('Позиция недоступна', 'Item unavailable'))
            )}
            <small>
              {item.quantity} × {money(item.unitPrice)}
            </small>
          </span>
          <b>{money(item.lineTotal)}</b>
        </div>
      ))}
      <h3>
        {t('Сохранённые полёты', 'Saved flights')} · {row.flightCount}
      </h3>
      {row.flightCount > 20 && <small>{recent}</small>}
      {!row.flights.length && <small>{t('Полётов пока нет', 'No saved flights yet')}</small>}
      {row.flights.map((f) => (
        <div className="teach-line" key={f.id}>
          <span>
            {translate(f.trackSlug)} · {translate(f.gameMode)}
            <small>{date(f.recordedAt)}</small>
          </span>
          <b>
            {f.score} {t('очк.', 'pts')} · {(f.lapTimeMs / 1000).toFixed(3)} {t('с', 's')}
          </b>
        </div>
      ))}
    </>
  );
}

function StockLine({ row, onSaved }: { row: Row; onSaved: (message: string) => void }) {
  const { t, en } = useLabels();
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const amount = Number(input);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= 10000;
  async function replenish() {
    if (busy || !valid) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await apiClient.post<{ stock: number }>(
        '/admin/inventory/' + row.kind + '/' + row.id + '/replenish',
        { amount, expectedStock: row.stock },
      );
      onSaved(
        row.sku +
          ' · ' +
          t('Пополнение записано в журнал', 'Replenishment logged') +
          ' · ' +
          row.stock +
          ' → ' +
          data.stock,
      );
    } catch (err) {
      setError(
        t(
          'Обновите список и проверьте остаток перед повтором. ',
          'Refresh and check stock before retrying. ',
        ) + extractApiError(err),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="teach-stock">
      <div className="teach-line">
        <span>
          <strong>{en ? row.nameEn : row.nameRu}</strong>
          <small>
            {row.kind === 'DRONE' ? t('Дрон', 'Drone') : t('Компонент', 'Component')} · {row.sku}
            {!row.active && t(' · Скрыт', ' · Inactive')}
          </small>
        </span>
        <div className="teach-actions">
          <b>
            {t('Остаток', 'In stock')} · {row.stock}
          </b>
          {!editing && <button onClick={() => setEditing(true)}>{t('Пополнить', 'Replenish')}</button>}
        </div>
      </div>
      {editing && (
        <div className="teach-actions">
          <label>
            {t('Добавить, шт.', 'Units to add')}
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              inputMode="numeric"
              disabled={busy}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          <button disabled={!valid || busy} onClick={replenish}>
            {t('Подтвердить', 'Confirm')} {valid && row.stock + ' → ' + (row.stock + amount)}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              setEditing(false);
              setInput('');
              setError('');
            }}
          >
            {t('Отмена', 'Cancel')}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

function Details({ section, row, refresh }: { section: Section; row: Row; refresh: () => void }) {
  const { t, en, sections: titles, money, date, status } = useLabels();
  const [next, setNext] = useState(row.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    setBusy(true);
    setError('');
    try {
      if (section === 'orders')
        await apiClient.patch('/admin/orders/' + row.id + '/status', {
          status: next,
          expectedStatus: row.status,
        });
      else
        await apiClient.patch('/admin/users/' + row.id + '/status', null, {
          params: { active: !row.active },
        });
      refresh();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setBusy(false);
    }
  }
  const payment: Record<string, string> = {
    PAID: t('Оплачен', 'Paid'),
    UNPAID: t('Без оплаты', 'Unpaid'),
    REFUNDED: t('Возврат', 'Refunded'),
    PENDING_PROVIDER: t('Ожидает оплаты', 'Awaiting payment'),
  };
  return (
    <article className="teach-box">
      <small>{date(row.createdAt)}</small>
      <h2>{row.orderNumber ?? row.title ?? row.fullName}</h2>
      <p>
        {row.userId ? (
          <Link to={'?section=students&id=' + row.userId}>
            {row.fullName} · {row.email}
          </Link>
        ) : (
          row.email
        )}
      </p>
      {error && <p role="alert">{error}</p>}
      {section === 'students' && (
        <>
          <div className="teach-actions">
            {(['builds', 'orders'] as const).map((s) => (
              <Link key={s} to={'?section=' + s + '&userId=' + row.id}>
                {titles[s]} · {s === 'orders' ? row.orderCount : row.buildCount} <ChevronRight size={16} />
              </Link>
            ))}
          </div>
          <StudentActivity row={row} />
          <details>
            <summary style={{cursor:'pointer',paddingBlock:12}}>{t('Сбросить пароль студента','Reset student password')}</summary>
            <PasswordForm student={row}/>
          </details>
          <button disabled={busy} onClick={save}>
            {row.active ? t('Отключить доступ', 'Disable access') : t('Включить доступ', 'Enable access')}
          </button>
        </>
      )}
      {section === 'builds' && (
        <>
          <Composition value={{ ...row, baseDroneName: en ? row.nameEn : row.nameRu }} />
          <h3>{money(row.calculatedPrice)}</h3>
        </>
      )}
      {section === 'orders' && (
        <>
          {row.customerNote && (
            <p>
              <strong>{t('Комментарий студента', 'Student note')}</strong> · {row.customerNote}
            </p>
          )}
          <p>
            {row.paymentMethod === 'DEMO' && t('Учебный заказ · ', 'Practice order · ')}
            {payment[row.paymentStatus] ?? row.paymentStatus}
          </p>
          <div className="teach-actions">
            <label>
              {t('Статус заказа', 'Order status')}
              <select value={next} onChange={(e) => setNext(e.target.value as State)}>
                {(Object.keys(states) as State[]).map((s) => (
                  <option key={s} value={s}>
                    {status(s)}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={busy || next === row.status} onClick={save}>
              {t('Сохранить статус', 'Save status')}
            </button>
          </div>
          <h3>{t('Состав на момент заказа', 'Items at checkout')}</h3>
          {row.items.map((item) => (
            <section className="teach-item" key={item.id}>
              <div className="teach-line">
                <strong>{item.title}</strong>
                <b>{money(item.lineTotal, row.currency)}</b>
              </div>
              <p>
                {item.quantity} × {money(item.unitPrice, row.currency)}
              </p>
              {item.configurationId && (
                <Link to={'?section=builds&id=' + item.configurationId}>
                  {t('Открыть сборку', 'Open build')}
                </Link>
              )}
              {item.configurationId || item.snapshot?.baseDroneId || item.snapshot?.selectedComponents ? (
                <Composition value={item.snapshot ?? {}} currency={row.currency} />
              ) : (
                <small>
                  {t(
                    'Базовая модель или заказ без сохранённого состава',
                    'Base model or order without a saved configuration',
                  )}
                </small>
              )}
            </section>
          ))}
          <h3 className="teach-line">
            {t('Итого', 'Total')} <span>{money(row.totalAmount, row.currency)}</span>
          </h3>
          <h3>{t('Журнал статусов', 'Status history')}</h3>
          {!row.history.length && <small>{t('Изменений пока нет', 'No changes yet')}</small>}
          {row.history.map((h, i) => (
            <p key={i}>
              {status(h.fromStatus)} → {status(h.toStatus)}{' '}
              <small>
                {date(h.createdAt)} · {h.email}
              </small>
            </p>
          ))}
        </>
      )}
    </article>
  );
}

export function AdminPage() {
  const [params, setParams] = useSearchParams();
  const section = sections.find((s) => s === params.get('section')) ?? 'orders';
  const id = section === 'inventory' ? null : params.get('id');
  const owner = params.get('userId');
  const q = params.get('q') ?? '';
  const page = Math.max(0, Number(params.get('page')) || 0);
  const [revision, bump] = useState(0);
  const [receipt, setReceipt] = useState('');
  const refresh = () => bump((n) => n + 1);
  const { t, sections: titles, money, status, date } = useLabels();
  const stats = useData<Overview>('analytics/overview', revision);
  const student = useData<Row>(owner ? 'students/' + owner : null, revision);
  const detail = useData<Row>(id ? section + '/' + id : null, revision);
  const query = new URLSearchParams({ q, page: String(page), size: '20' });
  if (owner) query.set('userId', owner);
  const list = useData<Page>(id ? null : section + '?' + query, revision);
  const error = stats.error || student.error || detail.error || list.error;
  const url = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return '?' + next;
  };
  const hint =
    section === 'inventory'
      ? t('Название или артикул', 'Name or SKU')
      : section === 'orders'
        ? t('Номер, имя или почта', 'Number, name or email')
        : section === 'builds'
          ? t('Сборка, модель, имя или почта', 'Build, model, name or email')
          : t('Имя или почта', 'Name or email');
  const metrics = stats.data;
  const amounts = (key: 'demoAmount' | 'paidAmount') =>
    metrics?.amounts.length ? metrics.amounts.map((a) => money(a[key], a.currency)).join(' · ') : money(0);

  return (
    <div className="teacher">
      <header className="teach-line">
        <h1>{t('Кабинет преподавателя', 'Teacher console')}</h1>
        <Link to="/profile#password">{t('Изменить мой пароль','Change my password')}</Link>
        <button onClick={refresh}>
          <RefreshCw size={16} />
          {t('Обновить', 'Refresh')}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {!id && metrics && (
        <dl className="teach-metrics">
          {[
            [titles.students, metrics.totalClients],
            [titles.builds, metrics.totalBuilds],
            [titles.orders, metrics.totalOrders],
            [t('Все учебные заказы', 'All practice orders'), amounts('demoAmount')],
            [t('Оплачено', 'Paid'), amounts('paidAmount')],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <nav aria-label={t('Разделы кабинета', 'Teacher sections')}>
        {sections.map((s) => (
          <Link key={s} aria-current={section === s ? 'page' : undefined} to={'?section=' + s}>
            {titles[s]}
          </Link>
        ))}
      </nav>
      {id ? (
        <>
          <Link to={url({ id: '' })}>
            <ArrowLeft size={17} />
            {t('К списку', 'Back to list')}
          </Link>
          {detail.data && <Details key={id} section={section} row={detail.data} refresh={refresh} />}
        </>
      ) : (
        <>
          {owner && (
            <div className="teach-line">
              <Link to={'?section=students&id=' + owner}>
                <ArrowLeft size={17} />
                {student.data?.fullName} {student.data?.email}
              </Link>
              <Link to={'?section=' + section}>{t('Показать всех', 'Show everyone')}</Link>
            </div>
          )}
          <form
            key={section + q}
            onSubmit={(e) => {
              e.preventDefault();
              setParams(url({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim(), page: '' }));
            }}
          >
            <input
              type="search"
              name="q"
              aria-label={hint}
              placeholder={hint}
              defaultValue={q}
              maxLength={255}
            />
            <button>
              <Search size={16} />
              {t('Найти', 'Search')}
            </button>
            {q && <Link to={url({ q: '', page: '' })}>{t('Сбросить', 'Clear')}</Link>}
          </form>
          {section === 'inventory' && receipt && <p role="status">{receipt}</p>}
          {list.data && (
            <div className="teach-box">
              <small aria-live="polite">
                {t('Найдено', 'Results')} · {list.data.totalElements}
              </small>
              {list.data.content.map((row) =>
                section === 'inventory' ? (
                  <StockLine
                    key={row.kind + row.id}
                    row={row}
                    onSaved={(message) => {
                      setReceipt(message);
                      refresh();
                    }}
                  />
                ) : (
                  <Link className="teach-row" key={row.id} to={url({ id: row.id })}>
                    <span>
                      <strong>{row.orderNumber ?? row.title ?? row.fullName}</strong>
                      <small>{date(row.createdAt)}</small>
                    </span>
                    <span>
                      {section !== 'students' && row.fullName}
                      <small>{row.email}</small>
                    </span>
                    <span>
                      {section === 'orders'
                        ? status(row.status)
                        : section === 'students'
                          ? titles.builds +
                            ' ' +
                            row.buildCount +
                            ' · ' +
                            titles.orders +
                            ' ' +
                            row.orderCount
                          : null}
                      {section === 'students' && !row.active && (
                        <small>{t('Доступ отключён', 'Disabled')}</small>
                      )}
                    </span>
                    <b>
                      {section === 'orders'
                        ? money(row.totalAmount, row.currency)
                        : section === 'builds'
                          ? money(row.calculatedPrice)
                          : null}
                    </b>
                    <ChevronRight size={18} />
                  </Link>
                ),
              )}
              {!list.data.content.length && (
                <p>{t('Нет записей. Попробуйте изменить поиск.', 'No records. Try another search.')}</p>
              )}
              <footer className="teach-actions">
                <button disabled={!page} onClick={() => setParams(url({ page: String(page - 1) }))}>
                  {t('Назад', 'Previous')}
                </button>
                <span>
                  {page + 1} / {Math.max(1, list.data.totalPages)}
                </span>
                <button
                  disabled={page + 1 >= list.data.totalPages}
                  onClick={() => setParams(url({ page: String(page + 1) }))}
                >
                  {t('Далее', 'Next')}
                </button>
              </footer>
            </div>
          )}
        </>
      )}
      {!error && !(id ? detail.data : list.data) && <p role="status">{t('Загрузка…', 'Loading…')}</p>}
    </div>
  );
}
