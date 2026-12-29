import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createCalendarEventCache } from '@/features/calendars/calendarEventCache.js';
test('cache expires and never exposes data to another account',()=>{
 let now=0;const cache=createCalendarEventCache({ttl:10,now:()=>now});
 cache.write('a','one',[{id:1}]);assert.deepEqual(cache.read('a','one'),[{id:1}]);
 assert.equal(cache.read('b','one'),null);assert.equal(cache.read('a','one'),null);
 cache.write('a','two',[]);now=10;assert.equal(cache.read('a','two'),null);
});
test('cache is bounded and public requests are not stored',()=>{
 const cache=createCalendarEventCache({limit:1});cache.write('a','one',[]);cache.write('a','two',[]);
 assert.equal(cache.read('a','one'),null);assert.deepEqual(cache.read('a','two'),[]);
 cache.write(null,'public',[]);assert.equal(cache.read(null,'public'),null);
});
