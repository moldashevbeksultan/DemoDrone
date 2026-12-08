import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { extractApiError } from '../shared/api/apiClient';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t,locale } = useLanguage();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = typeof state?.from === 'string' && /^\/(?![\/\\])/.test(state.from) ? state.from : '/catalog';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '32px auto' }}>
      <form onSubmit={handleSubmit} className="glass-card" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('loginTitle')}</h1>
        {state?.passwordChanged && <p role="status">{locale==='ru'?'Пароль изменён. Войдите заново.':'Password changed. Sign in again.'}</p>}
        {state?.pending && <p role="alert">{locale==='ru'?'Перезапустите занятие, чтобы обновить файл входа преподавателя.':'Restart the lesson to finish updating the teacher login file.'}</p>}
        {error && <div style={{ color: '#fca5a5', fontSize: '0.9rem' }}>{error}</div>}
        <label>{t('email')}<input className="input-dark" autoComplete="username" type="email" required placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>{t('password')}<input className="input-dark" autoComplete="current-password" type="password" required placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button type="submit" className="btn-neon" disabled={loading}>
          {loading ? t('loading') : t('submitLogin')}
        </button>
        <Link state={{ from }} to="/register" style={{ color: 'var(--neon-cyan)', fontSize: '0.9rem', textAlign: 'center' }}>
          {t('navRegister')}
        </Link>
      </form>
    </div>
  );
};
