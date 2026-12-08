import { Illustration } from '../features/customizer3d/Illustration';
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Save, ShoppingCart } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';
import type { CameraPreset, ComponentSlot, CustomizerSchema } from '../features/customizer3d/types';
import '../features/customizer3d/build.css';

const Scene = lazy(() =>
  import('../features/customizer3d/DroneScene3D').then((m) => ({ default: m.DroneScene3D })),
);
class PreviewBoundary extends Component<{ children: ReactNode; fallback: string }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p role="status">{this.props.fallback}</p> : this.props.children;
  }
}
import { slots } from '../features/customizer3d/types';
const views: Record<CameraPreset, [string, string]> = {
  ISO: ['Общий', 'Overview'],
  TOP: ['Сверху', 'Top'],
  BOTTOM: ['Снизу', 'Bottom'],
  FRONT: ['Спереди', 'Front'],
  SIDE: ['Сбоку', 'Side'],
};
type Selection = { slotKey: ComponentSlot; componentId: string };
type Draft = {
  baseDroneId: string;
  title: string;
  colorScheme: { hull: string; led: string };
  selectedComponents: Selection[];
};
type Quote = {
  calculatedPrice: number;
  calculatedSpecs: { totalWeightG: number; estimatedFlightTimeMin: number };
};
const key = (draft: Draft) =>
  JSON.stringify({
    ...draft,
    selectedComponents: [...draft.selectedComponents].sort((a, b) =>
      a.componentId.localeCompare(b.componentId),
    ),
  });

export function CustomizerPage() {
  const [params] = useSearchParams();
  const [retry, setRetry] = useState(0);
  return (
    <Editor
      key={params.toString() + retry}
      droneId={params.get('droneId')}
      configId={params.get('configId')}
      componentId={params.get('componentId')}
      retry={() => setRetry((n) => n + 1)}
    />
  );
}

