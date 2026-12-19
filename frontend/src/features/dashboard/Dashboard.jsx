import { confirmAction } from '../ui/confirmAction';
import { overdueTasks, overdueWindow } from '../events/planningPreferences';
import { useRefreshOnFocus } from '../ui/useRefreshOnFocus';
import { useLocalPreference } from '../ui/useLocalPreference';
import { Notice,useNotice } from '../ui/useNotice';
import { CalendarEventActionsProvider } from '../events/CalendarEventActions';
import { overviewModel, OverviewWeek, OverviewScheduleList, OverviewUpcomingList } from '../events/CalendarOverview';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { applicationContainer } from '../../app/applicationContainer';
import { useLocale } from '../../i18n/LocaleProvider';
import { TablerIcon as Icon } from '../../components/layout/TablerIcon';
import { EventEditor } from '../events/EventEditor';
import { EventDetails } from '../events/EventDetails';
import { EventDialog } from '../events/EventDialog';
import { getLocalizedApiError } from '../../i18n/apiErrors';
import { weekWindow, loadDashboard } from './dashboardData';
import { fromCalendarInput, eventDayKey } from '../events/eventForm';
import { canDeleteCalendarEvent, canEditCalendarEvent, canWriteCalendar } from '../calendars/calendarPermissions';
import { useOptimisticTaskStatus } from '../tasks/useOptimisticTaskStatus';
import { getUserTimeZone } from '../../utils/timeZone';
import {
  deleteEventRecord,
  inviteEventAttendee,
  loadEventForEditing,
  markInvitationSent,
  persistEvent,
} from '../events/eventOperations';

const service = applicationContainer.calendarService;
const eventKey = e => e.calendarId+':'+(e.occurrenceId||e.id);
const dateOf = e => e.type==='task'?e.deadline:e.type==='reminder'?e.remindAt:e.startsAt||e.date;
const byTime = (a,b) => String(dateOf(a)||'').localeCompare(String(dateOf(b)||''));

