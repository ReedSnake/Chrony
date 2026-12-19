const AppError = require('./AppError');

// A hidden national-holiday calendar is a per-user preference, not a global archive.
// Metadata and management access intentionally do not use this guard.
function assertCalendarActive(calendar, holidayHidden = false) {
  if (!calendar) throw new AppError('Calendar not found', 404, 'CALENDAR_NOT_FOUND');
  if (calendar.isHolidayCalendar ? holidayHidden : calendar.isArchived) {
    throw new AppError('Restore the archived calendar before accessing its events', 409, 'CALENDAR_ARCHIVED');
  }
}

module.exports = assertCalendarActive;
