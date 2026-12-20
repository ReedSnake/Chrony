import { DateField } from './DateField';
import { useLocale } from '../../i18n/LocaleProvider';
import { TablerIcon } from '../layout/TablerIcon';
import { todayKey, parseDay } from './datePickerModel';
import { formatPickerTime } from './timePickerModel';

export function DateTimeField({ value = '', onChange, label, timeFormat = '24h', timeZone, disabled }) {
  const { locale, t } = useLocale();
  const [date = '', time = ''] = value.split('T');
  const today = date === todayKey(timeZone);
  const dateText = today ? t('ui.dashboard.today') : parseDay(date)
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(parseDay(date))
    : t('ui.inline.components.forms.dateField.choose-date-53d4fd');
  const timeText = formatPickerTime(time, timeFormat);

  return <DateField value={date} timeValue={time} timeFormat={timeFormat} timeZone={timeZone}
    onDateTimeChange={(nextDate, nextTime) => onChange(nextDate + 'T' + nextTime)}
    required disabled={disabled} className={'chronos-datetime-trigger' + (today ? ' is-today' : '')}
    aria-label={label + ': ' + dateText + ', ' + timeText}
    displayText={<><span>{dateText}</span><span className="chronos-datetime-trigger-time">{timeText}</span><TablerIcon name="chevron-down" size={13}/></>}/>;
}
