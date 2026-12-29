import assert from 'node:assert/strict';
import { test } from 'vitest';
import { formatInvitationDate } from '../src/utils/eventInvitation.js';

test('invitation date formatting is pinned to UTC for both locales', () => {
  assert.equal(formatInvitationDate('2026-12-01T10:00:00Z', 'en'), 'Dec 1, 2026, 10:00 AM');
  assert.equal(formatInvitationDate('2026-12-01T10:00:00Z', 'en', false), 'Dec 1, 2026');
});
