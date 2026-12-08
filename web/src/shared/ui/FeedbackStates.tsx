import React from 'react';
import { Loader2, AlertTriangle, Inbox } from 'lucide-react';
import { useLanguage } from '../../shared/i18n/LanguageContext';

export const LoadingState: React.FC<{ text?: string }> = ({ text }) => {
  const { t } = useLanguage();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 16px', gap: 12, color: 'var(--text-secondary)' }}>
      <Loader2 size={32} style={{ color: 'var(--neon-cyan)', animation: 'spin 1s linear infinite' }} />
      <span>{text ?? t('loading')}</span>
    </div>
  );
};

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => {
  const { t } = useLanguage();
  return (
    <div className="glass-card" style={{ padding: 24, borderColor: 'rgba(239,68,68,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#fca5a5' }}>
        <AlertTriangle size={22} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button className="btn-secondary" onClick={onRetry}>
          {t('errorRetry')}
        </button>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{ title?: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => {
  const { t } = useLanguage();
  return (
    <div className="glass-card" style={{ padding: '48px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <Inbox size={36} style={{ color: 'var(--text-muted)' }} />
      <h3 style={{ fontSize: '1.1rem' }}>{title ?? t('emptyTitle')}</h3>
      {description && <p style={{ color: 'var(--text-secondary)', maxWidth: 420 }}>{description}</p>}
      {action}
    </div>
  );
};
