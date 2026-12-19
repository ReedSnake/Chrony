import { eventDayKey } from '../events/eventForm.js';

export function notificationOccurrence(id) {
  const match=String(id).match(/^[^:]+:[^:]+:[^:]+:(.*):\d+$/);
  return match?.[1]?.includes('@')?match[1]:null;
}

export async function resolveNotificationTarget(service, n, zone) {
  if(n.kind==='system'&&n.title==='welcome')return {path:'/'};
  if(!n.targetType||!n.targetId||n.kind==='deleted')return null;
  if(n.targetType==='calendar'){
    try {await service.get(n.targetId);}
    catch(error){if(error.statusCode===404||error.statusCode===403)return null;throw error;}
    return {path:'/calendars/view/'+encodeURIComponent(n.targetId)};
  }
  if(!['event','reminder','recurringEvent'].includes(n.targetType))return null;
  const {calendars=[]}=await service.list();
  const ordered=[...calendars].sort((a,b)=>Number(b.name===n.message)-Number(a.name===n.message));
  const occurrence=notificationOccurrence(n.id);
  for(const calendar of ordered){
    try{
      const {event}=await service.getEvent(calendar.id,n.targetId,occurrence);
      if(!event)continue;
      const day=eventDayKey(event,zone)||eventDayKey({startsAt:n.eventAt||n.dueAt},zone);
      const path='/calendars/view/'+encodeURIComponent(calendar.id);
      const query=day?new URLSearchParams({date:day,event:occurrence||n.targetId,searchResult:'1'}).toString():'';
      return {path,query};
    }catch(error){if(error.statusCode!==404&&error.statusCode!==403)throw error;}
  }
  return null;
}
