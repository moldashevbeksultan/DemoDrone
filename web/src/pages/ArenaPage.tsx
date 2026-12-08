import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { DroneArenaEngine } from '../../../arena-engine/src/DroneArenaEngine';
import { FlightControls, type Action, type Track } from '../../../arena-engine/src/course';
import type { ArenaGameMode, ArenaTelemetry, DronePhysicsProfile } from '../../../arena-engine/src/types';
import { useAuth } from '../features/auth/AuthContext';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useLanguage } from '../shared/i18n/LanguageContext';
import { ErrorState, LoadingState } from '../shared/ui/FeedbackStates';
import { ThumbPad } from './ThumbPad';
import './arena.css';

type Result = { pilotName: string; gameMode: string; score: number; lapTimeMs: number; recordedAt: string };
type Build = {
  id: string; title: string; baseDroneId: string;
  selectedComponents?: { componentId:string; slotKey:string; sku?:string }[];
  colorScheme?: { hull?: string; led?: string };
  calculatedSpecs?: { totalWeightG?: number; estimatedFlightTimeMin?: number };
};
const trainer: DronePhysicsProfile = {
  maxSpeedKmh: 110, thrustToWeight: 2.8, totalWeightG: 650, estimatedFlightTimeMin: 18,
  hullColorHex: '#1e293b', ledColorHex: '#00f0ff',
};
const modes: ArenaGameMode[] = ['FLIGHT_TEST','RACING','OBSTACLE_COURSE','TIME_CHALLENGE'];
const buttons: Action[] = ['left','forward','right','up','boost','back','down'];

async function profileFor(build: Build): Promise<DronePhysicsProfile> {
  const path = '/drones/' + build.baseDroneId;
  const [drone, schema] = await Promise.all([
    apiClient.get<{sku:string; categorySlug:string; maxSpeedKmh:number; baseWeightG:number; maxFlightTimeMin:number}>(path),
    apiClient.get<{
      droneSku?:string; categorySlug?:string; colors:{code:string;hex:string}[];
      components:{id:string;slot:string;sku:string}[];
    }>(path + '/customizer-schema'),
  ]);
  const weight = Number(build.calculatedSpecs?.totalWeightG) || drone.data.baseWeightG;
  return {
    droneSku: schema.data.droneSku ?? drone.data.sku,
    categorySlug: schema.data.categorySlug ?? drone.data.categorySlug,
    parts: Object.fromEntries((build.selectedComponents ?? []).flatMap(selection => {
      const part = schema.data.components.find(c => c.id === selection.componentId);
      const slot = part?.slot ?? selection.slotKey;
      const sku = part?.sku ?? selection.sku;
      return slot && sku ? [[slot,sku]] : [];
    })),
    maxSpeedKmh: drone.data.maxSpeedKmh,
    totalWeightG: weight,
    thrustToWeight: 2.8 * drone.data.baseWeightG / weight,
    estimatedFlightTimeMin: Number(build.calculatedSpecs?.estimatedFlightTimeMin) || drone.data.maxFlightTimeMin,
    hullColorHex: schema.data.colors.find(c => c.code === build.colorScheme?.hull)?.hex ?? trainer.hullColorHex,
    ledColorHex: build.colorScheme?.led ?? trainer.ledColorHex,
  };
}

function Results({path, personal = false}: {path:string; personal?:boolean}) {
  const { t, locale } = useLanguage();
  const [rows,setRows] = useState<Result[]>();
  const [error,setError] = useState('');
  const [attempt,retry] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    setRows(undefined);
    apiClient.get<Result[]>(path).then(r => { if(current) setRows(r.data); })
      .catch(e => { if(current) setError(extractApiError(e)); });
    return () => { current = false; };
  },[path,attempt]);
  return <section className="glass-card">
    <h2>{t(personal ? 'history' : 'board')}</h2>
    {error ? <ErrorState message={error} onRetry={() => retry(attempt+1)} /> : !rows ? <LoadingState /> :
      rows.length === 0 ? <p>{t('emptyTitle')}</p> : rows.map((row,i) =>
        <div className="flight-row" key={i}>
          <span>{personal ? new Date(row.recordedAt).toLocaleString(locale) : '#' + (i+1)} · {row.pilotName} · {t(row.gameMode)}</span>
          <strong>{row.score} · {(row.lapTimeMs/1000).toFixed(2)} {t('seconds')}</strong>
        </div>)}
  </section>;
}

