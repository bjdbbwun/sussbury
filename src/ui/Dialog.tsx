import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: any;
  description?: any;
  children?: any;
  footer?: any;
  closeLabel: string;
  tone?: 'plain' | 'danger';
}

/** A confirmation or a short form. It takes the focus, keeps Tab inside, closes
    on Escape and on the backdrop, and puts the focus back where it was. */
export function Dialog({ open, onClose, title, description, children, footer, closeLabel, tone = 'plain' }: DialogProps) {
  const panel = useRef<any>(null);
  const opener = useRef<any>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node: HTMLElement | null = panel.current;
    const first = node?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    first?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !node) return;
      const items: HTMLElement[] = Array.prototype.slice
        .call(node.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((item: HTMLElement) => !item.hasAttribute('disabled'));
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      opener.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(11,20,34,0.62)] p-0 sm:items-center sm:p-6">
      <button type="button" aria-label={closeLabel} tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`relative w-full max-w-[520px] rounded-t-[var(--r-xl)] border border-line bg-surface p-5 shadow-[var(--shadow-pop)] sm:rounded-[var(--r-xl)] sm:p-6 ${
          tone === 'danger' ? 'border-danger/40' : ''
        }`}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id="dialog-title" className="text-[17px] font-semibold leading-snug text-ink">
            {title}
          </h2>
          <IconButton label={closeLabel} onClick={onClose} className="-me-2 -mt-2">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        {description ? <div className="space-y-3 text-[13.5px] leading-relaxed text-muted">{description}</div> : null}
        {children ? <div className="mt-4 space-y-3">{children}</div> : null}
        {footer ? <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>
  );
}