export function Dashboard({ user }) {
  const { locale,localizedPath,t } = useLocale();
  const c=t('ui.dashboard');
  const navigate=useNavigate();
  const zone=getUserTimeZone(user);
  const starts=user.settings?.weekStartsOn||'monday';
  const [now,setNow]=useState(()=>new Date());
  const [offset,setOffset]=useState(0);
  const [taskScope,setTaskScope]=useState('week');
  const [showAllPlans,setShowAllPlans]=useState(false);
  const calendarRequestRef=useRef(null);
  const [overdueData,setOverdueData]=useState({events:[],loading:false,error:false,partial:false});
  const mutationLock=useRef(false);
  const [createType,setCreateType]=useState('arrangement');
  const [reload,setReload]=useState(0);
  const [data,setData]=useState({calendars:[],events:[],failed:0});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [actionError,setActionError]=useState('');
  const [selected,setSelected]=useState(null);
  const [mode,setMode]=useState(null);
  const [selection,setSelection]=useState(null);
  const [editing,setEditing]=useState(null);
  const [calendarId,setCalendarId]=useState('');
  const [busy,setBusy]=useState(false);
  const [calendarFilter,setCalendarFilter]=useLocalPreference(user.id?'dashboard-calendar:'+user.id:null,'');
  const [upcoming,setUpcoming]=useState({events:[],loading:true,error:false,partial:false});
  const [quickError,setQuickError]=useState('');
  const [taskBusy,setTaskBusy]=useState(false);
  const [notice,notify,dismissNotice]=useNotice();
  const applyTaskStatus = useCallback((item, status, calendarId) => {
    const update = event => event.id === item.id && event.calendarId === calendarId
      ? { ...event, status }
      : event;
    setData(old => ({ ...old, events: old.events.map(update) }));
    setSelection(old => old ? update(old) : null);
    setUpcoming(old => ({ ...old, events: old.events.map(update) }));
    setOverdueData(old => ({ ...old, events: old.events.map(update) }));
  }, []);
  const updateTaskStatus = useOptimisticTaskStatus(service, applyTaskStatus);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),60000);return()=>window.clearInterval(timer);},[]);
  const currentRange=weekWindow(now,zone,starts);
  const range=weekWindow(now,zone,starts,offset);
  const weekKey=range.days[0];
  const actualToday=currentRange.today;
  useRefreshOnFocus(()=>setReload(n=>n+1),!busy&&!taskBusy&&!mode);
  function calendarRequest(){const key=user.id+':'+reload;if(calendarRequestRef.current?.key!==key){const request=service.list();calendarRequestRef.current={key,request};request.catch(()=>{if(calendarRequestRef.current?.request===request)calendarRequestRef.current=null;});}return calendarRequestRef.current.request;}
  useEffect(()=>{
    if(taskScope!=='overdue')return;
    let alive=true;
    setOverdueData({events:[],loading:true,error:false,partial:false});
    Promise.resolve().then(()=>loadDashboard(service,overdueWindow(actualToday,zone),calendarRequest())).then(result=>{
      if(alive)setOverdueData({events:result.events,loading:false,error:false,partial:!!result.failed});
    }).catch(()=>{if(alive)setOverdueData({events:[],loading:false,error:true,partial:false});});
    return()=>{alive=false};
  },[taskScope,actualToday,zone,reload,user.id]);
  useEffect(()=>{
    let alive=true;
    setLoading(true);setError(false);
    loadDashboard(service,{from:range.from,to:range.to},calendarRequest())
      .then(result=>{if(alive)setData(result);})
      .catch(()=>{if(alive){setData({calendars:[],events:[],failed:0});setError(true);}})
      .finally(()=>{if(alive)setLoading(false);});
    return()=>{alive=false;};
  },[weekKey,zone,reload,user.id]);
  useEffect(()=>{let alive=true;setUpcoming({events:[],loading:true,error:false,partial:false});const end=new Date(actualToday+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);loadDashboard(service,{from:fromCalendarInput(actualToday+'T00:00',zone),to:new Date(Date.parse(fromCalendarInput(end.toISOString().slice(0,10)+'T00:00',zone))-1).toISOString(),types:['arrangement','reminder','task','holiday']},calendarRequest()).then(d=>{if(alive)setUpcoming({events:d.events,loading:false,error:false,partial:!!d.failed})}).catch(()=>{if(alive)setUpcoming({events:[],loading:false,error:true,partial:false})});return()=>{alive=false}},[actualToday,zone,reload,user.id]);
  const filterId=data.calendars.some(c=>c.id===calendarFilter)?calendarFilter:'';
  const matchesCalendar=e=>!filterId||e.calendarId===filterId;
  const activeDay=range.days.includes(selected)?selected:range.days.includes(actualToday)?actualToday:range.days[0];
  const {schedule}=useMemo(()=>overviewModel(data.events.filter(e=>!filterId||e.calendarId===filterId),range.days,activeDay,zone),[data.events,filterId,weekKey,activeDay,zone]);
  const taskLoading=taskScope==='overdue'?overdueData.loading:upcoming.loading;
  const taskError=taskScope==='overdue'?overdueData.error:upcoming.error;
  const taskPartial=taskScope==='overdue'?overdueData.partial:upcoming.partial;
  const upcomingItems=upcoming.events.filter(e=>matchesCalendar(e)&&e.status!=='canceled'&&(e.type==='task'?e.status!=='done'&&Date.parse(e.deadline)>=now.getTime():e.type==='holiday'?eventDayKey(e,zone)>=actualToday:Date.parse(e.type==='arrangement'?e.endsAt||e.startsAt:dateOf(e))>=now.getTime())).sort(byTime);
  const visibleItems=taskScope==='overdue'?overdueTasks(overdueData.events.filter(e=>matchesCalendar(e)),now):upcomingItems;
  const editable=data.calendars.filter(canWriteCalendar);
  const activeCalendar=mode==='create'?(editable.find(cal=>cal.id===calendarId)||editable.find(cal=>cal.isMain)||editable[0]):data.calendars.find(cal=>cal.id===selection?.calendarId);
  const eventCanEdit=canEditCalendarEvent(activeCalendar,selection,user.id);
  const eventCanDelete=canDeleteCalendarEvent(activeCalendar);
  const fullDay=key=>new Date(key+'T12:00:00Z').toLocaleDateString(locale,{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
  function close(){if(!busy){setMode(null);setSelection(null);setEditing(null);setActionError('');}}
  function openCreate(type='arrangement'){setCreateType(type==='task'?'task':'arrangement');setSelection(null);setEditing(null);setActionError('');setCalendarId((editable.find(cal=>cal.id===filterId)||editable.find(cal=>cal.isMain)||editable[0])?.id||'');setMode('create');}
  function openEvent(event){setSelection(event);setEditing(null);setActionError('');setMode('details');}
  async function startEdit(occurrenceOnly=true){
    if(!eventCanEdit||busy)return;
    setBusy(true);setActionError('');
    try{const event=await loadEventForEditing(service,selection.calendarId,selection.id,occurrenceOnly?selection.occurrenceId:null);setEditing(event);setMode('edit');}
    catch(err){setActionError(getLocalizedApiError(err,t,'calendarView.event.loadError'));}
    finally{setBusy(false);}
  }
  async function save(values){
    if((mode==='edit'?!canEditCalendarEvent(activeCalendar,selection,user.id):!canWriteCalendar(activeCalendar))||mutationLock.current)throw Error(t('calendarView.event.saveError'));
    mutationLock.current=true;setBusy(true);setActionError('');
    try{
      await persistEvent(service,{calendarId:activeCalendar.id,eventId:mode==='edit'?selection.id:undefined,values,applyTo:editing?.isRecurring?(editing.isOccurrence?'occurrence':'series'):null,occurrenceId:editing?.occurrenceId});
      if(mode==='create'&&filterId&&filterId!==activeCalendar.id)setCalendarFilter(activeCalendar.id);
      setMode(null);setEditing(null);setSelection(null);setReload(n=>n+1);notify(t('ui.inline.features.dashboard.dashboard.event-saved-3dcbd0'));
    }catch(err){throw new Error(getLocalizedApiError(err,t,'calendarView.event.saveError'));}
    finally{mutationLock.current=false;setBusy(false);}
  }
  async function remove(occurrenceOnly=true){
    const occurrenceId=occurrenceOnly?selection?.occurrenceId:null;
    if(!selection||!eventCanDelete||busy||!await confirmAction(t(occurrenceId?'calendarView.event.confirmDeleteOccurrence':selection.isRecurring?'calendarView.event.confirmDeleteSeries':'calendarView.event.confirmDelete'),{danger:true}))return;
    setBusy(true);setActionError('');
    try{await deleteEventRecord(service,selection.calendarId,selection.id,selection.isRecurring?(occurrenceId?'occurrence':'series'):null,occurrenceId);setMode(null);setSelection(null);setReload(n=>n+1);}
    catch(err){setActionError(getLocalizedApiError(err,t,'calendarView.event.deleteError'));}
    finally{setBusy(false);}
  }
  async function invite(email){
    if(!selection||!eventCanEdit)return;
    const {calendarId,id}=selection;
    const attendees=await inviteEventAttendee(service,calendarId,id,email);
    setSelection(previous=>previous?.id===id?{...previous,attendees:attendees||markInvitationSent(previous.attendees,email)}:previous);
    setReload(n=>n+1);
  }
  async function toggleTask(e) {
    if (taskBusy || busy || mutationLock.current ||
      !canEditCalendarEvent(data.calendars.find(c => c.id === e.calendarId), e, user.id)) return;
    if (e.isRecurring && !await confirmAction(t('calendarView.event.confirmEditSeries'))) return;
    mutationLock.current = true;
    setTaskBusy(true);
    setQuickError('');
    const next = e.status === 'done' ? 'todo' : 'done';
    try {
      await updateTaskStatus(e, next, e.calendarId);
      setReload(n => n + 1);
      notify(t('ui.inline.features.dashboard.dashboard.status-updated-62300a'));
    } catch (err) {
      setQuickError(getLocalizedApiError(err, t, 'calendarView.event.saveError'));
    } finally {
      mutationLock.current = false;
      setTaskBusy(false);
    }
  }

  const timeFormat=user.settings?.timeFormat||'24h';
  const arrow=(label,action)=><button type="button" className="overview-arrow" title={label} aria-label={label} onClick={action}><Icon name="arrow-up-right" size={18}/></button>;
  return <CalendarEventActionsProvider value={{canChange:e=>canEditCalendarEvent(data.calendars.find(c=>c.id===e.calendarId),e,user.id),toggle:toggleTask,busy:busy||taskBusy||loading||taskLoading,zone}}>
  <section className="dashboard dashboard-home dashboard-balanced">
    <header className="dash-header">
      <div><span className="dash-kicker">{activeDay===actualToday?c.today:(t('ui.inline.features.dashboard.dashboard.selected-day-31d17c'))}</span><h1>{fullDay(activeDay)}</h1></div>
      <div className="dash-header-create"><button type="button" className="overview-add" disabled={loading||busy||!editable.length} onClick={()=>openCreate()}><Icon name="calendar-event" size={16}/>{c.add}</button><button type="button" className="overview-add home-task-add" disabled={loading||busy||!editable.length} onClick={()=>openCreate('task')}><Icon name="checkbox" size={16}/>{t('ui.inline.features.dashboard.dashboard.new-task-4ef11e')}</button></div>
    </header>
    {(error||data.failed>0)&&<div className="dash-error" role="alert">{error?c.error:c.partial}<button type="button" onClick={()=>setReload(n=>n+1)}>{t('common.retry')}</button></div>}
    {!loading&&!error&&!editable.length&&<p className="dash-muted">{c.noEditable} <Link to={localizedPath('/calendars')}>{c.manage}</Link></p>}
    <Notice notice={notice} onDismiss={dismissNotice} closeLabel={t('ui.inline.features.dashboard.dashboard.dismiss-78d1fb')}/>
    {quickError&&<p role="alert" className="dash-error">{quickError}</p>}
    <div className="dashboard-calendar-filter">
      <label><span>{c.selectCalendar}</span><select value={filterId} disabled={loading&&!data.calendars.length} onChange={e=>{setCalendarFilter(e.target.value);setShowAllPlans(false);}}><option value="">{t('dashboardPolish.allCalendars')}</option>{data.calendars.map(cal=><option value={cal.id} key={cal.id}>{cal.isHolidayCalendar?t('calendarBasics.holidays'):cal.name}</option>)}</select></label>
    </div>
    <div className="dashboard-overview">
      <section className="overview-card overview-schedule home-schedule" aria-busy={loading}>
        <header><h3>{t('ui.inline.features.dashboard.dashboard.daily-schedule-b60425')}</h3></header>
      <div className="home-week home-schedule-week">
        <header><h3>{new Date(activeDay+'T12:00:00Z').toLocaleDateString(locale,{month:'long',year:'numeric',timeZone:'UTC'})}</h3><div className="home-week-arrows"><button className="overview-arrow" type="button" aria-label={c.previous} onClick={()=>setOffset(n=>n-1)}><Icon name="chevron-left" size={17}/></button><button className="overview-arrow" type="button" aria-label={c.next} onClick={()=>setOffset(n=>n+1)}><Icon name="chevron-right" size={17}/></button></div></header>
        <OverviewWeek days={range.days} day={activeDay} today={actualToday} onDaySelect={setSelected}/>
        {(offset!==0||activeDay!==actualToday)&&<div className="home-week-footer"><button type="button" className="home-completed" onClick={()=>{setOffset(0);setSelected(null)}}>{t('chronosUx.backToToday')}</button></div>}
      </div>
        <OverviewScheduleList schedule={schedule} onSelect={openEvent} loading={loading} error={error?c.error:''} timeFormat={timeFormat}/>
      </section>
      <section className="overview-card overview-tasks home-tasks home-week-plan" aria-busy={taskLoading}>
        <header><h3>{t('dashboardWeeklyPlan.title')}</h3>{arrow(t('ui.inline.features.dashboard.dashboard.all-tasks-aadf5d'),()=>navigate(localizedPath('/tasks')))}</header>
        <div className="dash-task-controls"><div className="dash-filters" role="group" aria-label={t('dashboardWeeklyPlan.title')}><button type="button" aria-pressed={taskScope==='week'} className={taskScope==='week'?'active':''} onClick={()=>{setTaskScope('week');setShowAllPlans(false);}}>{t('ui.inline.features.dashboard.dashboard.next-7-days-5680b8')}</button><button type="button" aria-pressed={taskScope==='overdue'} className={taskScope==='overdue'?'active':''} onClick={()=>{setTaskScope('overdue');setShowAllPlans(false);}}>{t('ui.inline.features.dashboard.dashboard.overdue-133ee6')}</button></div><small className="dash-muted">{taskLoading||taskError||taskPartial?'—':visibleItems.length}</small></div>
        {(taskError||taskPartial)&&<div className="dash-error" role="alert">{taskError?c.error:c.partial}<button type="button" onClick={()=>setReload(n=>n+1)}>{t('common.retry')}</button></div>}
        {!taskError&&<OverviewUpcomingList events={showAllPlans?visibleItems:visibleItems.slice(0,7)} zone={zone} onSelect={openEvent} loading={taskLoading} error={taskError?c.error:''} timeFormat={timeFormat} emptyLabel={t('dashboardWeeklyPlan.empty')} light/>}
        {!taskLoading&&!taskError&&visibleItems.length>7&&<button className="dashboard-show-plans" type="button" onClick={()=>setShowAllPlans(v=>!v)}>{t(showAllPlans?'dashboardPolish.showLess':'dashboardPolish.showAll')} ({visibleItems.length})</button>}
      </section>
    </div>
    {mode&&activeCalendar&&<EventDialog className="dash-modal dashboard-event-modal" label={mode==='create'?(createType==='task'?t('ui.inline.features.dashboard.dashboard.new-task-4ef11e'):c.add):t('calendarView.event.details')} onClose={close} busy={busy}>
      {({requestClose})=><>
      {actionError&&<p role="alert" className="dash-error">{actionError}</p>}
      {mode==='details'&&selection?<EventDetails key={eventKey(selection)} event={selection} calendar={activeCalendar} displayZone={zone} timeFormat={timeFormat} busy={busy} canEdit={eventCanEdit} canDelete={eventCanDelete} canInvite={eventCanEdit} onClose={close} onEdit={startEdit} onEditSeries={()=>startEdit(false)} onDelete={remove} onDeleteSeries={()=>remove(false)} onInvite={invite}/>:<>
        <EventEditor key={mode==='create'?'create:'+createType:'edit:'+activeCalendar.id} calendarSelector={mode==='create'?<select aria-label={c.selectCalendar} value={activeCalendar.id} disabled={busy} onChange={e=>setCalendarId(e.target.value)}>{editable.map(cal=><option value={cal.id} key={cal.id}>{cal.name}</option>)}</select>:null} calendar={activeCalendar} displayZone={zone} timeFormat={timeFormat} event={editing} initialType={createType} initialDay={activeDay} saving={busy} onSave={save} onCancel={close}/>
      </>}
      </>}
    </EventDialog>}
  </section></CalendarEventActionsProvider>;
}
