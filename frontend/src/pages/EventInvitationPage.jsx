import { FlowSurface } from '../components/layout/FlowSurface';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applicationContainer } from '../app/applicationContainer';
import { useAuth } from '../features/auth/AuthContext';
import { useLocale } from '../i18n/LocaleProvider';
import { getLocalizedApiError } from '../i18n/apiErrors';
import { formatInvitationDate } from '../utils/eventInvitation';

export function EventInvitationPage() {
  const { t, locale, localizedPath } = useLocale();
  const auth = useAuth();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [linked, setLinked] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) { setError('EVENT_INVITATION_INVALID'); return undefined; }
    applicationContainer.calendarService.previewEventInvitation(token)
      .then((result) => {
        if (!active) return;
        setEvent(result.event);
        if (result.event.status === 'accepted' || result.event.status === 'declined') setAnswer(result.event.status);
      })
      .catch((err) => { if (active) setError(err.code || 'REQUEST_FAILED'); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (!token || linked || answer !== 'accepted' || auth.status !== 'authenticated') return undefined;
    let active = true;
    setBusy(true);
    applicationContainer.calendarService.associateEventInvitation(token)
      .then((result) => {
        if (!active) return;
        setError('');
        setAnswer(result.status);
        if (result.linked) {
          setLinked(true);
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        }
      })
      .catch((err) => { if (active) setError(err.code || 'REQUEST_FAILED'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [token, linked, answer, auth.status, auth.user?.id, auth.user?.email]);

  async function respond(response) {
    setBusy(true);
    setError('');
    try {
      const result = await applicationContainer.calendarService.respondEventInvitation(token, response);
      setAnswer(result.status);
      setLinked(Boolean(result.linked));
      if (result.linked || response === 'declined') {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
    } catch (err) {
      setError(err.code || 'REQUEST_FAILED');
    } finally {
      setBusy(false);
    }
  }

  const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const recurrence = event?.isRecurring && event.recurrenceInterval
    ? t(`eventInvitations.frequency.${event.recurrenceInterval}`)
    : '';

  return <FlowSurface title={t('eventInvitations.title')} icon={answer === 'accepted' ? 'check' : answer === 'declined' ? 'x' : 'calendar-event'} tone={answer === 'accepted' ? 'success' : ''}>
    {error && <p role="alert">{getLocalizedApiError({ code: error }, t, 'eventInvitations.invalid')}</p>}
    {event ? <>
      <div className="flow-summary">
        <h2>{event.title}</h2>
        <p>{t(`calendarView.type.${event.type}`)}</p>
        {event.description && <p>{event.description}</p>}
        <p>{t('eventInvitations.starts')}: <time dateTime={event.startsAt}>{formatInvitationDate(event.startsAt, locale, event.type !== 'holiday')}</time> (UTC+0)</p>
        {event.endsAt && <p>{t('eventInvitations.ends')}: <time dateTime={event.endsAt}>{formatInvitationDate(event.endsAt, locale)}</time> (UTC+0)</p>}
        {event.locationUrl && <p>{t('eventInvitations.meetingLink')}: <a href={event.locationUrl} target="_blank" rel="noreferrer">{event.locationUrl}</a></p>}
        {event.isRecurring && <>
          <p>{t('eventInvitations.series')}</p>
          {recurrence && <p>{t('eventInvitations.repeats')}: {recurrence}{event.recurrenceEndDate ? `, ${t('eventInvitations.repeatsUntil')} ${formatInvitationDate(event.recurrenceEndDate, locale, false)} (UTC+0)` : ''}</p>}
        </>}
      </div>
      {answer ? <>
        <p role="status">{t(`eventInvitations.${answer}`)}</p>
        {answer === 'accepted' && !linked && <>
          <p>{t('eventInvitations.signInToLink')}</p>
          <div className="button-row">
            <Link className="flow-primary" to={localizedPath('/login')} state={{ returnTo }}>{t('eventInvitations.signIn')}</Link>
            <Link to={localizedPath('/register')} state={{ returnTo }}>{t('eventInvitations.createAccount')}</Link>
          </div>
        </>}
      </> : <div className="button-row">
        <button type="button" className="flow-primary" disabled={busy} onClick={() => void respond('accepted')}>{t('eventInvitations.accept')}</button>
        <button type="button" disabled={busy} onClick={() => void respond('declined')}>{t('eventInvitations.decline')}</button>
      </div>}
    </> : !error && <p role="status">{t('common.loading')}</p>}
  </FlowSurface>;
}
