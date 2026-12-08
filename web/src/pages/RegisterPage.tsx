import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { extractApiError } from '../shared/api/apiClient';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = typeof state?.from === 'string' && /^\/(?![\/\\])/.test(state.from) ? state.from : '/catalog';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register({ email, password, fullName, preferredLocale: locale });
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '32px auto' }}>
      <form onSubmit={handleSubmit} className="glass-card" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('registerTitle')}</h1>
        {error && <div style={{ color: '#fca5a5', fontSize: '0.9rem' }}>{error}</div>}
        <label>{t('fullName')}<input className="input-dark" type="text" autoComplete="name" minLength={2} maxLength={120} required placeholder={t('fullName')} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
        <label>{t('email')}<input className="input-dark" autoComplete="username" type="email" required placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <small>{t('passwordHint')}</small>
        <label>{t('password')}<input className="input-dark" autoComplete="new-password" type="password" required minLength={8} maxLength={72} placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button type="submit" className="btn-neon" disabled={loading}>
          {loading ? t('loading') : t('submitRegister')}
        </button>
        <Link state={{ from }} to="/login" style={{ color: 'var(--neon-cyan)', fontSize: '0.9rem', textAlign: 'center' }}>
          {t('navLogin')}
        </Link>
      </form>
    </div>
  );
};
