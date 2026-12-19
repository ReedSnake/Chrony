const assert = require('node:assert/strict');
const test = require('node:test');
const { createHash } = require('node:crypto');
const Module = require('node:module');
const path = require('node:path');
const { readFileSync } = require('node:fs');

function loadWithMocks(relativePath, replacements) {
  const filename = path.resolve(__dirname, relativePath);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const prior = Module._load;
  Module._load = function mocked(request, parent, isMain) {
    if (parent?.filename === filename && Object.hasOwn(replacements, request)) return replacements[request];
    return prior.call(this, request, parent, isMain);
  };
  try { loaded._compile(readFileSync(filename, 'utf8'), filename); }
  finally { Module._load = prior; }
  return loaded.exports;
}

function invitationHarness({ status = 'pending', email = 'friend@example.test', archived = false } = {}) {
  const token = 'ab'.repeat(32);
  const digest = createHash('sha256').update(token).digest('hex');
  const attendee = { email, inviteToken: digest, inviteStatus: status, expiresAt: new Date(Date.now() + 60000) };
  const event = {
    _id: 'source-event',
    calendarId: 'calendar',
    title: 'Review',
    description: 'Planning details',
    type: 'arrangement',
    startsAt: new Date('2026-12-01T10:00:00Z'),
    endsAt: new Date('2026-12-01T11:00:00Z'),
    locationUrl: 'https://meet.example.test/room',
    isRecurring: true,
    recurrenceInterval: 'weekly',
    recurrenceEndDate: new Date('2027-01-01T23:59:59.999Z'),
    attendees: [attendee],
  };
  let copiesCreated = 0;
  const updates = [];
  const service = loadWithMocks('../src/services/eventInvitationService.js', {
    '../models/Calendar': { findById: async () => ({ isArchived: archived }) },
    '../models/Event': {
      findOne: (filter) => ({
        select() { return this; },
        lean: async () => {
          const query = filter.attendees?.$elemMatch;
          return query && event.attendees.some((item) => item.inviteToken === query.inviteToken
            && (!query.inviteStatus || (Array.isArray(query.inviteStatus.$in)
              ? query.inviteStatus.$in.includes(item.inviteStatus)
              : item.inviteStatus === query.inviteStatus))
            && (!query.email || item.email === query.email))
            ? event
            : null;
        },
      }),
      updateOne: async (filter, update) => {
        updates.push(update);
        const query = filter.attendees.$elemMatch;
        const target = event.attendees.find((item) => item.inviteToken === query.inviteToken
          && (!query.inviteStatus || item.inviteStatus === query.inviteStatus));
        if (!target) return { modifiedCount: 0 };
        for (const [field, value] of Object.entries(update.$set)) {
          target[field.replace('attendees.$.', '')] = value;
        }
        return { modifiedCount: 1 };
      },
      exists: async () => false,
    },
    './calendarService': {},
    '../config/mail': {},
    './emailDeliveryQueue': {},
    './linkedEventService': {
      ensureLinkedEvent: async () => { copiesCreated += 1; },
    },
  });
  return { service, token, event, attendee, updates, get copiesCreated() { return copiesCreated; } };
}

test('invitation preview returns complete details and the status for its own token', async () => {
  const harness = invitationHarness();
  harness.event.attendees.unshift({
    email: 'another@example.test',
    inviteToken: 'c'.repeat(64),
    inviteStatus: 'accepted',
  });
  const preview = await harness.service.previewInvitation(harness.token);
  assert.equal(preview.title, 'Review');
  assert.equal(preview.description, 'Planning details');
  assert.equal(preview.startsAt.toISOString(), '2026-12-01T10:00:00.000Z');
  assert.equal(preview.endsAt.toISOString(), '2026-12-01T11:00:00.000Z');
  assert.equal(preview.locationUrl, 'https://meet.example.test/room');
  assert.equal(preview.recurrenceInterval, 'weekly');
  assert.equal(preview.recurrenceEndDate.toISOString(), '2027-01-01T23:59:59.999Z');
  assert.equal(preview.status, 'pending');
});

test('guests can accept and decline without creating personal calendar copies', async () => {
  const accepted = invitationHarness();
  assert.deepEqual(await accepted.service.respondInvitation(accepted.token, 'accepted'), { status: 'accepted', linked: false });
  assert.equal(accepted.attendee.inviteStatus, 'accepted');
  assert.equal(accepted.attendee.inviteToken.length, 64);
  assert.equal(accepted.copiesCreated, 0);

  const declined = invitationHarness();
  assert.deepEqual(await declined.service.respondInvitation(declined.token, 'declined'), { status: 'declined', linked: false });
  assert.equal(declined.attendee.inviteStatus, 'declined');
  assert.equal(declined.attendee.inviteToken, null);
  assert.equal(declined.copiesCreated, 0);
});

test('verified matching account accepts and associates an existing guest acceptance', async () => {
  for (const status of ['pending', 'accepted']) {
    const harness = invitationHarness({ status });
    const user = { _id: 'recipient', email: 'FRIEND@example.test', emailVerifiedAt: new Date() };
    assert.deepEqual(await harness.service.respondInvitation(harness.token, 'accepted', user), { status: 'accepted', linked: true });
    assert.equal(harness.attendee.inviteStatus, 'accepted');
    assert.equal(harness.attendee.inviteToken, null);
    assert.equal(harness.copiesCreated, 1);
  }
});

