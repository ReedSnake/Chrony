import { test } from 'vitest';
import assert from 'node:assert/strict';
import { loadDashboard, summarizeDashboard } from '@/features/dashboard/dashboardData.js';
import { eventDayKey } from '@/features/events/eventForm.js';

const range={days:['2026-11-24','2026-11-25'],today:'2026-11-25'};
const meeting={id:'a',calendarId:'one',type:'arrangement',status:'scheduled',startsAt:'2026-11-24T23:00:00Z',endsAt:'2026-11-25T02:00:00Z'};
test('overnight meetings appear on both days without double counting meetings',()=>{
  const model=summarizeDashboard([meeting],range,'UTC');
  assert.deepEqual(model.days.map(d=>d.minutes),[60,120]);
  assert.equal(model.meetings.length,1);
  assert.equal(model.minutes,180);
  assert.equal(model.today.length,1);
});
test('calendar day boundaries use the current user display time zone',()=>{
  const model=summarizeDashboard([meeting],range,'Europe/Kyiv');
  assert.deepEqual(model.days.map(d=>d.minutes),[0,180]);
});
test('a meeting ending at midnight does not appear on the following day',()=>{
  const model=summarizeDashboard([{...meeting,endsAt:'2026-11-25T00:00:00Z'}],range,'UTC');
  assert.deepEqual(model.days.map(d=>d.events.length),[1,0]);
});
test('duplicate response rows and canceled events are excluded',()=>{
  const model=summarizeDashboard([meeting,meeting,{...meeting,id:'b',status:'canceled'}],range,'UTC');
  assert.equal(model.meetings.length,1);
  assert.equal(model.minutes,180);
});
test('tasks and reminders use their type-specific date after optimistic changes',()=>{
  assert.equal(eventDayKey({type:'task',startsAt:'2026-11-24T10:00:00Z',deadline:'2026-11-25T10:00:00Z'},'UTC'),'2026-11-25');
  assert.equal(eventDayKey({type:'reminder',startsAt:'2026-11-24T10:00:00Z',remindAt:'2026-11-25T10:00:00Z'},'UTC'),'2026-11-25');
  assert.equal(eventDayKey({type:'task',deadline:'invalid'},'UTC'),null);
});

test('dashboard ranges can reuse one calendar request',async()=>{let lists=0;const calls=[];const service={list:async()=>{lists++;return{calendars:[{id:'one',name:'Work'}]};},listEvents:async(id,filters)=>{calls.push(filters);return{events:[]};}};const request=service.list();await Promise.all([loadDashboard(service,{from:'a',to:'b'},request),loadDashboard(service,{from:'c',to:'d'},request)]);assert.equal(lists,1);assert.equal(calls.length,2);});


test('task-only loading excludes national holidays and archived calendars but keeps shared read-only task calendars', async () => {
  const calendars = [
    { id: 'main', role: 'owner', isMain: true },
    { id: 'shared', role: 'viewer' },
    { id: 'holidays', role: 'viewer', isHolidayCalendar: true },
    { id: 'archived', role: 'owner', isArchived: true },
  ];
  const calls = [];
  const service = {
    list: async () => ({ calendars }),
    listEvents: async (id, filters) => {
      calls.push({ id, types: filters.types });
      if (id === 'holidays') throw new Error('Holiday calendar must not be queried for tasks');
      return { events: [{ id: `${id}-task`, type: 'task' }] };
    },
  };
  const result = await loadDashboard(service, { from: 'a', to: 'b', types: ['task'] });
  assert.deepEqual(result.calendars.map(c => c.id), ['main', 'shared']);
  assert.deepEqual(calls, [{ id: 'main', types: ['task'] }, { id: 'shared', types: ['task'] }]);
  assert.deepEqual(result.events.map(e => e.calendarId), ['main', 'shared']);
  assert.equal(result.failed, 0);
});

test('general and mixed dashboard queries still include active national holidays', async () => {
  const calendars = [
    { id: 'main' },
    { id: 'holidays', isHolidayCalendar: true },
    { id: 'hidden-holidays', isHolidayCalendar: true, isArchived: true },
  ];
  const service = {
    list: async () => ({ calendars }),
    listEvents: async id => ({ events: [{ id: `${id}-event`, type: id === 'holidays' ? 'holiday' : 'task' }] }),
  };
  for (const types of [undefined, [], ['task', 'holiday']]) {
    const result = await loadDashboard(service, { from: 'a', to: 'b', types });
    assert.deepEqual(result.calendars.map(c => c.id), ['main', 'holidays']);
    assert.deepEqual(result.events.map(e => e.type), ['task', 'holiday']);
    assert.equal(result.failed, 0);
  }
});
