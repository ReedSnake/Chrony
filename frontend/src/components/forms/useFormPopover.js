import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// Keep custom controls in the same modal/top layer as the field that opened them.
export function useFormPopover(disabled, { matchWidth = false } = {}) {
  const id = useId();
  const trigger = useRef(null);
  const panel = useRef(null);
  const [host, setHost] = useState(null);
  const [position, setPosition] = useState({ visibility: 'hidden' });

  function close(restoreFocus = false) {
    setHost(null);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }

  function open() {
    if (disabled || !trigger.current || trigger.current.matches(':disabled')) return;
    setPosition({ visibility: 'hidden' });
    setHost(trigger.current.closest('dialog[open]') || document.body);
  }

  useLayoutEffect(() => {
    if (!host || !panel.current) return;
    const popup = panel.current;
    if (typeof popup.showPopover === 'function' && !popup.matches(':popover-open')) popup.showPopover();
    function place(event) {
      if (event?.type === 'scroll' && popup.contains(event.target)) return;
      const anchor = trigger.current?.getBoundingClientRect();
      if (!anchor || !anchor.width || !anchor.height) { setHost(null); return; }
      if (matchWidth) popup.style.minWidth = Math.min(Math.max(160, anchor.width), window.innerWidth - 16) + 'px';
      const width = popup.offsetWidth, height = popup.offsetHeight;
      const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8));
      const top = anchor.bottom + 6 + height <= window.innerHeight - 8
        ? anchor.bottom + 6 : Math.max(8, anchor.top - height - 6);
      setPosition({ left, top, visibility: 'visible' });
      popup.style.visibility = 'visible';
    }
    place();
    (popup.querySelector('[data-popover-focus]') || popup.querySelector('button, input, [tabindex="0"]'))?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
      if (typeof popup.hidePopover === 'function' && popup.matches(':popover-open')) popup.hidePopover();
    };
  }, [host, matchWidth]);

  useEffect(() => {
    if (!host) return;
    function outside(event) {
      if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setHost(null);
    }
    function escape(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close(true);
    }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [host]);

  useEffect(() => { if (disabled) setHost(null); }, [disabled]);

  return { id, trigger, panel, host, position, open, close };
}
