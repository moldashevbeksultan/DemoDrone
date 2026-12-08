import React, { useState } from 'react';
import { LoadingState } from './FeedbackStates';
import { useAuth } from '../../features/auth/AuthContext';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useLanguage } from '../i18n/LanguageContext';

export const MainLayout: React.FC = () => {
  const media = '(max-width: 900px)';
  const [sidebarOpen, setSidebarOpen] = useState(() => !matchMedia(media).matches);
  const { pathname } = useLocation();
  const { user } = useAuth();
  React.useEffect(() => {
    const query = matchMedia(media);
    const resize = () => setSidebarOpen(!query.matches);
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && query.matches) {
        setSidebarOpen(false);
        document.getElementById('menu-trigger')?.focus();
      }
    };
    query.addEventListener('change', resize);
    window.addEventListener('keydown', escape);
    return () => {
      query.removeEventListener('change', resize);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  React.useEffect(() => {
    if (matchMedia(media).matches) setSidebarOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  const { t } = useLanguage();

  return (
    <div className="app-shell">
      <Header open={sidebarOpen} onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
      <div className="app-body">
        {sidebarOpen && <button className="menu-shade" aria-label={t('close')} tabIndex={-1} onClick={() => setSidebarOpen(false)} />}
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="app-main" onFocusCapture={() => { if (matchMedia(media).matches) setSidebarOpen(false); }}>
          <React.Suspense fallback={<LoadingState />}><Outlet key={user?.id ?? 'guest'} /></React.Suspense>
        </main>
      </div>
      <footer style={{
        borderTop: '1px solid var(--border-subtle)',
        padding: '18px 24px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: '0.85rem',
        background: 'var(--bg-secondary)',
      }}>
        © {new Date().getFullYear()} {t('brand')} — {t('tagline')}
      </footer>
    </div>
  );
};
