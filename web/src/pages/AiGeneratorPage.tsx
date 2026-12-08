import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Box, ShoppingCart } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';

interface AiGenerateResult {
  configurationId: string;
  baseDroneId: string;
  categorySlug: string;
  title: string;
  explanation: string;
  calculatedPrice: number;
  calculatedSpecs: Record<string, number>;
  colorScheme: Record<string, string>;
  selectedComponents: Array<{ slotKey: string; componentId: string; name: string; priceDelta: number }>;
  alternatives: Array<{ slotKey: string; componentId: string; name: string; priceDelta: number }>;
  usedFallback: boolean;
}

export const AiGeneratorPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState('');
  const [budget, setBudget] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiGenerateResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<AiGenerateResult>('/ai/generate', {
        prompt,
        budgetLimit: budget ? Number(budget) : undefined,
      });
      setResult(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <form onSubmit={handleGenerate} className="glass-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Sparkles size={24} style={{ color: 'var(--neon-purple)' }} />
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{t('navAi')}</h1>
        </div>

        <textarea
          className="input-dark"
          rows={3}
          required
          minLength={5}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Create a black freestyle drone with red propellers, compact camera and blue LED lighting.'
        />

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <input
            className="input-dark"
            type="number"
            min={100}
            style={{ maxWidth: 220 }}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="Budget (USD, optional)"
          />
          <button type="submit" className="btn-neon" disabled={loading}>
            <Sparkles size={16} /> {loading ? t('loading') : 'Generate Drone'}
          </button>
        </div>

        {error && <div style={{ color: '#fca5a5', fontSize: '0.9rem' }}>{error}</div>}
      </form>

      {result && (
        <div className="glass-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span style={{ color: 'var(--neon-cyan)', fontSize: '0.82rem', fontWeight: 700 }}>{result.categorySlug.toUpperCase()}</span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>{result.title}</h2>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--neon-cyan)' }}>${result.calculatedPrice}</div>
          </div>

          <p style={{ color: 'var(--text-secondary)' }}>{result.explanation}</p>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.9rem' }}>
            <span>Weight: <strong>{result.calculatedSpecs.totalWeightG} g</strong></span>
            <span>Flight Time: <strong>{result.calculatedSpecs.estimatedFlightTimeMin} min</strong></span>
            <span>Thrust/Weight: <strong>{result.calculatedSpecs.thrustToWeight}:1</strong></span>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
            <button
              className="btn-neon"
              onClick={() => navigate(`/customizer?droneId=${result.baseDroneId}&configId=${result.configurationId}`)}
            >
              <Box size={16} /> Open in 3D Customizer
            </button>
            <button
              className="btn-secondary"
              onClick={async () => {
                await apiClient.post('/cart/items', { configurationId: result.configurationId, quantity: 1 });
                navigate('/cart');
              }}
            >
              <ShoppingCart size={16} /> {t('addToCart')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
