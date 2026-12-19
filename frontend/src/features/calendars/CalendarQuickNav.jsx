import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { applicationContainer } from '../../app/applicationContainer';
import { useLocale } from '../../i18n/LocaleProvider';
import { TablerIcon as Icon } from '../../components/layout/TablerIcon';
import './calendar-quick-nav.css';

const OPEN_DELAY=2000;
const CLOSE_DELAY=250;

export function CalendarQuickNav({label}){
  const {t,localizedPath,locale}=useLocale();
  const {pathname}=useLocation();
  const trigger=useRef(null),panel=useRef(null);
  const openTimer=useRef(null),closeTimer=useRef(null);
  const focusFirst=useRef(false);
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState(null);
  const [data,setData]=useState({calendars:[],loading:true,error:false});
  const [retry,setRetry]=useState(0);
  function cancelTimers(){clearTimeout(openTimer.current);clearTimeout(closeTimer.current);}
  function close(){cancelTimers();focusFirst.current=false;setOpen(false);}
  function enter(e){if(e.pointerType!=='mouse')return;clearTimeout(closeTimer.current);clearTimeout(openTimer.current);if(!open)openTimer.current=setTimeout(()=>{setPosition(null);setOpen(true);},OPEN_DELAY);}
  function leave(e){if(e.pointerType!=='mouse')return;clearTimeout(openTimer.current);clearTimeout(closeTimer.current);closeTimer.current=setTimeout(close,CLOSE_DELAY);}
  useEffect(()=>{close();return cancelTimers;},[pathname]);
  useEffect(()=>{if(!open)return;let active=true;setData({calendars:[],loading:true,error:false});
    applicationContainer.calendarService.list().then(({calendars=[]})=>{
      if(active)setData({calendars:calendars.filter(c=>!c.isArchived),loading:false,error:false});
    }).catch(()=>{if(active)setData({calendars:[],loading:false,error:true});});
    return()=>{active=false;};
  },[open,retry]);
  useLayoutEffect(()=>{if(!open)return;function update(){
    const r=trigger.current?.getBoundingClientRect();if(!r)return;
    const width=Math.min(260,window.innerWidth-16);
    const height=panel.current?.offsetHeight||160;
    const left=r.right+width+8<=window.innerWidth?r.right+6:Math.max(8,Math.min(r.left,window.innerWidth-width-8));
    setPosition({left,top:Math.max(8,Math.min(r.top,window.innerHeight-height-8)),width});
  }update();window.addEventListener('resize',update);window.addEventListener('scroll',update,true);
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);};
  },[open,data]);
  useEffect(()=>{if(!open)return;function outside(e){if(!trigger.current?.contains(e.target)&&!panel.current?.contains(e.target))close();}
    function key(e){if(e.key==='Escape'){close();trigger.current?.focus({preventScroll:true});}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
  },[open]);
  useEffect(()=>{if(open&&!data.loading&&focusFirst.current){focusFirst.current=false;panel.current?.querySelector('a,button')?.focus();}},[open,data.loading]);
  const name=c=>c.isHolidayCalendar?t('calendarBasics.holidays'):c.name;
  const calendars=[...data.calendars].sort((a,b)=>Number(!!b.isMain)-Number(!!a.isMain)||name(a).localeCompare(name(b),locale));
  return <div className="calendar-quick-nav-anchor" onPointerEnter={enter} onPointerLeave={leave}>
    <NavLink ref={trigger} aria-label={label} aria-expanded={open} aria-haspopup="true" data-no-tooltip="true" to={localizedPath('/calendars/view')} className={({isActive})=>'workspace-nav-link'+(isActive?' active':'')} onClick={close} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();cancelTimers();if(open&&!data.loading){panel.current?.querySelector('a,button')?.focus();return;}focusFirst.current=true;if(!open){setPosition(null);setOpen(true);}}}}><Icon name="calendar-week" size={21}/><span>{label}</span></NavLink>
    {open&&createPortal(<div ref={panel} className="calendar-quick-nav" role="navigation" aria-label={t('ui.dashboard.calendars')} style={position||{visibility:'hidden'}} onPointerEnter={enter} onPointerLeave={leave} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget!==trigger.current)close();}}>
      <header>{t('ui.dashboard.calendars')}</header>
      {data.loading?<p role="status">{t('common.loading')}</p>:data.error?<button type="button" className="calendar-quick-nav-retry" onClick={()=>setRetry(n=>n+1)}>{t('common.retry')}</button>:calendars.length? <div className="calendar-quick-nav-list">{calendars.map(c=><NavLink key={c.id} to={localizedPath('/calendars/view/'+encodeURIComponent(c.id))} className={({isActive})=>'calendar-quick-nav-item'+(isActive?' active':'')} onClick={close}><span className="calendar-quick-nav-symbol" style={{background:/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#E8EFF6'}}/><span>{name(c)}</span><Icon name="chevron-right" size={15}/></NavLink>)}</div>:<p>{t('ui.dashboard.noCalendars')}</p>}
      <Link className="calendar-quick-nav-manage" to={localizedPath('/calendars')} onClick={close}>{t('calendarView.manageCalendars')}<Icon name="arrow-up-right" size={15}/></Link>
    </div>,document.body)}
  </div>;
}
