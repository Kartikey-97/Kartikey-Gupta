import { useLayoutEffect, useRef } from 'react';

/** Isolate the dialog while keeping the custom cursor in the same stacking context. */
export function useModalFocus(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const trigger = document.activeElement;
    const siblings = Array.from(dialog.parentElement!.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== dialog && !el.inert
    );
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    siblings.forEach(el => { el.inert = true; });
    const targets = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:enabled, a[href], input:enabled, iframe, [tabindex="0"]'
    )).filter(el => el.getClientRects().length && !el.closest('[inert]'));
    dialog.querySelector<HTMLElement>('[aria-label^="Close"]')?.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = targets();
      const first = items[0], last = items[items.length - 1];
      if (!dialog.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      siblings.forEach(el => { el.inert = false; });
      document.documentElement.style.overflow = overflow;
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [open]);
  return ref;
}
