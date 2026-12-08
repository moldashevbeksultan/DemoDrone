import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Heart, User, LogOut, Globe, Menu } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../../features/auth/AuthContext';

export const Header: React.FC<{ open: boolean; onToggleSidebar: () => void }> = ({ open, onToggleSidebar }) => {
  const { locale, setLocale, t } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="site-header" style={{
      position: 'sticky',
      top: 0,
      zIndex: 40,
      height: 64,
      background: 'rgba(7, 9, 14, 0.88)',
      backdropFilter: 'blur(14px)',
      borderBottom: '1px solid var(--border-subtle)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button className="btn-secondary" onClick={onToggleSidebar} id="menu-trigger" aria-label={t('menu')} aria-expanded={open} aria-controls="navigation" style={{ padding: '8px 10px' }}>
          <Menu size={18} />
        </button>
        <Link to="/" style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.08em' }}>
          <span className="neon-text">{t('brand')}</span>
        </Link>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          className="btn-secondary"
          aria-label={locale === 'ru' ? 'Switch to English' : 'Переключить на русский'} onClick={() => setLocale(locale === 'ru' ? 'en' : 'ru')}
          style={{ padding: '6px 12px', fontSize: '0.85rem' }}
        >
          <Globe size={15} />
          {locale.toUpperCase()}
        </button>

        <Link to="/favorites" className="btn-secondary header-favorites" style={{ padding: '8px 10px' }} title={t('navFavorites')}>
          <Heart size={18} />
        </Link>

        <Link to="/cart" className="btn-secondary" style={{ padding: '8px 10px' }} title={t('navCart')}>
          <ShoppingCart size={18} />
        </Link>

        {isAuthenticated ? (
          <>
            <Link to="/profile" aria-label={t('navProfile')} className="btn-secondary" style={{ padding: '8px 12px' }}>
              <User size={16} />
              <span className="header-user" style={{ fontSize: '0.85rem' }}>{user?.fullName}</span>
            </Link>
            <button className="btn-secondary" onClick={() => void logout()} style={{ padding: '8px 10px' }} title={t('navLogout')}>
              <LogOut size={16} />
            </button>
          </>
        ) : (
          <Link to="/login" className="btn-neon" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
            {t('navLogin')}
          </Link>
        )}
      </div>
    </header>
  );
};
