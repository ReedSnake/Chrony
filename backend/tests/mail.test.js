const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const Module = require('node:module');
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

test('event invitation emails render UTC regardless of calendar or recipient preferences', async () => {
  let message;
  const mail = loadWithMocks('../src/config/mail.js', {
    nodemailer: {
      createTransport: () => ({ sendMail: async (value) => { message = value; } }),
    },
    './config': {
      mail: {
        gmailUser: 'sender@example.test',
        gmailAppPassword: 'test-password',
        frontendUrl: 'https://chronos.example.test',
      },
    },
  });
  await mail.sendEventInvitationEmail('recipient@example.test', {
    token: 'invitation-token',
    title: 'Team sync',
    startsAt: '2026-12-01T10:00:00Z',
    type: 'arrangement',
    isRecurring: false,
  });
  assert.match(message.text, /December 1, 2026 at 10:00 AM \(UTC\+0\)/);
});

test('verification emails include the branded HTML, copyable link and plain text in both languages', async () => {
  let message;
  const mail = loadWithMocks('../src/config/mail.js', {
    nodemailer: { createTransport: () => ({ sendMail: async (value) => { message = value; } }) },
    './config': { mail: { gmailUser: 'sender@example.test', gmailAppPassword: 'test-password', frontendUrl: 'https://chronos.example.test' } },
  });
  const token = 'ab'.repeat(32);
  const link = `https://chronos.example.test/verify-email#token=${token}`;
  for (const [locale, subject, button, expiry] of [
    ['en', 'Confirm your Chronos email', 'Confirm email', '30 minutes'],
    ['uk', 'Підтвердьте email у Chronos', 'Підтвердити пошту', '30 хвилин'],
  ]) {
    await mail.sendVerificationEmail('recipient@example.test', token, locale);
    assert.equal(message.from, 'sender@example.test');
    assert.equal(message.subject, subject);
    assert.ok(message.text.includes(link));
    assert.ok(message.text.includes(expiry));
    assert.ok(message.html.includes(`lang="${locale}"`));
    assert.ok(message.html.includes(button));
    assert.ok(message.html.includes(`href="${link}"`));
    assert.ok(message.html.includes(`>${link}</a>`));
    assert.ok(message.html.includes(expiry));
    assertExternalLogo(message);
    assert.ok(!message.html.includes('?token='));
  }
});

function captureMail(mailConfig = {
  gmailUser: 'sender@example.test',
  gmailAppPassword: 'test-password',
  frontendUrl: 'https://chronos.example.test',
}) {
  const messages = [];
  let transportOptions;
  const mail = loadWithMocks('../src/config/mail.js', {
    nodemailer: {
      createTransport: (options) => {
        transportOptions = options;
        return { sendMail: async (value) => { messages.push(value); } };
      },
    },
    './config': { mail: mailConfig },
  });
  return { mail, messages, get transportOptions() { return transportOptions; } };
}

test('Gmail is preferred when both providers are configured and uses STARTTLS', async () => {
  const fixture = captureMail({
    gmailUser: 'gmail-login@example.test',
    gmailAppPassword: 'gmail-app-password',
    brevoApiKey: 'brevo-api-key',
    fromEmail: 'notifications@example.test',
    frontendUrl: 'https://chronos.example.test',
  });
  await fixture.mail.sendVerificationEmail('recipient@example.test', 'verification-token');
  assert.equal(fixture.transportOptions.host, 'smtp.gmail.com');
  assert.equal(fixture.transportOptions.port, 587);
  assert.equal(fixture.transportOptions.secure, false);
  assert.equal(fixture.transportOptions.requireTLS, true);
  assert.deepEqual(fixture.transportOptions.auth, { user: 'gmail-login@example.test', pass: 'gmail-app-password' });
  assert.equal(fixture.messages[0].from, 'notifications@example.test');
  assert.equal(fixture.messages[0].to, 'recipient@example.test');
  assert.equal(fixture.messages[0].subject, 'Confirm your Chronos email');
  assert.ok(fixture.messages[0].text.includes('/verify-email#token=verification-token'));
});

