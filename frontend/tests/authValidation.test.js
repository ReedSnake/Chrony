import { test } from 'vitest';
import assert from 'node:assert/strict';
import { validateAuthForm } from '@/components/auth/authValidation.js';
import uk from '@/i18n/uk.json';
import en from '@/i18n/en.json';
const messagesByLocale = { uk, en };

function missingField(id) {
  return { id, willValidate: true, validity: { valid: false, valueMissing: true },
    focused: false, focus() { this.focused = true; } };
}
function formWith(...elements) {
  return { elements, querySelector: () => null };
}
for (const [locale, expected] of [['uk', 'Оберіть країну.'], ['en', 'Select a country.']]) {
  const messages = messagesByLocale[locale];
  const t = key => messages.authValidation[key.split('.')[1]];
  test(`missing registration country uses localized country message (${locale})`, () => {
    const country = missingField('register-country');
    assert.equal(validateAuthForm(formWith(country), t), expected);
    assert.equal(country.focused, true);
  });
  test(`other missing fields retain required message (${locale})`, () => {
    const email = missingField('register-email');
    const country = missingField('register-country');
    assert.equal(validateAuthForm(formWith(email, country), t), messages.authValidation.required);
    assert.equal(email.focused, true);
    assert.equal(country.focused, false);
  });
}
