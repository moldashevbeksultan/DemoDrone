import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../features/auth/AuthContext';
import { PasswordForm } from '../features/auth/PasswordForm';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import type { UserDto } from '../shared/api/types';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';

export function ProfilePage() {
  const { t, locale, setLocale } = useLanguage();
  const { syncProfile } = useAuth();
  const ru = locale === 'ru';
  const [profile,setProfile] = useState<UserDto>();
  const [error,setError] = useState('');
  const [saved,setSaved] = useState(false);
  const [busy,setBusy] = useState(false);
  const [attempt,retry] = useState(0);

  useEffect(() => {
    let current = true;
    setError('');
    apiClient.get<UserDto>('/users/me').then(({data}) => {
      if (!current) return;
      setProfile(data);
      syncProfile(data);
    }).catch(e => { if (current) setError(extractApiError(e)); });
    return () => { current=false; };
  },[attempt]);

  useEffect(() => {
    if (profile && window.location.hash==='#password') {
      document.getElementById('password')?.scrollIntoView({block:'start'});
    }
  },[profile?.id]);

  if (!profile) return error ? <ErrorState message={error} onRetry={()=>retry(attempt+1)} /> : <LoadingState />;
  const change = (patch: Partial<UserDto>) => {
    setSaved(false);
    setError('');
    setProfile({...profile,...patch});
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!profile || busy) return;
    const fullName = profile.fullName.trim();
    const phone = profile.phone?.trim() || null;
    if (fullName.length<2 || fullName.length>120) {
      setError(ru?'Введите имя длиной от 2 до 120 символов.':'Enter a name of 2 to 120 characters.');
      return;
    }
    if (phone && (!/^[+]?[0-9 ()-]+$/.test(phone) || phone.length>32 || phone.replace(/\D/g,'').length<5)) {
      setError(ru?'Проверьте номер или оставьте поле пустым.':'Check the phone number or leave it blank.');
      return;
    }
    setSaved(false);
    setError('');
    setBusy(true);
    try {
      const {data} = await apiClient.patch<UserDto>('/users/me',{fullName,phone,preferredLocale:profile.preferredLocale});
      syncProfile(data);
      setProfile(data);
      setLocale(data.preferredLocale);
      setSaved(true);
    } catch(e) { setError(extractApiError(e)); }
    finally { setBusy(false); }
  }

  return <><form className="glass-card" onSubmit={submit} style={{padding:'clamp(16px,4vw,30px)',maxWidth:640}}>
    <h1>{t('navProfile')}</h1>
    <p>{profile.email} · {t(profile.role==='ADMIN'?'admin':'student')}</p>
    <fieldset disabled={busy} style={{display:'grid',gap:16,border:0,minWidth:0,marginTop:22}}>
      <label>{t('fullName')}
        <input className="input-dark" required minLength={2} maxLength={120} autoComplete="name"
          value={profile.fullName} onChange={e=>change({fullName:e.target.value})}/>
      </label>
      <label>{t('phone')} ({ru?'необязательно':'optional'})
        <input className="input-dark" type="tel" maxLength={32} autoComplete="tel"
          value={profile.phone ?? ''} onChange={e=>change({phone:e.target.value})}/>
      </label>
      <label>{ru?'Язык при входе':'Language on sign-in'}
        <select className="input-dark" value={profile.preferredLocale}
          onChange={e=>change({preferredLocale:e.target.value==='en'?'en':'ru'})}>
          <option value="ru">Русский</option><option value="en">English</option>
        </select>
      </label>
      <button className="btn-neon">{busy?t('loading'):ru?'Сохранить профиль':'Save profile'}</button>
      {saved && <p role="status">{ru?'Профиль обновлён.':'Profile updated.'}</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  </form>
  <section id="password" className="glass-card" style={{padding:'clamp(16px,4vw,30px)',maxWidth:640,marginTop:24,scrollMarginTop:100}}>
    <h2 style={{marginBottom:12}}>{ru?'Смена пароля':'Change password'}</h2>
    <PasswordForm/>
  </section></>;
}