test('unverified or different accounts cannot answer or associate an invitation', async () => {
  for (const user of [
    { _id: 'recipient', email: 'friend@example.test', emailVerifiedAt: null },
    { _id: 'other', email: 'other@example.test', emailVerifiedAt: new Date() },
  ]) {
    const harness = invitationHarness();
    await assert.rejects(
      () => harness.service.respondInvitation(harness.token, 'accepted', user),
      { code: user.emailVerifiedAt ? 'EVENT_INVITATION_ACCOUNT_MISMATCH' : 'EMAIL_NOT_VERIFIED' },
    );
    assert.equal(harness.attendee.inviteStatus, 'pending');
    assert.equal(harness.copiesCreated, 0);
    assert.equal(harness.updates.length, 0);
  }
});

test('linked recurring copies are idempotent and can be removed by source attendee', async () => {
  const records = new Map();
  const removedFilters = [];
  const exceptionCleanupFilters = [];
  const copiedExceptions = [];
  let currentSource;
  const sourceException = {
    originalStartAt: new Date('2026-12-08T10:00:00Z'),
    isCancelled: false,
    overrides: { description: 'Occurrence details', attendees: [{ email: 'someone-else@example.test' }] },
  };
  const service = loadWithMocks('../src/services/linkedEventService.js', {
    '../models/Event': {
      init: async () => {},
      updateOne: async (filter, update, options) => {
        const key = `${filter.linkedSourceEventId}:${filter.linkedAttendeeEmail}`;
        if (update.$setOnInsert) {
          assert.equal(options.upsert, true);
          if (!records.has(key)) records.set(key, { _id: 'linked-copy', ...update.$setOnInsert, ...filter });
          return;
        }
        const record = records.get(key);
        if (record && record.linkedSourceVersion < filter.linkedSourceVersion.$lt) {
          Object.assign(record, update.$set);
        }
      },
      exists: async (filter) => records.has(`${filter.linkedSourceEventId}:${filter.linkedAttendeeEmail}`),
      findOne: () => ({ lean: async () => currentSource }),
      find: (filter) => ({
        select() { return this; },
        lean: async () => filter.linkedSourceEventId
          ? [...records.values()].filter((item) => item.linkedSourceEventId === filter.linkedSourceEventId)
          : [...records.values()],
      }),
      deleteMany: async (filter) => { removedFilters.push(filter); },
    },
    '../models/EventOccurrenceException': {
      find: (filter) => ({ lean: async () => filter.eventId === 'source-event' ? [sourceException] : [] }),
      deleteMany: async (filter) => { exceptionCleanupFilters.push(filter); },
      insertMany: async (exceptions) => { copiedExceptions.push(...exceptions); },
    },
    './personalCalendarService': { ensureMainCalendar: async () => ({ _id: 'personal-calendar' }) },
  });
  const source = {
    _id: 'source-event',
    __v: 1,
    type: 'arrangement',
    title: 'Planning',
    description: 'Series details',
    isRecurring: true,
    recurrenceInterval: 'weekly',
    recurrenceEndDate: new Date('2027-01-01T23:59:59.999Z'),
    startsAt: new Date('2026-12-01T10:00:00Z'),
    endsAt: new Date('2026-12-01T11:00:00Z'),
    status: 'scheduled',
  };
  currentSource = { ...source, __v: 2, title: 'Updated planning' };
  const user = { _id: 'recipient' };
  await service.ensureLinkedEvent(source, 'friend@example.test', user);
  await service.ensureLinkedEvent(source, 'friend@example.test', user);
  assert.equal(records.size, 1);
  assert.equal([...records.values()][0].linkedSourceEventId, source._id);
  assert.equal([...records.values()][0].title, currentSource.title);
  assert.equal([...records.values()][0].linkedSourceVersion, currentSource.__v);
  assert.equal([...records.values()][0].recurrenceInterval, 'weekly');
  assert.deepEqual([...records.values()][0].attendees, [{ email: 'friend@example.test', inviteStatus: 'accepted' }]);
  assert.equal(copiedExceptions.at(-1).overrides.description, 'Occurrence details');
  assert.deepEqual(copiedExceptions.at(-1).overrides.attendees, [{ email: 'friend@example.test', inviteStatus: 'accepted' }]);

  await service.removeLinkedEventCopies(source._id, ['friend@example.test']);
  assert.deepEqual(removedFilters[0], { linkedSourceEventId: source._id, linkedAttendeeEmail: { $in: ['friend@example.test'] } });
  assert.deepEqual(exceptionCleanupFilters.at(-1), { eventId: { $in: ['linked-copy'] } });
});

test('event copies have a unique source and attendee constraint', () => {
  const Event = require('../src/models/Event');
  const linkedIndex = Event.schema.indexes().find(([fields]) => Object.hasOwn(fields, 'linkedSourceEventId'));
  assert.deepEqual(linkedIndex[0], {
    calendarId: 1,
    linkedSourceEventId: 1,
    linkedAttendeeEmail: 1,
  });
  assert.equal(linkedIndex[1].unique, true);
  assert.equal(linkedIndex[1].partialFilterExpression.linkedSourceEventId.$type, 'objectId');
});

test('archived event invitation cannot be previewed or answered', async () => {
  const harness = invitationHarness({ archived: true });
  await assert.rejects(() => harness.service.previewInvitation(harness.token), { code: 'CALENDAR_ARCHIVED' });
  for (const response of ['accepted', 'declined']) {
    await assert.rejects(() => harness.service.respondInvitation(harness.token, response), { code: 'CALENDAR_ARCHIVED' });
  }
  assert.equal(harness.updates.length, 0);
  assert.equal(harness.copiesCreated, 0);
});
