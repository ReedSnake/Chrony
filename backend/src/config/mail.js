const nodemailer = require('nodemailer');
const config = require('./config');
const AppError = require('../utils/AppError');
const { buildVerificationEmail } = require('./verificationEmail');
const { buildBrandedEmail } = require('./emailTemplate');

function getMailConfiguration() {
  const { mail } = config;
  if (!mail.frontendUrl) {
    throw new AppError('Email delivery is not configured', 503, 'EMAIL_NOT_CONFIGURED');
  }
  if (mail.gmailUser && mail.gmailAppPassword) {
    return {
      provider: 'gmail',
      host: 'smtp.gmail.com',
      auth: { user: mail.gmailUser, pass: mail.gmailAppPassword },
      from: mail.fromEmail || mail.gmailUser,
    };
  }
  if (mail.brevoApiKey && mail.fromEmail) {
    return {
      provider: 'brevo',
      apiKey: mail.brevoApiKey,
      from: mail.fromEmail,
    };
  }
  throw new AppError('Email delivery is not configured', 503, 'EMAIL_NOT_CONFIGURED');
}

function ensureMailConfigured() {
  getMailConfiguration();
}

let transporter;
function getTransporter() {
  const mail = getMailConfiguration();
  if (mail.provider !== 'gmail') {
    throw new AppError('Gmail transport is not configured', 503, 'EMAIL_NOT_CONFIGURED');
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: mail.host,
      port: 587,
      secure: false,
      requireTLS: true,
      auth: mail.auth,
      tls: { minVersion: 'TLSv1.2' },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  return { transporter, from: mail.from };
}

async function deliverMail(to, content) {
  const mail = getMailConfiguration();
  if (mail.provider === 'gmail') {
    const gmail = getTransporter();
    await gmail.transporter.sendMail({ from: gmail.from, to, ...content });
    return;
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': mail.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { email: mail.from },
      to: [{ email: to }],
      subject: content.subject,
      htmlContent: content.html,
      textContent: content.text,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new AppError('Brevo email delivery failed', 502, 'EMAIL_DELIVERY_FAILED');
  }
}

function localizedScopeList(scopes, locale) {
  const labels = {
    en: { 'calendar:read': 'read calendars', 'calendar:write': 'edit calendars', 'calendar:delete': 'delete calendars' },
    uk: { 'calendar:read': 'читання календарів', 'calendar:write': 'редагування календарів', 'calendar:delete': 'видалення календарів' },
  };
  return scopes.map((scope) => labels[locale]?.[scope] || scope).join(', ');
}

function emailLocale(locale) {
  return locale === 'uk' ? 'uk' : 'en';
}

async function sendVerificationEmail(email, token, locale = 'en') {
  const url = new URL('/verify-email', config.mail.frontendUrl);
  // Fragment tokens never reach Nginx access logs or HTTP Referer headers.
  url.hash = `token=${encodeURIComponent(token)}`;
  const content = buildVerificationEmail(url, emailLocale(locale));
  await deliverMail(email, content);
}

async function sendIntegrationPairingEmail(email, { token, integrationName, scopes }, locale = 'en') {
  const url = new URL('/integrations/approve', config.mail.frontendUrl);
  // The browser reads the fragment and sends it only over HTTPS after authentication.
  url.hash = `token=${encodeURIComponent(token)}`;
  const selectedLocale = emailLocale(locale);
  const scopeList = localizedScopeList(scopes, selectedLocale);
  const copy = selectedLocale === 'uk'
    ? {
      subject: `Підтвердьте доступ ${integrationName} до календарів Chronos`,
      heading: 'Запит на доступ до календарів',
      intro: 'Інтеграція запитує дозвіл на доступ до ваших календарів Chronos. Перевірте права перед підтвердженням.',
      details: [{ label: 'Інтеграція', value: integrationName }, { label: 'Запитувані права', value: scopeList }],
      button: 'Переглянути запит',
      expiry: 'Посилання дійсне протягом 30 хвилин.',
      ignore: 'Якщо ви не очікували на цей запит, проігноруйте цей лист.',
    }
    : {
      subject: `Approve ${integrationName} access to your Chronos calendars`,
      heading: 'Calendar access request',
      intro: 'An integration is requesting access to your Chronos calendars. Review the permissions before approving.',
      details: [{ label: 'Integration', value: integrationName }, { label: 'Requested permissions', value: scopeList }],
      button: 'Review request',
      expiry: 'This link is valid for 30 minutes.',
      ignore: 'If you did not expect this request, ignore this email.',
    };
  const content = buildBrandedEmail(url, selectedLocale, copy);
  await deliverMail(email, content);
}

async function sendCalendarInvitationEmail(email, { token, calendarName, role }, locale = 'en') {
  const url = new URL('/calendar-invite', config.mail.frontendUrl);
  url.hash = `token=${encodeURIComponent(token)}`;
  const selectedLocale = emailLocale(locale);
  const roleLabel = selectedLocale === 'uk'
    ? ({ viewer: 'перегляд', editor: 'редагування', admin: 'адміністрування' }[role] || role)
    : role;
  const copy = selectedLocale === 'uk'
    ? {
      subject: `Запрошення до календаря ${calendarName} у Chronos`,
      heading: 'Вас запросили до календаря',
      intro: 'Приєднуйтеся до спільного календаря в Chronos, щоб планувати разом.',
      details: [{ label: 'Календар', value: calendarName }, { label: 'Права доступу', value: roleLabel }],
      button: 'Переглянути запрошення',
      expiry: 'Відкрийте запрошення до завершення строку дії.',
      ignore: 'Якщо ви не очікували на це запрошення, проігноруйте цей лист.',
    }
    : {
      subject: `Invitation to ${calendarName} in Chronos`,
      heading: 'You’re invited to a calendar',
      intro: 'Join a shared calendar in Chronos and start planning together.',
      details: [{ label: 'Calendar', value: calendarName }, { label: 'Access', value: roleLabel }],
      button: 'View invitation',
      expiry: 'Open this invitation before it expires.',
      ignore: 'If you did not expect this invitation, ignore this email.',
    };
  const content = buildBrandedEmail(url, selectedLocale, copy);
  await deliverMail(email, content);
}

async function sendEventInvitationEmail(email, {
  token, title, description, startsAt, endsAt, locationUrl, type, isRecurring,
  recurrenceInterval, recurrenceEndDate,
}, locale = 'en') {
  const uk = emailLocale(locale) === 'uk';
  const url = new URL(`/${uk ? 'uk' : 'en'}/event-invite`, config.mail.frontendUrl);
  url.hash = `token=${encodeURIComponent(token)}`;
  const formatDate = (value, includeTime = true) => new Intl.DateTimeFormat(uk ? 'uk-UA' : 'en-US', {
    dateStyle: 'long', ...(includeTime ? { timeStyle: 'short' } : {}), timeZone: 'UTC',
  }).format(new Date(value));
  const start = formatDate(startsAt, type !== 'holiday');
  const end = endsAt ? formatDate(endsAt) : null;
  const recurrenceLabels = uk
    ? { daily: 'щодня', weekly: 'щотижня', monthly: 'щомісяця', yearly: 'щороку' }
    : { daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly' };
  const parsedMeetingUrl = locationUrl ? new URL(locationUrl) : null;
  const meetingUrl = parsedMeetingUrl && ['https:', 'http:'].includes(parsedMeetingUrl.protocol)
    && !parsedMeetingUrl.username && !parsedMeetingUrl.password
    ? parsedMeetingUrl.toString()
    : null;
  const copy = uk ? {
    subject: 'Запрошення на подію Chronos',
    heading: 'Вас запросили на подію',
    intro: 'Перегляньте деталі події та повідомте, чи зможете долучитися.',
    details: [
      { label: 'Подія', value: title },
      ...(description ? [{ label: 'Опис', value: description }] : []),
      { label: type === 'holiday' ? 'Початкова дата (UTC+0)' : 'Початок (UTC+0)', value: `${start} (UTC+0)` },
      ...(end ? [{ label: 'Завершення (UTC+0)', value: `${end} (UTC+0)` }] : []),
      ...(locationUrl ? [{ label: 'Посилання на зустріч', value: locationUrl, ...(meetingUrl ? { href: meetingUrl } : {}) }] : []),
      ...(isRecurring && recurrenceInterval ? [{ label: 'Повторення', value: recurrenceLabels[recurrenceInterval] || recurrenceInterval }] : []),
      ...(isRecurring && recurrenceEndDate ? [{ label: 'Повторювати до (UTC+0)', value: `${formatDate(recurrenceEndDate, false)} (UTC+0)` }] : []),
    ],
    note: isRecurring ? 'Запрошення стосується всієї серії.' : '',
    button: 'Переглянути запрошення',
    expiry: 'Прийміть або відхиліть запрошення протягом 7 днів.',
    ignore: 'Якщо ви не очікували цього листа, проігноруйте його.',
  } : {
    subject: 'Chronos event invitation',
    heading: 'You’re invited to an event',
    intro: 'Review the event details and let the organizer know whether you can join.',
    details: [
      { label: 'Event', value: title },
      ...(description ? [{ label: 'Description', value: description }] : []),
      { label: type === 'holiday' ? 'First date (UTC+0)' : 'Starts (UTC+0)', value: `${start} (UTC+0)` },
      ...(end ? [{ label: 'Ends (UTC+0)', value: `${end} (UTC+0)` }] : []),
      ...(locationUrl ? [{ label: 'Meeting link', value: locationUrl, ...(meetingUrl ? { href: meetingUrl } : {}) }] : []),
      ...(isRecurring && recurrenceInterval ? [{ label: 'Repeats', value: recurrenceLabels[recurrenceInterval] || recurrenceInterval }] : []),
      ...(isRecurring && recurrenceEndDate ? [{ label: 'Repeats until (UTC+0)', value: `${formatDate(recurrenceEndDate, false)} (UTC+0)` }] : []),
    ],
    note: isRecurring ? 'This invitation covers the entire series.' : '',
    button: 'View invitation',
    expiry: 'Accept or decline within 7 days.',
    ignore: 'If you did not expect this email, ignore it.',
  };
  const content = buildBrandedEmail(url, emailLocale(locale), copy);
  await deliverMail(email, content);
}

module.exports = { sendEventInvitationEmail, ensureMailConfigured, sendVerificationEmail, sendIntegrationPairingEmail, sendCalendarInvitationEmail };
