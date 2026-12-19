import { CalendarEventButton, EventSymbol, EventStatus } from '../events/CalendarEventActions';
import { formatEventTime } from '../events/timeDisplay';
import { SkeletonRows, EmptyState } from '../ui/Feedback';

export function FittedAgenda({eventsByDay,locale,t,zone,timeFormat,onSelect,typeName,loading}) {
  const entries=Object.entries(eventsByDay).sort(([a],[b])=>a.localeCompare(b)).flatMap(([date,items])=>items.slice().sort((a,b)=>String(a.startsAt||a.deadline||a.remindAt||a.date).localeCompare(String(b.startsAt||b.deadline||b.remindAt||b.date))).map(event=>({date,event})));
  return <div className="fitted-agenda">
    <div className="fitted-agenda-list" tabIndex={0} aria-label={t("calendarView.view.agenda")}>
      {loading?<SkeletonRows count={3} label={t('common.loading')}/>:!entries.length&&<EmptyState title={t('calendarView.noEvents')}/>}
      {!loading&&entries.map(({date,event:e})=><CalendarEventButton event={e} key={date+':'+e.calendarId+':'+(e.occurrenceId||e.id)} className="chrono-agenda-event" onClick={()=>onSelect(e)}><span className="agenda-clock"><strong>{e.type==='holiday'?(t('ui.calendarWorkspace.allDay')):formatEventTime(e.deadline||e.remindAt||e.startsAt,locale,zone,timeFormat)}</strong><small>{new Date(date+'T12:00:00Z').toLocaleDateString(locale,{day:'numeric',month:'short',timeZone:'UTC'})}</small></span><span className={'agenda-track '+e.type+(e.status==='done'?' done':'')}><i/></span><EventSymbol event={e}/><span className="agenda-description"><strong>{e.title}</strong><small>{e.calendarName} · {typeName(e.type)}</small></span><EventStatus event={e}/></CalendarEventButton>)}
    </div>
  </div>;
}

