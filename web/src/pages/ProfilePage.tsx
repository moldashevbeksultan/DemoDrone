import React, { useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { UserDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';

export const ProfilePage: React.FC = () => {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<UserDto>('/users/me');
      setProfile(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState />;
  if (error || !profile) return <ErrorState message={error ?? 'Unauthorized'} onRetry={() => void load()} />;

  return (
    <div className="glass-card" style={{ padding: 28, maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{t('navProfile')}</h1>
      <div><strong>{t('fullName')}:</strong> {profile.fullName}</div>
      <div><strong>{t('email')}:</strong> {profile.email}</div>
      {profile.phone && <div><strong>{t('phone')}:</strong> {profile.phone}</div>}
      <div><strong>Role:</strong> <span style={{ color: 'var(--neon-cyan)' }}>{profile.role}</span></div>
    </div>
  );
};
