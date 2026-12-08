import { Illustration } from '../features/customizer3d/Illustration';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import type { CategoryDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import '../features/customizer3d/build.css';

interface AiGenerateResult {
  configurationId: string;
  baseDroneId: string;
  baseDroneSku: string;
  hullHex: string;
  categorySlug: string;
  title: string;
  explanation: string;
  calculatedPrice: number;
  calculatedSpecs: Record<string, number>;
  colorScheme: Record<string, string>;
  selectedComponents: Array<{
    sku: string;
    slotKey: string;
    componentId: string;
    name: string;
    priceDelta: number;
  }>;
  alternatives: Array<{
    sku: string;
    slotKey: string;
    componentId: string;
    name: string;
    priceDelta: number;
  }>;
  usedFallback: boolean;
}

export function AiGeneratorPage() {
  const { locale } = useLanguage();
  const t = (ru: string, en: string) => (locale === 'en' ? en : ru);
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [local, setLocal] = useState<boolean>();
  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState('');
  const [budget, setBudget] = useState('');
  const [result, setResult] = useState<AiGenerateResult>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get<CategoryDto[]>('/categories'),
      apiClient.get<{ local: boolean }>('/ai/mode'),
    ])
      .then(([cats, mode]) => {
        if (active) {
          setCategories(cats.data);
          setLocal(mode.data.local);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(extractApiError(e));
      });
    return () => {
      active = false;
    };
  }, [locale]);
  async function generate() {
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const response = await apiClient.post<AiGenerateResult>('/ai/generate', {
        prompt: prompt.trim(),
        preferredCategorySlug: category || null,
        budgetLimit: budget || null,
      });
      setResult(response.data);
    } catch (e) {
      setError(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }
  async function add(id: string) {
    setBusy(true);
    setError('');
    try {
      await apiClient.post('/cart/items', { configurationId: id, quantity: 1 });
      navigate('/cart');
    } catch (e) {
      setError(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }
  const localLabel = t(
    'Локальный подбор по ключевым словам, без внешней ИИ-модели.',
    'Local keyword matching, without an external AI model.',
  );
  return (
    <div className="build-stack build-compact">
      <h1>{t('Помощник по сборке', 'Build assistant')}</h1>
      <form
        className="glass-card build-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void generate();
        }}
      >
        {local !== undefined && (
          <p className="build-note">
            {local
              ? localLabel
              : t(
                  'Для разбора запроса используется внешняя модель. При сбое работает локальный подбор.',
                  'An external model reads your prompt. Local matching is used if it fails.',
                )}
          </p>
        )}
        <label>
          {t('Для чего нужен дрон?', 'What will you use the drone for?')}
          <textarea
            className="input-dark"
            rows={4}
            required
            minLength={5}
            maxLength={1000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t(
              'Например, киносъёмка, камера и чёрный корпус',
              'For example, filming with a camera and black finish',
            )}
          />
        </label>
        <div className="build-row">
          {[
            t(
              'Киносъёмка, панорамная камера и складная рама',
              'Filming, panoramic camera and folding frame',
            ),
            t('Гонки, спортивная рама и трёхлопастные винты', 'Racing, sport frame and three-blade props'),
            t('Долгий полёт, тихие винты и зелёный корпус', 'Long flight, silent props and green finish'),
          ].map((example) => (
            <button
              type="button"
              key={example}
              className="btn-secondary"
              style={{ whiteSpace: 'normal', textAlign: 'left' }}
              onClick={() => setPrompt(example)}
            >
              {example}
            </button>
          ))}
        </div>
        <label>
          {t('Категория', 'Category')}
          <select className="input-dark" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t('По описанию', 'From description')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Бюджет в USD, необязательно', 'Budget in USD, optional')}
          <input
            className="input-dark"
            type="number"
            step="0.01"
            min="0.01"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        </label>
        <button className="btn-neon" disabled={busy || local === undefined || prompt.trim().length < 5}>
          <Sparkles size={18} />
          {t('Подобрать и сохранить', 'Find and save a build')}
        </button>
      </form>
      {error && (
        <p role="alert" className="build-error">
          {error}
        </p>
      )}
      {result && (
        <article className="glass-card build-panel" aria-live="polite">
          <div className="build-row between">
            <h2>{result.title}</h2>
            <strong className="build-price">${result.calculatedPrice.toFixed(2)}</strong>
          </div>
          <p>
            {result.usedFallback
              ? localLabel
              : t('Запрос обработан внешней моделью.', 'An external model interpreted your prompt.')}
          </p>
          <Illustration
            droneSku={result.baseDroneSku}
            categorySlug={result.categorySlug}
            hull={result.hullHex}
            led={result.colorScheme.led}
            parts={Object.fromEntries(result.selectedComponents.map((c) => [c.slotKey, c.sku]))}
          />
          <p>{result.explanation}</p>
          <p>
            {result.calculatedSpecs.totalWeightG} {t('г', 'g')} · ≈{' '}
            {result.calculatedSpecs.estimatedFlightTimeMin} {t('мин', 'min')}
          </p>
          {!result.selectedComponents.length && <p>{t('Базовая комплектация', 'Standard equipment')}</p>}
          {result.selectedComponents.map((c) => (
            <div key={c.componentId} className="build-row between">
              {c.name}
              <span>+${c.priceDelta}</span>
            </div>
          ))}
          {result.alternatives?.length > 0 && (
            <details>
              <summary style={{ cursor: 'pointer', paddingBlock: 12 }}>
                {t('Варианты замены в конструкторе', 'Alternatives in the editor')}
              </summary>
              <p className="build-note">
                {t(
                  'Каждая замена проверена отдельно. Цена указана за деталь.',
                  'Each substitution was checked separately. Prices are per component.',
                )}
              </p>
              {result.alternatives.map((c) => (
                <p key={c.componentId}>
                  {c.name} · ${c.priceDelta}
                </p>
              ))}
            </details>
          )}
          <div className="build-row">
            <Link className="btn-secondary" to={'/customizer?configId=' + result.configurationId}>
              {t('Открыть сборку', 'Open build')}
            </Link>
            <button className="btn-neon" disabled={busy} onClick={() => add(result.configurationId)}>
              {t('В корзину', 'Add to cart')}
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
