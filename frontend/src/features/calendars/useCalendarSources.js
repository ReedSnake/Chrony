import { useEffect, useState } from 'react';
import { getLocalizedApiError } from '../../i18n/apiErrors';
import { useCalendarMetadata } from './useCalendarMetadata';

export function useCalendarSources({
  accessReady,
  status,
  calendarId,
  calendarService,
  initialCalendar,
  initialCalendars,
  t,
}) {
  const [calendars, setCalendars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listReady,setListReady]=useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessReady) {
      if (status !== 'loading') setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setListReady(false);
    const request = initialCalendars ? Promise.resolve({ calendars: initialCalendars }) : calendarService.list();
    request
      .then((result) => { if (active) {setCalendars(result.calendars || []);setListReady(true);} })
      .catch((err) => { if (active) setError(getLocalizedApiError(err, t, 'calendarView.loadError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessReady, calendarService, initialCalendars, status, t]);

  const { calendar, calendarLoading, retryCalendar } = useCalendarMetadata({
    accessReady,
    status,
    calendarId,
    calendarService,
    initialCalendar,
    setError,
    t,
  });

  return {
    calendars,
    listReady,
    calendar,
    loading,
    calendarLoading,
    retryCalendar,
    error,
    setError,
  };
}
