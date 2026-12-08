import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { extractApiError } from '../shared/api/apiClient';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register({ email, password, fullName, phone: phone || undefined, preferredLocale: locale });
      navigate('/profile');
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
        <input className="input-dark" type="text" required placeholder={t('fullName')} value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <input className="input-dark" type="email" required placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input-dark" type="tel" placeholder={t('phone')} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="input-dark" type="password" required minLength={8} placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="btn-neon" disabled={loading}>
          {loading ? t('loading') : t('submitRegister')}
        </button>
        <Link to="/login" style={{ color: 'var(--neon-cyan)', fontSize: '0.9rem', textAlign: 'center' }}>
          {t('navLogin')}
        </Link>
      </form>
    </div>
  );
};
