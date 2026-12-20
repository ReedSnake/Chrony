import { createPortal } from 'react-dom';
import { TablerIcon } from '../layout/TablerIcon';
import { useLocale } from '../../i18n/LocaleProvider';
import { useFormPopover } from './useFormPopover';

const glyphs = { scheduled: 'clock', canceled: 'x', in_progress: 'clock', done: 'check' };

function StatusGlyph({ status }) {
  return <span className={'chronos-status-glyph status-' + status} aria-hidden="true">
    {glyphs[status] ? <TablerIcon name={glyphs[status]} size={13}/> : <i/>}
  </span>;
}

export function StatusField({ value, onChange, options, disabled, label }) {
  const { t } = useLocale();
  const popup = useFormPopover(disabled, { matchWidth: true });
  const statusLabel = status => t('statuses.' + status);

  function select(status) {
    onChange(status);
    popup.close(true);
  }
  function navigate(event) {
    const items = [...popup.panel.current.querySelectorAll('[role="option"]')];
    const current = items.indexOf(document.activeElement);
    const next = ({
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current - 1 + items.length) % items.length,
      Home: 0, End: items.length - 1,
    })[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  }

  return <>
    <button type="button" ref={popup.trigger} className={'chronos-status-trigger status-' + value}
      disabled={disabled} aria-label={label + ': ' + statusLabel(value)} aria-haspopup="listbox"
      aria-expanded={!!popup.host} aria-controls={popup.host ? popup.id : undefined}
      onClick={() => popup.host ? popup.close() : popup.open()}
      onKeyDown={event => {
        if (!popup.host && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault(); popup.open();
        }
      }}>
      <StatusGlyph status={value}/><span>{statusLabel(value)}</span><TablerIcon name="chevron-down" size={14}/>
    </button>
    {popup.host && createPortal(<div id={popup.id} ref={popup.panel}
      className="chronos-form-popup chronos-status-popup" popover="manual" role="listbox"
      aria-label={label} style={popup.position}
      onClick={event => event.stopPropagation()} onKeyDown={event => { event.stopPropagation(); navigate(event); }}>
      {options.map(status => <button type="button" role="option" key={status}
        className={'chronos-status-option status-' + status} aria-selected={status === value}
        tabIndex={status === value ? 0 : -1} data-popover-focus={status === value ? '' : undefined}
        onClick={() => select(status)}>
        <StatusGlyph status={status}/><span>{statusLabel(status)}</span>
        {status === value && <TablerIcon name="check" size={14}/>}
      </button>)}
    </div>, popup.host)}
  </>;
}
