import { Illustration } from '../features/customizer3d/Illustration';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import type { DroneDto, PageResponse } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { ErrorState, LoadingState, EmptyState } from '../shared/ui/FeedbackStates';
import { slots, type CustomizerSchema } from '../features/customizer3d/types';
import '../features/customizer3d/build.css';

export function ComponentsPage() {
  const { locale } = useLanguage();
  const t = (ru: string, en: string) => (locale === 'en' ? en : ru);
  const [params, setParams] = useSearchParams();
  const [models, setModels] = useState<DroneDto[]>();
  const [schema, setSchema] = useState<CustomizerSchema>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState('');
  const [slot, setSlot] = useState('');
  const drone =
    models?.find((d) => d.id === params.get('droneId')) ??
    models?.find((d) => d.stockQty > 0) ??
    models?.[0];
  const id = drone?.id;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    async function load() {
      const all: DroneDto[] = [];
      let page = 0;
      while (true) {
        const { data } = await apiClient.get<PageResponse<DroneDto>>('/drones', {
          params: { customizable: true, size: 100, sort: 'name', page },
          signal: controller.signal,
        });
        all.push(...data.content);
        if (++page >= data.totalPages) break;
      }
      if (!controller.signal.aborted) setModels(all);
    }
    load().catch((e) => {
      if (!controller.signal.aborted) setError(extractApiError(e));
    });
    return () => controller.abort();
  }, [locale, retry]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setSchema(undefined);
    apiClient
      .get<CustomizerSchema>('/drones/' + id + '/customizer-schema', {
        params: { includeOutOfStock: true },
        signal: controller.signal,
      })
      .then((r) => {
        if (!controller.signal.aborted) setSchema(r.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(extractApiError(e));
      });
    return () => controller.abort();
  }, [id, locale, retry]);

  if (error) return <ErrorState message={error} onRetry={() => setRetry((n) => n + 1)} />;
  if (!models) return <LoadingState />;
  if (!drone) return <EmptyState title={t('Нет моделей для сборки', 'No customizable models')} />;
  const query = search.toLocaleLowerCase(locale).trim();
  const matches = schema?.components.filter(
    (c) =>
      (!slot || c.slot === slot) && (c.name + ' ' + c.sku).toLocaleLowerCase(locale).includes(query),
  );
  return (
    <div className="build-stack">
      <h1>{t('Компоненты', 'Components')}</h1>
      <p className="build-note">
        {t(
          'Выберите модель и компонент для новой сборки. Цена указана сверх базовой стоимости. Совместимость всего набора проверяется в конструкторе.',
          'Choose a model and a part to start a build. Prices are added to the base model. The builder checks the full combination.',
        )}
      </p>
      <section className="glass-card build-panel parts-filters">
        <label>
          {t('Модель', 'Model')}
          <select
            className="input-dark"
            value={drone.id}
            onChange={(e) => setParams({ droneId: e.target.value })}
          >
            {models.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · ${d.basePrice}
                {d.stockQty < 1 ? t(' · Нет в наличии', ' · Sold out') : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Тип компонента', 'Part type')}
          <select className="input-dark" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">{t('Все типы', 'All types')}</option>
            {Object.entries(slots).map(([value, label]) => (
              <option key={value} value={value}>
                {t(...label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Название или артикул', 'Name or SKU')}
          <input
            type="search"
            className="input-dark"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </section>
      {!matches || !schema || schema.droneId !== id ? (
        <LoadingState />
      ) : !matches.length ? (
        <EmptyState />
      ) : (
        <div className="parts-grid">
          {matches.map((c) => (
            <article key={c.id} className="glass-card build-panel">
              <Illustration focus={c.slot} parts={{[c.slot]:c.sku}}/>
              <p className="build-note">
                {t(...slots[c.slot])} · {c.sku}
              </p>
              <h2>{c.name}</h2>
              <div className="build-row between">
                <strong className="build-price">
                  {c.priceDelta >= 0 ? '+' : ''}${c.priceDelta.toFixed(2)}
                </strong>
                <span>
                  {t('В наличии', 'In stock')} {c.stockQty ?? '—'}
                </span>
              </div>
              <div>
                <p>
                  {t('Масса', 'Weight')} {c.weightG} {t('г', 'g')}
                </p>
                <p>
                  {t('Изменение времени полёта', 'Flight time change')}{' '}
                  {c.flightTimeDeltaMin > 0 ? '+' : ''}
                  {c.flightTimeDeltaMin} {t('мин', 'min')}
                </p>
                {c.batteryMah > 0 && (
                  <p>
                    {t('Ёмкость', 'Capacity')} {c.batteryMah} {t('мА·ч', 'mAh')}
                  </p>
                )}
                {c.thrustG > 0 && (
                  <p>
                    {t('Тяга по каталогу', 'Catalog thrust')} {c.thrustG} {t('г', 'g')}
                  </p>
                )}
              </div>
              {schema.rules
                .filter((r) => [r.sourceComponentId, r.targetComponentId].includes(c.id))
                .map((r) => (
                  <p className="build-note" key={r.sourceComponentId + r.targetComponentId + r.ruleType}>
                    {r.reason}
                  </p>
                ))}
              <div className="parts-action">
                {c.stockQty < 1 || drone.stockQty < 1 ? (
                  <span>{t('Нет в наличии', 'Out of stock')}</span>
                ) : (
                  <Link
                    className="btn-secondary"
                    to={'/customizer?droneId=' + drone.id + '&componentId=' + c.id}
                  >
                    {t('Собрать с этим компонентом', 'Build with this part')}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
