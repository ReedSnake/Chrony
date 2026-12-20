import { createPortal } from 'react-dom';
import { TablerIcon } from '../layout/TablerIcon';
import { useFormPopover } from './useFormPopover';

const safeColor = color => /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#F5BC5A';

export function CalendarField({ value, options, onChange, label, disabled }) {
  const popup = useFormPopover(disabled, { matchWidth: true });
  const selected = options.find(option => option.id === value);

  function navigate(event) {
    const items = [...popup.panel.current.querySelectorAll('[role="option"]')];
    const current = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current - 1 + items.length) % items.length,
      Home: 0, End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  }
  return <>
    <button type="button" className="chronos-calendar-trigger" ref={popup.trigger}
      disabled={disabled || !options.length} aria-label={label + ': ' + (selected?.name || '')}
      aria-haspopup="listbox" aria-expanded={!!popup.host} aria-controls={popup.host ? popup.id : undefined}
      onClick={() => popup.host ? popup.close() : popup.open()}
      onKeyDown={event => {
        if (!disabled && !popup.host && ['ArrowDown','ArrowUp'].includes(event.key)) {
          event.preventDefault(); popup.open();
        }
      }}>
      <span>{selected?.name || label}</span><TablerIcon name="chevron-down" size={14}/>
    </button>
    {popup.host && createPortal(<div className="chronos-form-popup chronos-status-popup chronos-calendar-popup"
      id={popup.id} ref={popup.panel} role="listbox" aria-label={label} popover="manual" style={popup.position}
      onClick={event => event.stopPropagation()} onKeyDown={event => { event.stopPropagation(); navigate(event); }}>
      {options.map(option => <button type="button" role="option" key={option.id}
        className="chronos-status-option chronos-calendar-option" aria-selected={option.id === value}
        tabIndex={option.id === value ? 0 : -1} data-popover-focus={option.id === value ? '' : undefined}
        onClick={() => { onChange(option.id); popup.close(true); }}>
        <span className="chronos-calendar-option-dot" style={{ background: safeColor(option.color) }} aria-hidden="true"/>
        <span>{option.name}</span>{option.id === value && <TablerIcon name="check" size={14}/>}
      </button>)}
    </div>, popup.host)}
  </>;
}
