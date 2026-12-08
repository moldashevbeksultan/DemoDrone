import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { apiClient, extractApiError } from '../../shared/api/apiClient';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { useAuth } from './AuthContext';

export function PasswordForm({student}: {student?: {id:string; email:string}}) {
  const {locale}=useLanguage();
  const {user,clearSession}=useAuth();
  const navigate=useNavigate();
  const t=(ru:string,en:string)=>locale==='ru'?ru:en;
  const min=!student && user?.role==='ADMIN'?12:8;
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState(false);
  const rules=t('Минимум '+min+' символов, максимум 72 байта UTF-8.',
    'At least '+min+' characters and at most 72 UTF-8 bytes.');

  function signedOut(pending=false) {
    clearSession();
    navigate('/login',{replace:true,state:{passwordChanged:true,pending}});
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const newPassword=String(fields.get('newPassword'));
    const confirmPassword=String(fields.get('confirmPassword'));
    setError('');
    setSaved(false);
    if (newPassword!==confirmPassword) {
      setError(t('Пароли не совпадают.','Passwords do not match.'));
      return;
    }
    if (!newPassword.trim() || Array.from(newPassword).length<min || new TextEncoder().encode(newPassword).length>72) {
      setError(rules);
      return;
    }
    setBusy(true);
    try {
      const path=student?'/admin/students/'+student.id:'/users/me';
      await apiClient.put(path+'/password',{newPassword,confirmPassword,
        ...(student?{}:{currentPassword:fields.get('currentPassword')})});
      form.reset();
      if (student) setSaved(true);
      else signedOut();
    } catch (err) {
      const code=axios.isAxiosError(err)?err.response?.data?.errorCode:undefined;
      if (code==='TEACHER_FILE_PENDING') { signedOut(true); return; }
      const messages: Record<string,string>={
        WRONG_PASSWORD:t('Проверьте текущий пароль.','Check your current password.'),
        REUSED_PASSWORD:t('Выберите другой пароль.','Choose a different password.'),
        INVALID_PASSWORD:rules,
        TEACHER_FILE_UNAVAILABLE:t('Не удалось обновить файл входа преподавателя. Пароль сохранён без изменений.',
          'Could not update the teacher login file. The password is unchanged.'),
      };
      setError(messages[code] ?? extractApiError(err));
    } finally { setBusy(false); }
  }

  return <form onSubmit={submit} onChange={()=>{setError('');setSaved(false);}}
    style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:14,maxWidth:580}}>
    <p>{student?t('После сброса студенту потребуется войти заново. Передайте новый пароль лично.',
      'The student will need to sign in again. Share the new password privately.'):
      t('После смены пароля войдите заново на всех устройствах.','Sign in again on all devices after changing your password.')}</p>
    <input type="text" autoComplete="username" value={student?.email ?? user?.email ?? ''} readOnly hidden/>
    {!student && <label>{t('Текущий пароль','Current password')}
      <input className="input-dark" type="password" name="currentPassword" autoComplete="current-password" required disabled={busy}/>
    </label>}
    <label>{t('Новый пароль','New password')}
      <input className="input-dark" type="password" name="newPassword" autoComplete="new-password" minLength={min} required disabled={busy}/>
      <small>{rules}</small>
    </label>
    <label>{t('Повторите новый пароль','Confirm new password')}
      <input className="input-dark" type="password" name="confirmPassword" autoComplete="new-password" required disabled={busy}/>
    </label>
    <button className="btn-neon" disabled={busy}>{student?t('Сбросить пароль студента','Reset student password'):t('Изменить пароль','Change password')}</button>
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">{t('Пароль изменён. Все сеансы студента завершены.','Password changed. All student sessions have ended.')}</p>}
  </form>;
}
