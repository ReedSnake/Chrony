import { useState } from 'react';
import { createPortal } from 'react-dom';
import { TablerIcon } from '../layout/TablerIcon';
import { useLocale } from '../../i18n/LocaleProvider';
import { clamp, hexToHsv, hsvToHex, normalizeHex } from './colorPickerModel';
import { useFormPopover } from './useFormPopover';

export function ColorField({ value, onChange, disabled, label }) {
  const { t } = useLocale();
  const currentColor = normalizeHex(value) || '#F5BC5A';
  const [hsv, setHsv] = useState(() => hexToHsv(currentColor));
  const [hex, setHex] = useState(currentColor);
  const popup = useFormPopover(disabled);
  const selected = hsvToHex(hsv);
  const tr = key => t('ui.inline.components.forms.colorField.' + key);

  function open() {
    if (popup.host) { popup.close(); return; }
    setHex(currentColor);
    setHsv(hexToHsv(currentColor));
    popup.open();
  }
  function update(next) {
    setHsv(next);
    setHex(hsvToHex(next));
  }
  function editHex(raw) {
    setHex(raw);
    const next = normalizeHex(raw);
    if (next) {
      const color = hexToHsv(next);
      setHsv(color.s === 0 ? { ...color, h: hsv.h } : color);
    }
  }
  function pickArea(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    update({ ...hsv, s: clamp((event.clientX - bounds.left) / bounds.width), v: 1 - clamp((event.clientY - bounds.top) / bounds.height) });
  }
  function areaKeyboard(event) {
    const step = event.shiftKey ? 0.1 : 0.02;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowDown: [0, -step], ArrowUp: [0, step] }[event.key];
    if (!delta) return;
    event.preventDefault();
    update({ ...hsv, s: clamp(hsv.s + delta[0]), v: clamp(hsv.v + delta[1]) });
  }
  function apply() {
    const valid = normalizeHex(hex);
    if (!valid) return;
    onChange(valid);
    popup.close(true);
  }

  return <>
    <button className="chronos-custom-color-trigger" type="button" ref={popup.trigger}
      disabled={disabled} aria-label={tr('custom-color') + ': ' + currentColor} title={tr('custom-color')}
      aria-haspopup="dialog" aria-expanded={!!popup.host} aria-controls={popup.host ? popup.id : undefined}
      onClick={open}>
      <span style={{ background: currentColor }} aria-hidden="true"/>
    </button>
    {popup.host && createPortal(<div ref={popup.panel} id={popup.id}
      className="chronos-form-popup chronos-color-popup" popover="manual" role="dialog" aria-label={label}
      style={popup.position} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <header className="chronos-color-heading"><strong>{label}</strong><span style={{ background: selected }} aria-hidden="true"/></header>
      <div className="chronos-color-plane" role="group" tabIndex={0} aria-label={tr('color-area')}
        data-popover-focus=""
        style={{ '--picker-hue': 'hsl(' + hsv.h + ' 100% 50%)', '--picker-color': selected }}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          pickArea(event);
        }}
        onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pickArea(event); }}
        onKeyDown={areaKeyboard}>
        <span className="chronos-color-marker" style={{ left: (hsv.s * 100) + '%', top: ((1 - hsv.v) * 100) + '%' }} aria-hidden="true"/>
      </div>
      <input className="chronos-color-hue" type="range" min="0" max="359" step="1" value={Math.min(359, Math.round(hsv.h))}
        style={{ '--picker-hue': 'hsl(' + hsv.h + ' 100% 50%)' }}
        aria-label={tr('hue')} onChange={event => update({ ...hsv, h: Number(event.target.value) })}/>
      <div className="chronos-color-footer">
        <label className="chronos-color-hex-label"><span>HEX</span><input type="text" value={hex} aria-label="HEX" spellCheck={false} autoComplete="off"
          maxLength={7} aria-invalid={!normalizeHex(hex)} onChange={event => editHex(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } }}/></label>
        <button type="button" className="chronos-color-apply" disabled={!normalizeHex(hex)} onClick={apply}>
          {t('ui.inline.components.forms.dateField.apply')}
        </button>
      </div>
    </div>, popup.host)}
  </>;
}
