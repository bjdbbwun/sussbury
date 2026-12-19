import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';

type Tone = 'success' | 'info' | 'danger';

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
}

interface ToastApi {
  show: (toast: { title: string; description?: string; tone?: Tone }) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast outside a ToastProvider');
  return api;
}

const ICONS: Record<Tone, any> = {
  success: <CheckCircle2 className="h-4 w-4 text-safe-ink" aria-hidden="true" />,
  info: <Info className="h-4 w-4 text-accent-strong" aria-hidden="true" />,
  danger: <TriangleAlert className="h-4 w-4 text-danger-ink" aria-hidden="true" />,
};

/** One place says what just happened, at the bottom of the screen, out of the
    way of the action that caused it. */
export function ToastProvider({ children }: { children: any }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const show = useCallback((toast: { title: string; description?: string; tone?: Tone }) => {
    const id = nextId.current++;
    setItems((current) => [...current.slice(-2), { id, title: toast.title, description: toast.description, tone: toast.tone ?? 'info' }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+84px)] sm:pb-6"
        role="status"
        aria-live="polite"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto w-full max-w-[420px] rounded-[var(--r-md)] border border-line-strong bg-surface px-4 py-3 shadow-[var(--shadow-pop)]"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">{ICONS[item.tone]}</span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-ink">{item.title}</p>
                {item.description ? <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{item.description}</p> : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
