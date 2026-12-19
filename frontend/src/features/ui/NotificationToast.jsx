import { TablerIcon as Icon } from '../../components/layout/TablerIcon';
import { useLocale } from '../../i18n/LocaleProvider';
import { notificationText } from './notificationText';

export function NotificationToast({ notification, onOpen, onDismiss, timeZone, timeFormat }) {
  const { locale, t } = useLocale();
  if (!notification) return null;
  const text = notificationText(notification, locale, timeZone, t, timeFormat);
  return <aside className="notification-toast" aria-label={t('ui.inline.features.ui.notificationToast.new-notification-368765')}>
    <button className="notification-toast-open" type="button" onClick={()=>onOpen(notification)}>
      <span className="notification-toast-icon"><Icon name={notification.kind === 'system' ? 'clock' : 'bell'} size={21}/></span>
      <span className="notification-toast-content" role="status"><strong>{text.title}</strong><span className="notification-toast-body">{text.body}</span>{text.subtitle&&<span className="notification-toast-body">{text.subtitle}</span>}</span>
    </button>
    <button className="notification-toast-close" type="button" onClick={onDismiss} aria-label={t('ui.inline.features.ui.notificationToast.dismiss-78d1fb')}><Icon name="x" size={17}/></button>
  </aside>;
}
