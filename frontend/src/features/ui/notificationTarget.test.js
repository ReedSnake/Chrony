import { test } from 'vitest';
import assert from 'node:assert/strict';
import {resolveNotificationTarget} from '@/features/ui/notificationTarget.js';
test('direct navigation uses the actual event date',async()=>{
 const service={list:async()=>({calendars:[{id:'c'}]}),getEvent:async()=>({event:{type:'task',deadline:'2026-12-14T10:00:00Z'}})};
 const result=await resolveNotificationTarget(service,{id:'notice',targetType:'event',targetId:'e'},'UTC');
 assert.equal(result.path,'/calendars/view/c');
 assert.equal(new URLSearchParams(result.query).get('date'),'2026-12-14');
 assert.equal(new URLSearchParams(result.query).get('event'),'e');
});
test('deleted notifications fall back without requesting inaccessible data',async()=>{
 assert.equal(await resolveNotificationTarget({}, {kind:'deleted',targetType:'event',targetId:'e'},'UTC'),null);
 assert.deepEqual(await resolveNotificationTarget({}, {kind:'system',title:'welcome'},'UTC'),{path:'/'});
});
test('calendar notifications open the calendar directly',async()=>{
 assert.deepEqual(await resolveNotificationTarget({get:async()=>({})},{targetType:'calendar',targetId:'c'},'UTC'),{path:'/calendars/view/c'});
});