export function ArenaPage() {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const [params,setParams] = useSearchParams();
  const buildId = params.get('configId') ?? '';
  const [builds,setBuilds] = useState<Build[]>([]);
  const [buildError,setBuildError] = useState('');
  const build = builds.find(b => b.id === buildId);
  const [track,setTrack] = useState<Track>('training-field');
  const [mode,setMode] = useState<ArenaGameMode>('FLIGHT_TEST');
  const [playing,setPlaying] = useState(false);
  const [busy,setBusy] = useState(false);
  const [data,setData] = useState<ArenaTelemetry>();
  const [error,setError] = useState('');
  const [alias,setAlias] = useState('');
  const [revision,refresh] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<DroneArenaEngine>();
  const controls = useRef(new FlightControls()).current;

  useEffect(() => {
    if (!user) return;
    let current = true;
    apiClient.get<Build[]>('/configurations/my').then(r => { if(current) setBuilds(r.data); })
      .catch(e => { if(current) setBuildError(extractApiError(e)); });
    return () => { current = false; };
  },[user?.id]);

  useEffect(() => {
    const reset = () => {
      controls.reset();
      engine.current?.setVirtualInput(controls.value());
    };
    window.addEventListener('blur',reset);
    return () => {
      window.removeEventListener('blur',reset);
      engine.current?.dispose();
      engine.current = undefined;
    };
  },[controls]);

  function clear() {
    setAlias('');
    setData(undefined);
    setError('');
  }
  function stop() {
    engine.current?.dispose();
    engine.current = undefined;
    controls.reset();
    setPlaying(false);
  }
  async function finish(result: ArenaTelemetry) {
    stop();
    setData(result);
    requestAnimationFrame(() => host.current?.parentElement?.scrollIntoView({block:'nearest'}));
    if (!result.finished || !user) return;
    setBusy(true);
    try {
      const response = await apiClient.post<{pilotName:string}>('/arena/sessions',{
        trackSlug:track, gameMode:mode, configurationId:build?.id, score:result.score,
        lapTimeMs:result.elapsedMs, checkpointsPassed:result.checkpointsPassed, clientPlatform:'WEB',
      });
      setAlias(response.data.pilotName);
      refresh(n => n+1);
    } catch(e) {
      setError(t('saveFailure') + '. ' + extractApiError(e));
    } finally { setBusy(false); }
  }
  async function start() {
    clear();
    setBusy(true);
    let profile = trainer;
    try {
      if (build) profile = await profileFor(build);
    } catch(e) {
      setError(extractApiError(e));
      return;
    } finally { setBusy(false); }
    if (!host.current) return;
    try {
      engine.current = new DroneArenaEngine(host.current,profile,mode,track,{onTelemetry:setData,onFinish:finish});
      host.current.querySelector('canvas')?.addEventListener('webglcontextlost',() => {
        stop(); clear(); setError(t('graphics'));
      },{once:true});
      setPlaying(true);
      engine.current.start();
      requestAnimationFrame(() => host.current?.parentElement?.scrollIntoView({block:'start'}));
    } catch {
      stop();
      setError(t('graphics'));
    }
  }
  function release(e: React.PointerEvent) {
    controls.release(e.pointerId);
    engine.current?.setVirtualInput(controls.value());
  }

  return <div className="arena">
    <h1>{t('navArena')}</h1>
    {!user && <Link className="btn-secondary" to="/login" state={{from:location.pathname+location.search}}>{t('signFlight')}</Link>}
    <section className="glass-card">
      <fieldset disabled={playing || busy}>
        <label>{t('track')}<select className="input-dark" value={track} onChange={e=>{clear();setTrack(e.target.value as Track);}}>
          {['training-field','neon-canyon'].map(k=><option key={k} value={k}>{t(k)}</option>)}
        </select></label>
        <label>{t('mode')}<select className="input-dark" value={mode} onChange={e=>{clear();setMode(e.target.value as ArenaGameMode);}}>
          {modes.map(k=><option key={k} value={k}>{t(k)}</option>)}
        </select></label>
        {user && <label>{t('aircraft')}<select className="input-dark" value={buildId} onChange={e=>{
          clear(); setParams(e.target.value ? {configId:e.target.value} : {},{replace:true});
        }}>
          <option value="">{t('trainer')}</option>
          {buildId && !build && <option disabled value={buildId}>{locale==='ru'?'Сборка недоступна':'Build unavailable'}</option>}
          {builds.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}
        </select></label>}
      </fieldset>
      {buildError && <ErrorState message={buildError} />}
      <p>{mode==='FLIGHT_TEST' ? (locale==='ru'?'Пройдите четыре кольца по порядку.':'Pass four rings in order.') : t('hint'+mode)}</p>
      <p className="keyboard-help">{t('controls')}</p>
      <p className="thumb-help">{locale==='ru'
        ? 'Для старта сдвиньте правый стик вверх и удерживайте. Влево и вправо он сдвигает дрон вбок. Левый стик меняет высоту и поворачивает дрон. Можно двигать оба одновременно. Ускорение включается и выключается касанием.'
        : 'Hold the right stick up to fly forward. Move it sideways to slide. The left stick controls height and turning. Use both together. Tap Boost to switch it on or off.'}</p>
      {!playing && <button className="btn-neon" disabled={busy || Boolean(user && buildId && !build)} onClick={start}>{busy?t('loading'):t('start')}</button>}
    </section>
    {error && <ErrorState message={error} />}
    <section className={playing ? "glass-card flight in-flight" : "glass-card flight"} hidden={!playing && !data}>
      {data && <div className="telemetry">
        <span>{t('rings')} {data.checkpointsPassed}/{data.totalCheckpoints}</span>
        <span>{t('points')} {data.score}</span>
        <span>{(data.elapsedMs/1000).toFixed(1)} {t('seconds')}</span>
        <span>{data.speedKmh} {t('kmh')}</span>
        <span>{t('altitude')} {data.altitudeM} {t('meters')}</span>
        <span>{t('battery')} {Math.ceil(data.batteryPercent)}%</span>
      </div>}
      <div className="flight-view" hidden={!playing} ref={host} />
      {playing ? <><ThumbPad engine={engine} onStop={()=>{stop();clear();}}/><div className="flight-pad">
        {buttons.map(action=><button key={action} className="btn-secondary"
          onContextMenu={e=>e.preventDefault()}
          onPointerDown={e=>{
            e.currentTarget.setPointerCapture(e.pointerId);
            controls.press(e.pointerId,action);
            engine.current?.setVirtualInput(controls.value());
          }}
          onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
        >{t(action)}</button>)}
        <button className="btn-secondary" onClick={()=>{stop();clear();}}>{t('stop')}</button>
      </div></> : data && <p role="status">{t(data.finished?'finish':'unfinished')} {alias && t('savedFlight')+' · '+alias}</p>}
    </section>
    <Link className="btn-secondary" to="/configurations">{t('navConfigs')}</Link>
    <Results key={track+mode+revision} path={'/arena/tracks/'+track+'/leaderboard?gameMode='+mode} />
    {user && <Results personal key={'my'+track+revision} path={'/arena/sessions?trackSlug='+track} />}
  </div>;
}
