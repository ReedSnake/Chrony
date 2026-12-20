const assert = require('node:assert/strict');
const test = require('node:test');
const { prepareAutomaticInvitations, deliveryStatus } = require('../src/services/eventInvitationDeliveryModel');

test('only newly saved pending attendees are queued, without resetting existing invitations', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const attendees = [
    { email: 'existing@example.test', inviteStatus: 'pending', invitationSentAt: now, invitationDeliveryStatus: 'sent' },
    { email: 'new@example.test', inviteStatus: 'pending' },
    { email: 'accepted@example.test', inviteStatus: 'accepted' },
  ];
  assert.deepEqual(prepareAutomaticInvitations(attendees, new Set(['existing@example.test']), now), ['new@example.test']);
  assert.equal(attendees[0].invitationDeliveryStatus, 'sent');
  assert.equal(attendees[1].invitationDeliveryStatus, 'queued');
  assert.equal(attendees[1].invitationDeliveryUpdatedAt, now);
  assert.equal(attendees[2].invitationDeliveryStatus, undefined);
});

test('stale deliveries are retryable after an interrupted server queue', () => {
  const date = new Date('2026-12-20T12:00:00Z');
  const attendee = { invitationDeliveryStatus: 'queued', invitationDeliveryUpdatedAt: date };
  assert.equal(deliveryStatus(attendee, +date + 2000), 'queued');
  assert.equal(deliveryStatus(attendee, +date + 6 * 60000), 'failed');
  assert.equal(deliveryStatus({ invitationSentAt: date }), 'sent');
  assert.equal(deliveryStatus({ invitationDeliveryStatus: 'failed' }), 'failed');
});
