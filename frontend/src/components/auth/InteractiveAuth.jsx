import { useState } from 'react';
import { TablerIcon } from '../layout/TablerIcon';
import { RabbitPlayground } from './RabbitPlayground';
import { useLocale } from '../../i18n/LocaleProvider';
import '../../styles/interactive-auth.css';

export function InteractiveAuth({ title, children, variant = 'login' }) {
  const [visible, setVisible] = useState(false);

  return (
    <section className={'interactive-auth' + (variant === 'register' ? ' register-auth' : '')}>
      <RabbitPlayground turnedAway={visible} />
      <h1>{title}</h1>
      {children({ visible, setVisible })}
    </section>
  );
}

export function PasswordField({ visible, setVisible, ...props }) {
  const { t } = useLocale();
  const label = t(visible
    ? 'ui.inline.components.auth.interactiveAuth.hidePassword'
    : 'ui.inline.components.auth.interactiveAuth.showPassword');

  return (
    <div className="auth-password">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-toggle"
        aria-label={label}
        aria-pressed={visible}
        onClick={() => setVisible((prev) => !prev)}
      >
        <TablerIcon name={visible ? 'eye-off' : 'eye'} size={20} />
      </button>
    </div>
  );
}