test('Brevo is selected when Gmail is incomplete and a sender address is configured', async () => {
  const fixture = captureMail({
    gmailUser: 'incomplete-gmail@example.test',
    brevoApiKey: 'brevo-api-key',
    fromEmail: 'notifications@example.test',
    frontendUrl: 'https://chronos.example.test',
  });
  let request;
  const originalFetch = global.fetch;
  global.fetch = async (...args) => {
    request = args;
    return { ok: true, status: 201 };
  };
  try {
    await fixture.mail.sendCalendarInvitationEmail('recipient@example.test', {
      token: 'calendar-token', calendarName: 'Team', role: 'editor',
    });
  } finally {
    global.fetch = originalFetch;
  }
  assert.equal(request[0], 'https://api.brevo.com/v3/smtp/email');
  assert.equal(request[1].method, 'POST');
  assert.equal(request[1].headers['api-key'], 'brevo-api-key');
  assert.equal(request[1].headers['content-type'], 'application/json');
  const payload = JSON.parse(request[1].body);
  assert.deepEqual(payload.sender, { email: 'notifications@example.test' });
  assert.deepEqual(payload.to, [{ email: 'recipient@example.test' }]);
  assert.equal(payload.subject, 'Invitation to Team in Chronos');
  assert.match(payload.htmlContent, /calendar-invite#token=calendar-token/);
  assert.match(payload.textContent, /calendar-invite#token=calendar-token/);
  assert.equal(request[1].signal.aborted, false);
});

test('email configuration errors when neither provider is fully configured', () => {
  for (const mailConfig of [
    { frontendUrl: 'https://chronos.example.test' },
    {
      gmailUser: 'gmail-login@example.test',
      fromEmail: 'notifications@example.test',
      frontendUrl: 'https://chronos.example.test',
    },
    {
      brevoApiKey: 'brevo-api-key',
      frontendUrl: 'https://chronos.example.test',
    },
    {
      gmailUser: 'gmail-login@example.test',
      gmailAppPassword: 'gmail-app-password',
    },
  ]) {
    const { mail } = captureMail(mailConfig);
    assert.throws(() => mail.ensureMailConfigured(), { code: 'EMAIL_NOT_CONFIGURED' });
  }
});

test('a Gmail delivery failure is surfaced without retrying through Brevo', async () => {
  const deliveryError = new Error('Gmail delivery failed');
  let transportCreations = 0;
  const mail = loadWithMocks('../src/config/mail.js', {
    nodemailer: {
      createTransport: () => {
        transportCreations += 1;
        return { sendMail: async () => { throw deliveryError; } };
      },
    },
    './config': {
      mail: {
        gmailUser: 'gmail-login@example.test',
        gmailAppPassword: 'gmail-app-password',
        brevoApiKey: 'brevo-api-key',
        fromEmail: 'notifications@example.test',
        frontendUrl: 'https://chronos.example.test',
      },
    },
  });
  await assert.rejects(
    mail.sendVerificationEmail('recipient@example.test', 'verification-token'),
    deliveryError,
  );
  assert.equal(transportCreations, 1);
});

test('Brevo API delivery errors are surfaced without exposing the response body', async () => {
  const fixture = captureMail({
    brevoApiKey: 'brevo-api-key',
    fromEmail: 'notifications@example.test',
    frontendUrl: 'https://chronos.example.test',
  });
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 401, text: async () => 'sensitive response' });
  try {
    await assert.rejects(
      fixture.mail.sendVerificationEmail('recipient@example.test', 'verification-token'),
      { code: 'EMAIL_DELIVERY_FAILED', statusCode: 502, message: 'Brevo email delivery failed' },
    );
  } finally {
    global.fetch = originalFetch;
  }
});

