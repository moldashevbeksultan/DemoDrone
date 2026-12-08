import React from 'react';
import { useAuth } from '../../features/auth/AuthContext';
import { Cpu, Heart, Shield, QrCode, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Home, Grid, Layers, Box, Sparkles, Gamepad2, Package, Wrench } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export const Sidebar: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { t } = useLanguage();

  const { user } = useAuth();
  const links = [
    { to: '/', label: t('navHome'), icon: <Home size={18} /> },
    { to: '/catalog', label: t('navCatalog'), icon: <Grid size={18} /> },
    { to: '/categories', label: t('navCategories'), icon: <Layers size={18} /> },
    { to: '/components', label: t('navComponents'), icon: <Cpu size={18} /> },
    { to: '/customizer', label: t('navCustomizer'), icon: <Box size={18} /> },
    { to: '/ai-generator', label: t('navAi'), icon: <Sparkles size={18} /> },
    { to: '/arena', label: t('navArena'), icon: <Gamepad2 size={18} /> },
    { to: '/configurations', label: t('navConfigs'), icon: <Wrench size={18} /> },
    { to: '/orders', label: t('navOrders'), icon: <Package size={18} /> },
    { to: '/favorites', label: t('navFavorites'), icon: <Heart size={18} /> },
    { to: '/profile', label: t('navProfile'), icon: <User size={18} /> },
    ...(user?.role === 'ADMIN' ? [
      { to: '/admin', label: t('admin'), icon: <Shield size={18} /> },
      { to: '/join', label: t('join'), icon: <QrCode size={18} /> },
    ] : []),
  ];

  if (!open) return null;

  return (
    <nav id="navigation" aria-label={t('menu')} style={{
      width: 240,
      background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-subtle)',
      padding: '20px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    }}>
      {links.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => { if (window.matchMedia('(max-width: 900px)').matches) onClose(); }}
          style={({ isActive }) => ({
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            color: isActive ? 'var(--neon-cyan)' : 'var(--text-secondary)',
            background: isActive ? 'rgba(0, 240, 255, 0.08)' : 'transparent',
            border: isActive ? '1px solid rgba(0, 240, 255, 0.25)' : '1px solid transparent',
            fontWeight: isActive ? 600 : 500,
            fontSize: '0.92rem',
            transition: 'all 0.15s ease',
          })}
        >
          {item.icon}
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
