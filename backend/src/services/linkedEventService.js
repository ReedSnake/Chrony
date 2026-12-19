const Event = require('../models/Event');
const EventOccurrenceException = require('../models/EventOccurrenceException');
const { ensureMainCalendar } = require('./personalCalendarService');
const AppError = require('../utils/AppError');

const COPY_FIELDS = [
  'type', 'title', 'description', 'color', 'isRecurring', 'recurrenceInterval',
  'recurrenceEndDate', 'startsAt', 'endsAt', 'locationUrl', 'status',
  'categories', 'deadline', 'subCategory', 'remindAt', 'date', 'internationalName',
];

function linkedEventValues(sourceEvent, email) {
  const values = Object.fromEntries(COPY_FIELDS.map((field) => [field, sourceEvent[field]]));
  if (email) values.attendees = [{ email, inviteStatus: 'accepted' }];
  return values;
}

function sourceVersion(sourceEvent) {
  return Number.isInteger(sourceEvent.__v) ? sourceEvent.__v : 0;
}

async function ensureLinkedEvent(sourceEvent, email, user) {
  await Event.init();
  const calendar = await ensureMainCalendar(user);
  const filter = {
    calendarId: calendar._id,
    linkedSourceEventId: sourceEvent._id,
    linkedAttendeeEmail: email,
  };
  const update = {
    $setOnInsert: {
      ...linkedEventValues(sourceEvent, email),
      calendarId: calendar._id,
      createdByUserId: user._id,
      linkedSourceEventId: sourceEvent._id,
      linkedAttendeeEmail: email,
      linkedSourceVersion: sourceVersion(sourceEvent),
    },
  };
  try {
    await Event.updateOne(filter, update, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await Event.exists(filter);
    if (!existing) throw error;
  }

  const activeSource = await Event.findOne({
    _id: sourceEvent._id,
    attendees: { $elemMatch: { email, inviteStatus: 'accepted' } },
  }).lean();
  if (!activeSource) {
    await Event.deleteMany(filter);
    throw new AppError('Invitation is invalid or attendee was removed', 400, 'EVENT_INVITATION_INVALID');
  }
  const latestVersion = sourceVersion(activeSource);
  await Event.updateOne({
    ...filter,
    linkedSourceVersion: { $lt: latestVersion },
  }, { $set: { ...linkedEventValues(activeSource, email), linkedSourceVersion: latestVersion } });
  await syncLinkedEventExceptions(sourceEvent._id);
}

async function syncLinkedEventCopies(sourceEvent) {
  const version = sourceVersion(sourceEvent);
  await Event.updateMany(
    {
      linkedSourceEventId: sourceEvent._id,
      $or: [
        { linkedSourceVersion: { $exists: false } },
        { linkedSourceVersion: null },
        { linkedSourceVersion: { $lt: version } },
      ],
    },
    { $set: { ...linkedEventValues(sourceEvent, null), linkedSourceVersion: version } },
  );
  await syncLinkedEventExceptions(sourceEvent._id);
}

async function syncLinkedEventExceptions(sourceEventId) {
  const [sourceExceptions, copies] = await Promise.all([
    EventOccurrenceException.find({ eventId: sourceEventId }).lean(),
    Event.find({ linkedSourceEventId: sourceEventId }).select('_id calendarId linkedAttendeeEmail').lean(),
  ]);
  for (const copy of copies) {
    await EventOccurrenceException.deleteMany({ eventId: copy._id });
    if (!sourceExceptions.length) continue;
    await EventOccurrenceException.insertMany(sourceExceptions.map((exception) => {
      const overrides = exception.overrides?.toObject?.() || { ...(exception.overrides || {}) };
      if (overrides.attendees) {
        overrides.attendees = [{ email: copy.linkedAttendeeEmail, inviteStatus: 'accepted' }];
      }
      return {
        calendarId: copy.calendarId,
        eventId: copy._id,
        originalStartAt: exception.originalStartAt,
        isCancelled: exception.isCancelled,
        overrides,
      };
    }));
  }
}

async function removeLinkedEventCopies(sourceEventId, emails) {
  await removeLinkedCopies({
    linkedSourceEventId: sourceEventId,
    ...(emails ? { linkedAttendeeEmail: { $in: emails } } : {}),
  });
}

async function removeLinkedCopies(filter) {
  const copies = await Event.find(filter).select('_id').lean();
  if (!copies.length) return;
  await Event.deleteMany(filter);
  await EventOccurrenceException.deleteMany({ eventId: { $in: copies.map((copy) => copy._id) } });
}

async function removeLinkedCopiesForSources(sourceEventIds) {
  if (!sourceEventIds.length) return;
  await removeLinkedCopies({ linkedSourceEventId: { $in: sourceEventIds } });
}

module.exports = {
  ensureLinkedEvent,
  syncLinkedEventCopies,
  syncLinkedEventExceptions,
  removeLinkedEventCopies,
  removeLinkedCopiesForSources,
};
