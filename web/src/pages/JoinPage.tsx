import { useEffect, useState } from 'react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';

export function JoinPage() {
  const ru = useLanguage().locale === 'ru';
  const [invite, setInvite] = useState<{ url?: string; qr?: string }>();
  const [error, setError] = useState('');
  useEffect(() => {
    apiClient
      .get('/admin/classroom')
      .then((r) => setInvite(r.data))
      .catch((e) => setError(extractApiError(e)));
  }, []);
  return (
    <section
      className="glass-card"
      style={{ padding: 'clamp(16px,4vw,48px)', textAlign: 'center', overflowWrap: 'anywhere' }}
    >
      <h1>{ru ? 'Присоединяйтесь к уроку' : 'Join the class'}</h1>
      <p>
        {ru
          ? 'Подключитесь к Wi-Fi преподавателя. Отсканируйте код и создайте свой учебный аккаунт.'
          : 'Join the teacher’s Wi-Fi. Scan the code and create your own classroom account.'}
      </p>
      {error && <p role="alert">{error}</p>}
      {invite?.url ? (
        <>
          <img
            style={{ width: 'min(100%,420px)', margin: '24px auto', display: 'block' }}
            src={invite.qr}
            alt="QR"
          />
          <a style={{ fontSize: 'clamp(18px,3vw,36px)' }} href={invite.url}>
            {invite.url}
          </a>
          <p>
            {ru
              ? 'Используйте псевдоним и отдельный учебный пароль. Оплата не требуется.'
              : 'Use a nickname and a separate classroom password. No payment is required.'}
          </p>
        </>
      ) : (
        invite && (
          <p>
            {ru
              ? 'Запустите приложение через Start-Lesson.cmd или задайте LESSON_URL с адресом для класса.'
              : 'Run Start-Lesson.cmd or configure LESSON_URL with your classroom address.'}
          </p>
        )
      )}
    </section>
  );
}
