import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent } from 'react';
import type { DroneArenaEngine } from '../../../arena-engine/src/DroneArenaEngine';
import { ThumbSticks, type StickSide } from '../../../arena-engine/src/course';
import { useLanguage } from '../shared/i18n/LanguageContext';

export function ThumbPad({engine,onStop}:{
  engine:MutableRefObject<DroneArenaEngine|undefined>;
  onStop:()=>void;
}) {
  const {locale,t}=useLanguage();
  const ru=locale==='ru';
  const sticks=useRef(new ThumbSticks()).current;
  const [axes,setAxes]=useState(()=>sticks.value());

  useEffect(()=>{
    const reset=()=>{
      sticks.reset();
      const neutral=sticks.value();
      engine.current?.setVirtualInput(neutral);
      setAxes(neutral);
    };
    window.addEventListener('blur',reset);
    window.addEventListener('pagehide',reset);
    window.addEventListener('orientationchange',reset);
    document.addEventListener('visibilitychange',reset);
    return ()=>{
      window.removeEventListener('blur',reset);
      window.removeEventListener('pagehide',reset);
      window.removeEventListener('orientationchange',reset);
      document.removeEventListener('visibilitychange',reset);
    };
  },[engine,sticks]);

  function apply() {
    const value=sticks.value();
    engine.current?.setVirtualInput(value);
    setAxes(value);
  }
  function move(e:PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box=e.currentTarget.getBoundingClientRect();
    sticks.move(e.pointerId,(e.clientX-box.left-box.width/2)/(box.width*.36),
      (e.clientY-box.top-box.height/2)/(box.height*.36));
    apply();
  }
  function release(e:PointerEvent<HTMLDivElement>) {
    sticks.release(e.pointerId);
    apply();
  }
  function pad(side:StickSide,title:string,up:string,down:string,x:number,y:number) {
    return <div className={'stick-group stick-'+side}>
      <span>{title}</span>
      <div className="stick" role="group" aria-label={title} data-stick={side}
        onContextMenu={e=>e.preventDefault()}
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId);
          sticks.press(side,e.pointerId);
          move(e);
        }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
        <span>{up}</span><span>{down}</span>
        <span aria-hidden="true">‹</span><span aria-hidden="true">›</span>
        <i className="stick-cap" style={{left:(50+x*34)+'%',top:(50+y*34)+'%'}}/>
      </div>
    </div>;
  }
  return <div className="thumb-pad">
    {pad('left',ru?'Поворот':'Turn',t('up'),t('down'),-axes.yaw,-axes.ascend)}
    {pad('right',ru?'Вбок':'Slide',t('forward'),t('back'),axes.strafe,-axes.throttle)}
    <div className="flight-actions">
      <button className="btn-secondary" aria-pressed={axes.boost} onClick={()=>{sticks.toggleBoost();apply();}}>
        {t('boost')} {axes.boost?'●':'○'}
      </button>
      <button className="btn-secondary" onClick={onStop}>{t('stop')}</button>
    </div>
  </div>;
}
