const pad = value => String(value).padStart(2, '0');

export function timeParts(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return { hour: 0, minute: 0 };
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export function timeKey(hour, minute) {
  return pad(hour) + ':' + pad(minute);
}

export function formatPickerTime(value, timeFormat = '24h') {
  const { hour, minute } = timeParts(value);
  return timeFormat === '12h'
    ? (hour % 12 || 12) + ':' + pad(minute) + (hour >= 12 ? ' PM' : ' AM')
    : timeKey(hour, minute);
}

export function setPickerHour(value, hour, timeFormat = '24h') {
  const current = timeParts(value);
  return timeKey(timeFormat === '12h' ? hour % 12 + (current.hour >= 12 ? 12 : 0) : hour, current.minute);
}

export function setPickerMinute(value, minute) {
  return timeKey(timeParts(value).hour, minute);
}

export function setPickerPeriod(value, afternoon) {
  const { hour, minute } = timeParts(value);
  return timeKey(hour % 12 + (afternoon ? 12 : 0), minute);
}
