export function formatInvitationDate(value, locale, includeTime = true) {
  return new Intl.DateTimeFormat(locale === 'uk' ? 'uk-UA' : 'en-US', {
    dateStyle: 'medium',
    ...(includeTime ? { timeStyle: 'short' } : {}),
    timeZone: 'UTC',
  }).format(new Date(value));
}
