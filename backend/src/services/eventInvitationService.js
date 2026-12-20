const { randomBytes, createHash } = require('node:crypto');
const Event = require('../models/Event');
const Calendar = require('../models/Calendar');
const assertCalendarActive = require('../utils/assertCalendarActive');
const AppError = require('../utils/AppError');
const { getUserCalendarAccess } = require('./calendarService');
const { ensureMailConfigured, sendEventInvitationEmail } = require('../config/mail');
const { enqueueEmailDelivery } = require('./emailDeliveryQueue');
const { ensureLinkedEvent } = require('./linkedEventService');
const logger = require('../config/logger');

const EXPIRY = 7 * 86400000;
const COOLDOWN = 60000;
const buckets = new Map();
function reserve(userId) {
  const now = Date.now();
  if (buckets.size >= 5000) for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
  const key = String(userId);
  const existing = buckets.get(key);
  const value = existing?.until > now ? existing : { count: 0, until: now + 15 * 60000 };
  if (value.count >= 50 || (!existing && buckets.size >= 5000)) throw new AppError('Too many invitations', 429, 'RATE_LIMITED');
  value.count += 1;
  buckets.set(key, value);
}
function hash(token) { return createHash('sha256').update(token).digest('hex'); }
function invalid() { return new AppError('Invitation is invalid, expired or already answered', 400, 'EVENT_INVITATION_INVALID'); }
function tokenHash(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw invalid();
  return hash(token);
}
function recipientEmail(value) {
  if (typeof value !== 'string') throw new AppError('Invalid email', 400, 'VALIDATION_ERROR');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Invalid email', 400, 'VALIDATION_ERROR');
  return email;
}

async function sendInvitation(userId, calendarId, eventId, recipient, locale, { automatic = false } = {}) {
  const { calendar, role } = await getUserCalendarAccess(userId, calendarId, 'editor');
  assertCalendarActive(calendar);
  const existingEvent = await Event.findOne({ _id: eventId, calendarId }).select('createdByUserId');
  if (!existingEvent) throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  if (role === 'editor' && String(existingEvent.createdByUserId) !== String(userId)) {
    throw new AppError('Editors can only modify events they created', 403, 'EVENT_EDIT_FORBIDDEN');
  }
  const email = recipientEmail(recipient);
  ensureMailConfigured();
  reserve(userId);
  const now = new Date();
  const token = randomBytes(32).toString('hex');
  const digest = hash(token);
  const expiresAt = new Date(now.getTime() + EXPIRY);
  const event = await Event.findOneAndUpdate({ _id: eventId, calendarId, attendees: { $elemMatch: {
    email, inviteStatus: 'pending', ...(automatic ? { invitationDeliveryStatus: 'queued' } : {}), $or: [{ lastInviteAttemptAt: null }, { lastInviteAttemptAt: { $lte: new Date(now.getTime() - COOLDOWN) } }],
  } } }, { $set: { 'attendees.$.inviteToken': digest, 'attendees.$.expiresAt': expiresAt,
    'attendees.$.lastInviteAttemptAt': now, 'attendees.$.invitationSentAt': null,
    'attendees.$.invitationDeliveryStatus': 'sending', 'attendees.$.invitationDeliveryUpdatedAt': now }, $inc: { __v: 1 } }, { new: true });
  if (!event) throw new AppError('Event attendee is missing, already answered or recently invited', 409, 'EVENT_INVITATION_NOT_SENDABLE');
  const current = { _id: eventId, calendarId, attendees: { $elemMatch: { email, inviteToken: digest, inviteStatus: 'pending' } } };
  try {
    await enqueueEmailDelivery(async () => {
      if (!await Event.exists(current)) throw invalid();
      assertCalendarActive(await Calendar.findById(calendarId));
      await sendEventInvitationEmail(email, {
        token,
        title: event.title,
        description: event.description,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        locationUrl: event.locationUrl,
        type: event.type,
        isRecurring: event.isRecurring,
        recurrenceInterval: event.recurrenceInterval,
        recurrenceEndDate: event.recurrenceEndDate,
      }, locale);
    });
  } catch {
    await Event.updateOne(current, { $set: { 'attendees.$.inviteToken': null, 'attendees.$.expiresAt': null,
      'attendees.$.invitationDeliveryStatus': 'failed', 'attendees.$.invitationDeliveryUpdatedAt': new Date() }, $inc: { __v: 1 } });
    throw new AppError('Unable to deliver event invitation', 503, 'EMAIL_DELIVERY_FAILED');
  }
  await Event.updateOne(current, { $set: { 'attendees.$.invitationSentAt': new Date(),
    'attendees.$.invitationDeliveryStatus': 'sent', 'attendees.$.invitationDeliveryUpdatedAt': new Date() }, $inc: { __v: 1 } });
  return { messageCode: 'EVENT_INVITATION_SENT' };
}