function assertExternalLogo(message) {
  assert.equal(message.attachments, undefined);
  assert.doesNotMatch(message.html, /cid:|data:image/);
  const sources = [...message.html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(sources, ['https://chronos.example.test/chronos-logo.png']);
  const logoUrl = new URL(sources[0]);
  assert.equal(logoUrl.search, '');
  assert.equal(logoUrl.hash, '');
}

function assertBranded(message, locale, route, token, button, expiry) {
  const link = `https://chronos.example.test${route}#token=${encodeURIComponent(token)}`;
  assert.equal(message.to, 'recipient@example.test');
  assert.ok(message.text.includes(link));
  assert.ok(message.text.includes(expiry));
  assert.ok(message.html.includes(`lang="${locale}"`));
  assert.ok(message.html.includes(button));
  assert.ok(message.html.includes(`>${link}</a>`));
  assert.equal(message.html.split(`href="${link}"`).length - 1, 2);
  assert.ok(message.html.includes(expiry));
  assertExternalLogo(message);
  assert.ok(!message.html.includes('?token='));
}

for (const locale of ['en', 'uk']) {
  const uk = locale === 'uk';
  test(`event invitation uses the branded template in ${locale}`, async () => {
    const { mail, messages } = captureMail();
    const token = 'event+token&';
    await mail.sendEventInvitationEmail('recipient@example.test', {
      token, title: '<img src=x onerror=alert(1)> & Team', description: '<script>alert(1)</script> & details',
      startsAt: '2026-12-01T10:00:00Z', endsAt: '2026-12-01T11:00:00Z',
      locationUrl: 'https://meet.example.test/room?a=1&b=2',
      type: 'arrangement', isRecurring: true, recurrenceInterval: 'weekly',
      recurrenceEndDate: '2027-01-01T23:59:59.999Z',
    }, locale);
    const [message] = messages;
    assertBranded(message, locale, `/${locale}/event-invite`, token,
      uk ? 'Переглянути запрошення' : 'View invitation', uk ? '7 днів' : '7 days');
    assert.ok(message.text.includes('<img src=x onerror=alert(1)> & Team'));
    assert.ok(message.text.includes('<script>alert(1)</script> & details'));
    const formattedEnd = new Intl.DateTimeFormat(uk ? 'uk-UA' : 'en-US', {
      dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC',
    }).format(new Date('2026-12-01T11:00:00Z'));
    assert.ok(message.text.includes(`${formattedEnd} (UTC+0)`));
    assert.ok(message.text.includes('https://meet.example.test/room?a=1&b=2'));
    assert.ok(message.html.includes('href="https://meet.example.test/room?a=1&amp;b=2"'));
    assert.ok(message.html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; details'));
    assert.ok(message.html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; Team'));
    assert.ok(!message.html.includes('<img src=x'));
    assert.ok(!message.html.includes('<script>alert(1)</script>'));
    assert.ok(message.html.includes(uk ? 'всієї серії' : 'entire series'));
    assert.ok(message.html.includes('(UTC+0)'));
    assert.ok(message.text.includes(uk ? 'щотижня' : 'weekly'));
    assert.ok(message.text.includes(uk ? '1 січня 2027 р.' : 'January 1, 2027'));
  });
  test(`calendar invitation uses the branded template in ${locale}`, async () => {
    const { mail, messages } = captureMail();
    await mail.sendCalendarInvitationEmail('recipient@example.test', {
      token: 'calendar-token', calendarName: '<Team & family>', role: 'editor',
    }, locale);
    const [message] = messages;
    assertBranded(message, locale, '/calendar-invite', 'calendar-token',
      uk ? 'Переглянути запрошення' : 'View invitation', uk ? 'до завершення строку дії' : 'before it expires');
    assert.ok(message.html.includes('&lt;Team &amp; family&gt;'));
    assert.ok(message.html.includes(uk ? 'редагування' : 'editor'));
    assert.ok(!message.html.includes('7 days'));
  });
  test(`integration request uses the branded template in ${locale}`, async () => {
    const { mail, messages } = captureMail();
    await mail.sendIntegrationPairingEmail('recipient@example.test', {
      token: 'integration-token', integrationName: '<Calendar Bot>', scopes: ['calendar:read', 'calendar:write'],
    }, locale);
    const [message] = messages;
    assertBranded(message, locale, '/integrations/approve', 'integration-token',
      uk ? 'Переглянути запит' : 'Review request', uk ? '30 хвилин' : '30 minutes');
    assert.ok(message.html.includes('&lt;Calendar Bot&gt;'));
    assert.ok(message.html.includes(uk ? 'читання календарів, редагування календарів' : 'read calendars, edit calendars'));
  });
}

test('non-recurring holiday invitation shows a date without a time or recurrence note', async () => {
  const { mail, messages } = captureMail();
  await mail.sendEventInvitationEmail('recipient@example.test', {
    token: 'holiday-token', title: 'Holiday', startsAt: '2026-12-01T00:00:00Z',
    type: 'holiday', isRecurring: false,
  });
  assert.match(messages[0].text, /First date \(UTC\+0\): December 1, 2026 \(UTC\+0\)/);
  assert.doesNotMatch(messages[0].text, /12:00 AM|entire series/);
});


test('HTTP development emails keep the text brand and confirmation link without loading an insecure image', async () => {
  let message;
  const mail = loadWithMocks('../src/config/mail.js', {
    nodemailer: { createTransport: () => ({ sendMail: async (value) => { message = value; } }) },
    './config': { mail: { gmailUser: 'sender@example.test', gmailAppPassword: 'test-password', frontendUrl: 'http://localhost:5173' } },
  });
  await mail.sendVerificationEmail('recipient@example.test', 'test-token', 'en');
  assert.equal(message.attachments, undefined);
  assert.doesNotMatch(message.html, /<img\b|cid:|data:image/);
  assert.match(message.html, />Chronos<\/span>/);
  assert.ok(message.html.includes('http://localhost:5173/verify-email#token=test-token'));
});
