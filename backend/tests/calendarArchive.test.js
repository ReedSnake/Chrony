const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const { readFileSync } = require('node:fs');

function loadService(name, mocks) {
  const filename = path.resolve(__dirname, '../src/services', name + '.js');
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = Module._load;
  Module._load = function (request, parent, isMain) {
    if (parent?.filename === filename && Object.hasOwn(mocks, request)) return mocks[request];
    return original.call(this, request, parent, isMain);
  };
  try { mod._compile(readFileSync(filename, 'utf8'), filename); }
  finally { Module._load = original; }
  return mod.exports;
}

function harness() {
  let calendar = { _id: 'cal', ownerUserId: 'owner', name: 'Work', isArchived: false };
  let writes = 0;
  const roles = { admin: 'admin', editor: 'editor', viewer: 'viewer' };
  const record = { _id: 'event', calendarId: 'cal', title: 'Task', type: 'task', attachments: [{ id: 'file', name: 'notes.txt' }], attachmentData: [{ id: 'file', data: 'aGk=' }] };
  const Calendar = {
    findById: async () => calendar,
    findByIdAndUpdate: async (_, update) => { writes++; calendar = { ...calendar, ...update.$set }; return calendar; },
  };
  const service = loadService('calendarService', {
    '../models/Calendar': Calendar,
    '../models/CalendarMember': { findOne: async ({ userId }) => roles[userId] ? { role: roles[userId] } : null },
    '../models/CalendarShareLink': {}, '../models/CalendarInvitation': {}, '../models/Event': {}, '../models/EventOccurrenceException': {}, '../models/Notification': {},
    '../models/User': { findById: () => ({ select: () => ({ lean: async () => ({ country: 'UA', holidayCalendarHidden: true }) }) }) },
    './personalCalendarService': {}, './linkedEventService': {}, './notificationService': { notifyCalendarChange: async () => {} },
  });
  let eventReads = 0;
  const events = loadService('eventService', {
    '../models/Calendar': Calendar,
    '../models/Event': { findOne: () => { eventReads++; return { ...record, select: async () => record }; } },
    '../models/EventOccurrenceException': {}, '../models/Notification': {}, './holidayService': {}, './notificationService': {},
    './calendarService': service, './linkedEventService': {},
  });
  return { service, events, setCalendar: value => { calendar = { ...calendar, ...value }; }, get writes() { return writes; }, get eventReads() { return eventReads; } };
}

test('owner and admin alone can archive and restore; editor retains ordinary settings permission', async () => {
  const h = harness();
  for (const role of ['editor', 'viewer', 'stranger']) {
    await assert.rejects(() => h.service.updateCalendarForUser(role, 'cal', { isArchived: true }), { code: role === 'editor' ? 'CALENDAR_ARCHIVE_FORBIDDEN' : 'CALENDAR_NOT_FOUND' });
  }
  assert.equal(h.writes, 0);
  assert.equal((await h.service.updateCalendarForUser('editor', 'cal', { name: 'New name' })).name, 'New name');
  assert.equal((await h.service.updateCalendarForUser('admin', 'cal', { isArchived: true })).isArchived, true);
  assert.equal((await h.service.getCalendarForUser('viewer', 'cal')).isArchived, true);
  await assert.rejects(() => h.service.updateCalendarForUser('editor', 'cal', { isArchived: false, name: 'Bypass' }), { code: 'CALENDAR_ARCHIVE_FORBIDDEN' });
  assert.equal((await h.service.updateCalendarForUser('owner', 'cal', { isArchived: false })).isArchived, false);
  assert.equal((await h.service.getCalendarForUser('owner', 'cal')).name, 'New name');
});

test('main calendar cannot be archived even by its owner or an admin', async () => {
  const h = harness(); h.setCalendar({ isMain: true });
  for (const role of ['owner', 'admin']) await assert.rejects(() => h.service.updateCalendarForUser(role, 'cal', { isArchived: true }), { code: 'CALENDAR_MAIN_FORBIDDEN' });
  assert.equal(h.writes, 0);
});

for (const role of ['owner', 'admin', 'editor', 'viewer']) {
  test(`archived event operations are blocked before data access for ${role}`, async () => {
    const h = harness(); h.setCalendar({ isArchived: true });
    const operations = [
      () => h.events.listCalendarEvents(role, 'cal', {}),
      () => h.events.listCalendarEvents(role, 'cal', { title: 'Task' }),
      () => h.events.getCalendarEvent(role, 'cal', 'event'),
      () => h.events.getCalendarEvent(role, 'cal', 'event', {}),
      () => h.events.createCalendarEvent(role, 'cal', {}),
      () => h.events.updateCalendarEvent(role, 'cal', 'event', () => ({})),
      () => h.events.updateCalendarEvent(role, 'cal', 'event', () => ({}), {}, 'occurrence'),
      () => h.events.deleteCalendarEvent(role, 'cal', 'event'),
      () => h.events.deleteCalendarEvent(role, 'cal', 'event', {}, 'occurrence'),
      () => h.events.getEventAttachment(role, 'cal', 'event', 'file'),
    ];
    for (let i = 0; i < operations.length; i++) {
      const expected = role === 'viewer' && i === 4 ? 'CALENDAR_NOT_FOUND' : 'CALENDAR_ARCHIVED';
      await assert.rejects(operations[i], { code: expected });
    }
    assert.equal(h.eventReads, 0);
  });
}

test('old share links and membership claims are blocked until restore; original event and attachment survive', async () => {
  const h = harness(); const link = { calendarId: 'cal', role: 'viewer' };
  await h.service.updateCalendarForUser('owner', 'cal', { isArchived: true });
  await assert.rejects(() => h.service.getCalendarForShareLink(link), { code: 'CALENDAR_ARCHIVED' });
  await assert.rejects(() => h.events.listSharedCalendarEvents(link, {}), { code: 'CALENDAR_ARCHIVED' });
  await assert.rejects(() => h.service.claimCalendarMembership('viewer', link), { code: 'CALENDAR_ARCHIVED' });
  await assert.rejects(() => h.events.getCalendarEvent('stranger', 'cal', 'event'), { code: 'CALENDAR_NOT_FOUND' });
  await h.service.updateCalendarForUser('admin', 'cal', { isArchived: false });
  assert.equal((await h.service.getCalendarForShareLink(link)).isArchived, false);
  assert.equal((await h.service.claimCalendarMembership('viewer', link)).role, 'viewer');
  assert.equal((await h.events.getCalendarEvent('viewer', 'cal', 'event')).title, 'Task');
  assert.equal((await h.events.getEventAttachment('viewer', 'cal', 'event', 'file')).bytes.toString(), 'hi');
});

test('hidden holidays remain private visibility preference, not global archive', async () => {
  const h = harness(); h.setCalendar({ isHolidayCalendar: true, countryCode: 'UA' });
  assert.equal((await h.service.getCalendarForUser('viewer', 'cal')).isArchived, true);
  await assert.rejects(() => h.events.listCalendarEvents('viewer', 'cal', {}), { code: 'CALENDAR_ARCHIVED' });
  await assert.rejects(() => h.events.createCalendarEvent('viewer', 'cal', {}), { code: 'HOLIDAY_CALENDAR_READ_ONLY' });
});

test('archive guard fails closed for missing calendar', () => {
  const guard = require('../src/utils/assertCalendarActive');
  assert.throws(() => guard(null), { code: 'CALENDAR_NOT_FOUND' });
  assert.doesNotThrow(() => guard({}));
  assert.doesNotThrow(() => guard({ isHolidayCalendar: true, isArchived: true }, false));
});