function Editor({
  droneId,
  configId,
  componentId,
  retry,
}: {
  droneId: string | null;
  configId: string | null;
  componentId: string | null;
  retry: () => void;
}) {
  const { locale } = useLanguage();
  const t = (ru: string, en: string) => (locale === 'en' ? en : ru);
  const navigate = useNavigate();
  const [schema, setSchema] = useState<CustomizerSchema>();
  const [draft, setDraft] = useState<Draft>();
  const [saved, setSaved] = useState<{ id: string; key: string }>();
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<CameraPreset>('ISO');
  const [zoom, setZoom] = useState({ delta: 0, seq: 0 });
  const [noGL, setNoGL] = useState(() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return !gl;
    } catch {
      return true;
    }
  });
  const [attempt, setAttempt] = useState(0);
  const [check, setCheck] = useState<{ key: string; quote?: Quote; error?: string }>();

  useEffect(() => {
    let active = true;
    async function load() {
      const cfg = configId ? (await apiClient.get<Draft>('/configurations/' + configId)).data : null;
      let id = cfg?.baseDroneId ?? droneId;
      if (!id)
        id = (await apiClient.get('/drones', { params: { customizable: true, size: 1 } })).data.content[0]
          ?.id;
      if (!id) throw new Error(t('Нет доступных моделей', 'No models available'));
      const { data: s } = await apiClient.get<CustomizerSchema>('/drones/' + id + '/customizer-schema');
      if (!active) return;
      const initial: Draft = {
        baseDroneId: s.droneId,
        title: cfg?.title ?? s.droneName,
        colorScheme: {
          hull:
            cfg?.colorScheme.hull ??
            s.colors.find((c) => c.code === 'graphite_matte')?.code ??
            s.colors[0]?.code ??
            '',
          led: cfg?.colorScheme.led ?? '#00f0ff',
        },
        selectedComponents: (cfg?.selectedComponents ?? []).map((p) => ({
          componentId: p.componentId,
          slotKey: p.slotKey ?? s.components.find((c) => c.id === p.componentId)?.slot,
        })),
      };
      if (!cfg && componentId) {
        const part = s.components.find((c) => c.id === componentId);
        if (!part) throw new Error(t('Компонент больше недоступен', 'Component no longer available'));
        initial.selectedComponents = [{ slotKey: part.slot, componentId: part.id }];
      }
      setSchema(s);
      setDraft((prev) => prev ?? initial);
      if (configId) setSaved({ id: configId, key: key(initial) });
      setLoadError('');
    }
    load().catch((err) => {
      if (active) setLoadError(err.response ? extractApiError(err) : err.message);
    });
    return () => {
      active = false;
    };
  }, [droneId, configId, componentId, locale]);

  const signature = draft ? key(draft) : '';
  const checkKey = locale + attempt + signature;
  useEffect(() => {
    if (!signature) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiClient
        .post<Quote>('/configurations/preview', JSON.parse(signature), { signal: controller.signal })
        .then(({ data }) => setCheck({ key: checkKey, quote: data }))
        .catch((err) => {
          if (!controller.signal.aborted) setCheck({ key: checkKey, error: extractApiError(err) });
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [signature, checkKey]);

  if (loadError) return <ErrorState message={loadError} onRetry={retry} />;
  if (!draft || !schema) return <LoadingState />;
  const current = check?.key === checkKey ? check : undefined;
  const q = current?.quote;
  const same = saved?.key === signature;
  const hull = schema.colors.find((c) => c.code === draft.colorScheme.hull);
  const selected = Object.fromEntries(
    draft.selectedComponents.map((p) => [p.slotKey, schema.components.find((c) => c.id === p.componentId)]),
  );
  const unavailable = draft.selectedComponents.filter(
    (p) => !schema.components.some((c) => c.id === p.componentId && c.slot === p.slotKey),
  );
  const change = (patch: Partial<Draft>) => {
    setMessage('');
    setDraft({ ...draft, ...patch });
  };
  const disabled = busy || !q || !draft.title.trim() || unavailable.length > 0;
  const drawing = (
    <Illustration
      droneSku={schema.droneSku}
      categorySlug={schema.categorySlug}
      hull={hull?.hex}
      led={draft.colorScheme.led}
      parts={Object.fromEntries(Object.entries(selected).map(([slot, c]) => [slot, c?.sku || '']))}
    />
  );
  const fallback = t('3D недоступно. Показана схема сверху.', '3D unavailable. Showing a top view.');
  async function submit(cart: boolean) {
    if (disabled) return;
    setBusy(true);
    setMessage('');
    try {
      let id = same ? saved?.id : undefined;
      if (!id) {
        const res = await apiClient.post<{ id: string }>('/configurations', draft);
        id = res.data.id;
        setSaved({ id, key: signature });
      }
      if (cart) {
        await apiClient.post('/cart/items', { configurationId: id, quantity: 1 });
        navigate('/cart');
      } else navigate('/customizer?configId=' + id, { replace: true });
    } catch (err) {
      setMessage(extractApiError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="build-stack">
      <div className="build-row between">
        <h1>{schema.droneName}</h1>
        <Link className="btn-secondary" to="/catalog">
          {t('Сменить модель', 'Change model')}
        </Link>
      </div>
      <div className="build-layout">
        <section className="glass-card build-panel build-options">
          <div className="build-row between">
            <h2>{t('Базовая модель', 'Base model')}</h2>
            <strong>${schema.basePrice}</strong>
          </div>
          <p className="build-note">
            {schema.compatibleBuildCount.toLocaleString(locale)}{' '}
            {t('совместимых сборок без учёта цвета', 'compatible builds excluding colors')} ·{' '}
            {t('Камера, подсветка и защита', 'Camera, lights and guards')}{' '}
            {['CAMERA_GIMBAL', 'LED_KIT', 'PROP_GUARD'].reduce(
              (sum, slot) => sum + (selected[slot]?.weightG ?? 0),
              0,
            )}
            /{schema.maxPayloadG} {t('г', 'g')}
          </p>
          <fieldset disabled={busy}>
            <label>
              {t('Цвет корпуса', 'Hull finish')}
              <select
                className="input-dark"
                value={draft.colorScheme.hull}
                onChange={(e) => change({ colorScheme: { ...draft.colorScheme, hull: e.target.value } })}
              >
                {!hull && (
                  <option value={draft.colorScheme.hull}>{t('Выберите цвет', 'Choose a finish')}</option>
                )}
                {schema.colors.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} (+${c.priceModifier})
                  </option>
                ))}
              </select>
            </label>
            <div className="build-row">
              <span className="build-swatch" style={{ background: hull?.hex }} />
              {hull?.name}
            </div>
            <label>
              {t('Цвет подсветки', 'Light color')}{' '}
              <input
                type="color"
                className="input-dark"
                value={draft.colorScheme.led}
                onChange={(e) => change({ colorScheme: { ...draft.colorScheme, led: e.target.value } })}
              />
            </label>
            {(Object.keys(slots) as ComponentSlot[]).map((slot) => (
              <label key={slot}>
                {t(...slots[slot])} · {schema.components.filter((c) => c.slot === slot).length}
                <select
                  className="input-dark"
                  value={selected[slot]?.id ?? ''}
                  onChange={(e) => {
                    const next = draft.selectedComponents.filter((p) => p.slotKey !== slot);
                    if (e.target.value) next.push({ slotKey: slot, componentId: e.target.value });
                    change({ selectedComponents: next });
                  }}
                >
                  <option value="">{t('Базовая комплектация', 'Standard')}</option>
                  {schema.components
                    .filter((c) => c.slot === slot)
                    .map((c) => (
                      <option key={c.id} value={c.id} disabled={c.stockQty <= 0}>
                        {c.name} (+${c.priceDelta})
                      </option>
                    ))}
                </select>
              </label>
            ))}
            {schema.rules
              .filter((r) => draft.selectedComponents.some((p) => p.componentId === r.sourceComponentId))
              .map((r) => (
                <small className="build-note" key={r.sourceComponentId + r.targetComponentId}>
                  {r.reason}
                </small>
              ))}
            {unavailable.map((p) => (
              <button
                key={p.componentId}
                className="btn-secondary"
                onClick={() =>
                  change({ selectedComponents: draft.selectedComponents.filter((x) => x !== p) })
                }
              >
                {t('Убрать недоступный компонент', 'Remove unavailable part')} {p.componentId}
              </button>
            ))}
            <button
              className="btn-secondary"
              onClick={() => {
                change({
                  title: schema.droneName,
                  selectedComponents: [],
                  colorScheme: {
                    hull:
                      schema.colors.find((c) => c.code === 'graphite_matte')?.code ??
                      schema.colors[0]?.code ??
                      '',
                    led: '#00f0ff',
                  },
                });
                setView('ISO');
                setZoom({ delta: 0, seq: 0 });
              }}
            >
              {t('Сбросить сборку', 'Reset build')}
            </button>
          </fieldset>
        </section>
        <div className="build-view">
          {!noGL && (
            <div className="build-row">
              {(Object.keys(views) as CameraPreset[]).map((v) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  className={view === v ? 'btn-neon' : 'btn-secondary'}
                  onClick={() => setView(v)}
                >
                  {t(...views[v])}
                </button>
              ))}
              {[1, -1].map((n) => (
                <button
                  key={n}
                  className="btn-secondary"
                  aria-label={n > 0 ? t('Приблизить', 'Zoom in') : t('Отдалить', 'Zoom out')}
                  onClick={() => setZoom((z) => ({ delta: n * 0.6, seq: z.seq + 1 }))}
                >
                  {n > 0 ? '+' : '−'}
                </button>
              ))}
            </div>
          )}
          <div className="build-preview">
            <PreviewBoundary fallback={fallback}>
              {noGL ? (
                <>
                  {drawing}
                  <p role="status">{fallback}</p>
                </>
              ) : (
                <div className="build-scene" onErrorCapture={() => setNoGL(true)}>
                  <Suspense fallback={<LoadingState />}>
                    <Scene
                      droneSku={schema.droneSku}
                      categorySlug={schema.categorySlug}
                      requiredBaseGlbName={schema.requiredBaseGlbName}
                      hullColorHex={hull?.hex ?? '#1e293b'}
                      ledColorHex={draft.colorScheme.led}
                      selectedComponents={selected}
                      cameraPreset={view}
                      zoomTrigger={zoom}
                      onContextLost={() => setNoGL(true)}
                    />
                  </Suspense>
                </div>
              )}
            </PreviewBoundary>
          </div>
        </div>
        <section className="glass-card build-panel">
          <div aria-live="polite">
            {q ? (
              <>
                <div className="build-row between">
                  <h2>{t('Итого', 'Total')}</h2>
                  <strong className="build-price">${q.calculatedPrice.toFixed(2)}</strong>
                </div>
                <p>
                  {q.calculatedSpecs.totalWeightG} {t('г', 'g')} · ≈{' '}
                  {q.calculatedSpecs.estimatedFlightTimeMin} {t('мин', 'min')}
                </p>
              </>
            ) : (
              <p className={current?.error ? 'build-error' : ''}>
                {current?.error ?? t('Проверяем сборку…', 'Checking build…')}
              </p>
            )}
            {current?.error && (
              <button className="btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
                {t('Проверить снова', 'Check again')}
              </button>
            )}
          </div>
          <p className="build-note">
            {t(
              'Модель схематична. Характеристики и совместимость рассчитаны для урока и не подтверждают безопасность полёта.',
              'Schematic preview. Classroom estimates and compatibility checks do not establish flight safety.',
            )}
          </p>
          <label>
            {t('Название сборки', 'Build name')}
            <input
              className="input-dark"
              disabled={busy}
              maxLength={140}
              value={draft.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          {same && (
            <Link style={{ color: 'var(--neon-cyan)' }} to="/configurations">
              {t('Сохранено в моих сборках', 'Saved in my builds')}
            </Link>
          )}
          {same && saved && (
            <Link className="btn-secondary" to={'/arena?configId=' + saved.id}>
              {t('Открыть в арене', 'Open in arena')}
            </Link>
          )}
          {message && (
            <p role="alert" className="build-error">
              {message}
            </p>
          )}
          <div className="build-row">
            <button className="btn-secondary" disabled={disabled || same} onClick={() => submit(false)}>
              <Save size={17} />
              {saved && !same ? t('Сохранить копию', 'Save copy') : t('Сохранить сборку', 'Save build')}
            </button>
            <button className="btn-neon" disabled={disabled} onClick={() => submit(true)}>
              <ShoppingCart size={17} />
              {same ? t('В корзину', 'Add to cart') : t('Сохранить и в корзину', 'Save and add to cart')}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
