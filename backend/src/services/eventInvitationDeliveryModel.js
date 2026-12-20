// The queue is in-process. Treat interrupted deliveries as retryable after a grace period.
const DELIVERY_GRACE_MS = 5 * 60 * 1000;

function prepareAutomaticInvitations(attendees, existingEmails = new Set(), now = new Date()) {
  const emails = [];
  for (const attendee of attendees) {
    if (existingEmails.has(attendee.email) || attendee.inviteStatus !== 'pending') continue;
    attendee.invitationDeliveryStatus = 'queued';
    attendee.invitationDeliveryUpdatedAt = now;
    emails.push(attendee.email);
  }
  return emails;
}

function deliveryStatus(attendee, now = Date.now()) {
  const status = attendee.invitationDeliveryStatus;
  if (status === 'queued' || status === 'sending') {
    const updated = new Date(attendee.invitationDeliveryUpdatedAt || 0).getTime();
    return now - updated > DELIVERY_GRACE_MS ? 'failed' : status;
  }
  return status || (attendee.invitationSentAt ? 'sent' : null);
}

module.exports = { prepareAutomaticInvitations, deliveryStatus };
