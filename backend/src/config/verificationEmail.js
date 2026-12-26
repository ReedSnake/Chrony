const { buildBrandedEmail } = require('./emailTemplate');

const translations = {
  en: {
    subject: 'Confirm your Chrony email',
    heading: 'Confirm your email',
    intro: 'Welcome to Chrony! Confirm your email address to finish setting up your account and start planning your days.',
    button: 'Confirm email',
    expiry: 'This link is valid for 30 minutes.',
    ignore: 'If you did not register, you can safely ignore this email.',
  },
  uk: {
    subject: 'Підтвердьте email у Chrony',
    heading: 'Підтвердьте свою пошту',
    intro: 'Вітаємо в Chrony! Підтвердьте свою електронну адресу, щоб завершити реєстрацію та почати планувати свої дні.',
    button: 'Підтвердити пошту',
    expiry: 'Посилання дійсне протягом 30 хвилин.',
    ignore: 'Якщо ви не реєструвалися, можете просто проігнорувати цей лист.',
  },
};

function buildVerificationEmail(url, locale) {
  return buildBrandedEmail(url, locale, translations[locale === 'uk' ? 'uk' : 'en']);
}

module.exports = { buildVerificationEmail };
