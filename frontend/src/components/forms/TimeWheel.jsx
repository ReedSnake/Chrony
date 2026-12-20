import { useId, useLayoutEffect, useRef } from 'react';
import { useLocale } from '../../i18n/LocaleProvider';
import { timeParts, setPickerHour, setPickerMinute, setPickerPeriod } from './timePickerModel';

function Wheel({ label, options, value, onChange }) {
  const id = useId();
  const list = useRef(null);
  const selected = options.indexOf(value);
  const reportedIndex = useRef(-1);
  const ready = useRef(false);
  const rowHeight = () => list.current?.firstElementChild?.offsetHeight || 32;

  // The parent opens its popover in a layout effect; align after it is visible.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!list.current) return;
      reportedIndex.current = selected;
      list.current.scrollTop = selected * rowHeight();
      ready.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Do not scroll back to the selected option while the user is scrolling.
  useLayoutEffect(() => {
    if (ready.current && reportedIndex.current !== selected && list.current) {
      reportedIndex.current = selected;
      list.current.scrollTop = selected * rowHeight();
    }
  }, [selected]);

  function report(index) {
    const bounded = Math.max(0, Math.min(options.length - 1, index));
    if (reportedIndex.current !== bounded) {
      reportedIndex.current = bounded;
      onChange(options[bounded]);
    }
  }

  function choose(index) {
    const bounded = Math.max(0, Math.min(options.length - 1, index));
    list.current.scrollTop = bounded * rowHeight();
    report(bounded);
  }

  function keyboard(event) {
    const index = ({
      ArrowUp: selected - 1,
      ArrowDown: selected + 1,
      PageUp: selected - 5,
      PageDown: selected + 5,
      Home: 0,
      End: options.length - 1,
    })[event.key];
    if (index === undefined) return;
    event.preventDefault();
    choose(index);
  }

  return <div className="chronos-time-column">
    <span id={id + '-label'} className="chronos-time-label">{label}</span>
    <div className="chronos-time-wheel" ref={list} role="listbox" tabIndex={0}
      aria-labelledby={id + '-label'} aria-activedescendant={id + '-' + selected}
      onScroll={() => { if (ready.current) report(Math.round(list.current.scrollTop / rowHeight())); }}
      onKeyDown={keyboard}>
      {options.map((option, index) => <div key={option} id={id + '-' + index} role="option"
        aria-selected={option === value} onClick={() => { list.current.focus({ preventScroll: true }); choose(index); }}>
        {String(option).padStart(2, '0')}
      </div>)}
    </div>
  </div>;
}

const hours24 = Array.from({ length: 24 }, (_, index) => index);
const hours12 = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 60 }, (_, index) => index);

export function TimeWheel({ value, setValue, timeFormat = '24h' }) {
  const { t } = useLocale();
  const { hour, minute } = timeParts(value);
  const twelve = timeFormat === '12h';
  const tr = key => t('ui.inline.components.forms.dateField.' + key);
  return <div className="chronos-time-picker" role="group" aria-label={tr('time')}>
    <span className="chronos-time-title">{tr('time')}</span>
    <div className="chronos-time-columns">
      <Wheel label={tr('hours')} options={twelve ? hours12 : hours24} value={twelve ? hour % 12 || 12 : hour}
        onChange={next => setValue(current => setPickerHour(current, next, timeFormat))}/>
      <span className="chronos-time-colon" aria-hidden="true">:</span>
      <Wheel label={tr('minutes')} options={minutes} value={minute}
        onChange={next => setValue(current => setPickerMinute(current, next))}/>
    </div>
    {twelve && <div className="chronos-time-period" role="group" aria-label="AM/PM">
      <button type="button" aria-pressed={hour < 12} onClick={() => setValue(current => setPickerPeriod(current, false))}>AM</button>
      <button type="button" aria-pressed={hour >= 12} onClick={() => setValue(current => setPickerPeriod(current, true))}>PM</button>
    </div>}
  </div>;
}
