import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { apiClient, extractApiError } from '../../shared/api/apiClient';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { ErrorState, LoadingState } from '../../shared/ui/FeedbackStates';

type Review = { id:string; rating:number; comment:string; approved:boolean };
type Feed = { published:Review[]; own:Review|null; pending:Review[] };

export function Reviews({droneId}:{droneId:string}) {
  const {user} = useAuth();
  const {locale,t} = useLanguage();
  const location = useLocation();
  const ru = locale==='ru';
  const teacher = user?.role==='ADMIN';
  const path = '/reviews/'+droneId;
  const [feed,setFeed] = useState<Feed>();
  const [rating,setRating] = useState(0);
  const [comment,setComment] = useState('');
  const [error,setError] = useState('');
  const [attempt,retry] = useState(0);
  const [busy,setBusy] = useState(false);

  useEffect(()=>{
    if (!user) return;
    let current=true;
    setError('');
    apiClient.get<Feed>(path).then(({data})=>{
      if (!current) return;
      setFeed(data);
      setRating(data.own?.rating ?? 0);
      setComment(data.own?.comment ?? '');
    }).catch(e=>{if(current) setError(extractApiError(e));});
    return ()=>{current=false;};
  },[path,user?.id,attempt]);

  if (!user) return <Link className="btn-secondary" to="/login" state={{from:location.pathname}}>
    {ru?'Войдите, чтобы открыть отзывы':'Sign in to view reviews'}
  </Link>;
  if (!feed) return error ? <ErrorState message={error} onRetry={()=>retry(attempt+1)}/> : <LoadingState/>;

  async function save(event:FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!comment.trim() || comment.includes('@') || !rating) {
      setError(ru?'Выберите оценку и добавьте текст без адреса почты.':'Choose a rating and write a comment without an email address.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const {data}=await apiClient.put<Feed>(path,{rating,comment:comment.trim()});
      setFeed(data);
      setComment(data.own?.comment ?? '');
    } catch(e) { setError(extractApiError(e)); }
    finally { setBusy(false); }
  }
  async function moderate(review:Review) {
    setBusy(true);
    setError('');
    try {
      const {data}=await apiClient.patch<Feed>('/reviews/'+review.id+'/approval',{
        approved:!review.approved,rating:review.rating,comment:review.comment,
      });
      setFeed(data);
    } catch(e) { setError(extractApiError(e)); }
    finally { setBusy(false); }
  }
  function row(review:Review) {
    return <article key={review.id} style={{borderTop:'1px solid var(--border-subtle)',padding:'12px 0'}}>
      <strong style={{color:'var(--neon-cyan)'}}>{review.rating} / 5</strong>
      <p style={{whiteSpace:'pre-wrap',margin:'6px 0'}}>{review.comment}</p>
      {teacher && <button className="btn-secondary" disabled={busy} onClick={()=>moderate(review)}>
        {review.approved ? (ru?'Скрыть':'Hide') : (ru?'Опубликовать':'Publish')}
      </button>}
    </article>;
  }
  const count=feed.published.length;
  const average=count ? (feed.published.reduce((sum,r)=>sum+r.rating,0)/count).toLocaleString(locale,{maximumFractionDigits:1}) : '';
  return <section style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:14}}>
    <h2>{ru?'Отзывы группы':'Class reviews'} · {count}</h2>
    {count ? <p>{ru?'Средняя оценка':'Average rating'} {average} / 5</p> :
      <p>{ru?'Опубликованных отзывов пока нет.':'No published reviews yet.'}</p>}
    {teacher ? <div>
      <h3>{ru?'На проверке':'Awaiting review'} · {feed.pending.length}</h3>
      <p>{ru?'Перед публикацией проверьте, что в тексте нет личных данных.':'Check for personal information before publishing.'}</p>
      {feed.pending.map(row)}
    </div> : <form onSubmit={save}>
      <fieldset disabled={busy} style={{minWidth:0,border:0,display:'grid',gap:12}}>
        <legend>{ru?'Мой отзыв':'My review'}</legend>
        <label>{ru?'Оценка':'Rating'}
          <select className="input-dark" required value={rating || ''} onChange={e=>setRating(Number(e.target.value))}>
            <option value="" disabled>{ru?'Выберите оценку':'Choose a rating'}</option>
            {[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}
          </select>
        </label>
        <label>{ru?'Комментарий':'Comment'}
          <textarea className="input-dark" rows={3} required maxLength={1000} value={comment} onChange={e=>setComment(e.target.value)}/>
        </label>
        <small>{ru?'Не указывайте имя и контакты. Преподаватель проверит отзыв и каждое изменение перед публикацией.':
          'Leave out names and contact details. Your teacher reviews each submission and edit before publication.'}</small>
        <button className="btn-secondary" disabled={feed.own?.rating===rating && feed.own.comment===comment.trim()}>
          {busy?t('loading'):ru?'Отправить на проверку':'Submit for review'}
        </button>
        {feed.own && <p role="status">{feed.own.approved ? (ru?'Отзыв опубликован.':'Review published.') :
          (ru?'Отзыв сохранён и ожидает проверки.':'Review saved and awaiting approval.')}</p>}
      </fieldset>
    </form>}
    {error && <ErrorState message={error} onRetry={teacher?()=>retry(attempt+1):undefined}/>}
    {count>0 && <div><h3>{ru?'Опубликовано':'Published'}</h3>{feed.published.map(row)}</div>}
  </section>;
}