// Use the existing per-user rate limit, cooldown, permission checks and SMTP queue.
function queueAutomaticInvitations(userId, calendarId, eventId, emails, locale) {
  return Promise.all(emails.map(async email => {
    try {
      await sendInvitation(userId, calendarId, eventId, email, locale, { automatic: true });
    } catch (error) {
      // Pre-delivery failures (permission, SMTP config, rate limit) leave the record queued.
      // Update only still-queued recipients so a simultaneous manual send is never overwritten.
      try {
        await Event.updateOne({ _id: eventId, calendarId, attendees: { $elemMatch: {
          email, inviteStatus: 'pending', invitationDeliveryStatus: 'queued',
        } } }, { $set: { 'attendees.$.invitationDeliveryStatus': 'failed',
          'attendees.$.invitationDeliveryUpdatedAt': new Date() }, $inc: { __v: 1 } });
      } catch (updateError) {
        logger.warn({ code: updateError?.code, eventId: String(eventId) }, 'Unable to record automatic event invitation failure');
      }
      logger.warn({ code: error?.code, eventId: String(eventId) }, 'Automatic event invitation failed');
    }
  }));
}

function activeFilter(digest) {
  return { attendees: { $elemMatch: { inviteToken: digest, inviteStatus: { $in: ['pending', 'accepted'] }, expiresAt: { $gt: new Date() } } } };
}
async function previewInvitation(token) {
  const digest = tokenHash(token);
  const event = await Event.findOne(activeFilter(digest)).select('calendarId title description type startsAt endsAt locationUrl isRecurring recurrenceInterval recurrenceEndDate +attendees.inviteToken attendees.inviteStatus').lean();
  if (!event) throw invalid();
  assertCalendarActive(await Calendar.findById(event.calendarId));
  const attendee = event.attendees.find((item) => item.inviteToken === digest);
  if (!attendee) throw invalid();
  return {
    title: event.title,
    description: event.description || '',
    type: event.type,
    startsAt: event.startsAt,
    endsAt: event.endsAt || null,
    locationUrl: event.locationUrl || null,
    isRecurring: event.isRecurring,
    recurrenceInterval: event.recurrenceInterval || null,
    recurrenceEndDate: event.recurrenceEndDate || null,
    status: attendee.inviteStatus,
  };
}
function assertRecipient(user, invitedEmail) {
  if (!user.emailVerifiedAt) {
    throw new AppError('Verify your email before responding to an event invitation', 403, 'EMAIL_NOT_VERIFIED');
  }
  if (typeof user.email !== 'string' || user.email.trim().toLowerCase() !== invitedEmail) {
    throw new AppError('This invitation belongs to a different email address', 403, 'EVENT_INVITATION_ACCOUNT_MISMATCH');
  }
}
async function respondInvitation(token, response, user = null) {
  if (!['accepted', 'declined'].includes(response)) throw new AppError('Invalid invitation response', 400, 'VALIDATION_ERROR');
  const digest = tokenHash(token);
  const filter = { attendees: { $elemMatch: {
    inviteToken: digest,
    inviteStatus: { $in: ['pending', 'accepted'] },
    expiresAt: { $gt: new Date() },
  } } };
  const event = await Event.findOne(filter).select('+attendees.inviteToken').lean();
  if (!event) throw invalid();
  assertCalendarActive(await Calendar.findById(event.calendarId));
  const attendee = event.attendees.find((item) => item.inviteToken === digest);
  if (!attendee) throw invalid();
  const email = attendee.email.trim().toLowerCase();
  if (user) assertRecipient(user, email);

  if (response === 'declined') {
    if (attendee.inviteStatus !== 'pending') throw invalid();
    const result = await Event.updateOne({
      _id: event._id,
      attendees: { $elemMatch: { inviteToken: digest, inviteStatus: 'pending', expiresAt: { $gt: new Date() } } },
    }, { $set: {
      'attendees.$.inviteStatus': 'declined',
      'attendees.$.inviteToken': null,
      'attendees.$.expiresAt': null,
    }, $inc: { __v: 1 } });
    if (!result.modifiedCount) throw invalid();
    return { status: response, linked: false };
  }

  if (attendee.inviteStatus === 'pending') {
    const result = await Event.updateOne({
      _id: event._id,
      attendees: { $elemMatch: { inviteToken: digest, inviteStatus: 'pending', expiresAt: { $gt: new Date() } } },
    }, { $set: { 'attendees.$.inviteStatus': 'accepted' }, $inc: { __v: 1 } });
    if (!result.modifiedCount) {
      const alreadyAccepted = await Event.exists({
        _id: event._id,
        attendees: { $elemMatch: { inviteToken: digest, inviteStatus: 'accepted', expiresAt: { $gt: new Date() } } },
      });
      if (!alreadyAccepted) throw invalid();
    }
  }

  if (user) {
    const acceptedEvent = await Event.findOne({
      _id: event._id,
      attendees: { $elemMatch: { email, inviteToken: digest, inviteStatus: 'accepted', expiresAt: { $gt: new Date() } } },
    }).select('+attendees.inviteToken').lean();
    if (!acceptedEvent) throw invalid();
    await ensureLinkedEvent(acceptedEvent, email, user);
    await Event.updateOne({
      _id: event._id,
      attendees: { $elemMatch: { email, inviteToken: digest, inviteStatus: 'accepted' } },
    }, { $set: { 'attendees.$.inviteToken': null, 'attendees.$.expiresAt': null }, $inc: { __v: 1 } });
  }
  return { status: response, linked: Boolean(user) };
}
module.exports = { sendInvitation, queueAutomaticInvitations, previewInvitation, respondInvitation };
