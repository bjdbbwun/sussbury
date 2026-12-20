import { useId } from 'react';

const CONTROL =
  'w-full rounded-[var(--r-md)] border border-line-strong bg-surface px-3.5 text-[15px] leading-normal text-ink placeholder:text-faint transition-colors focus:border-accent focus:outline-none disabled:opacity-60';

export interface FieldShellProps {
  label: string;
  hint?: any;
  error?: string | null;
  htmlFor?: string;
  children?: any;
}

/** One label above one control, with the hint and the error in the same place
    on every form in the app. */
export function FieldShell({ label, hint, error, htmlFor, children }: FieldShellProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[12.5px] font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[12.5px] leading-relaxed text-danger-ink">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11.5px] leading-relaxed text-faint">{hint}</p>
      ) : null}
    </div>
  );
}

export interface TextFieldProps {
  label: string;
  hint?: any;
  error?: string | null;
  id?: string;
  value?: string;
  placeholder?: string;
  onChange?: (event: any) => void;
  className?: string;
  inputMode?: 'text' | 'url' | 'tel' | 'email' | 'numeric';
  autoComplete?: string;
  spellCheck?: boolean;
  disabled?: boolean;
  name?: string;
  dir?: 'ltr' | 'rtl' | 'auto';
}

export function TextField({ label, hint, error, className = '', id, ...rest }: TextFieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId}>
      <input id={fieldId} aria-invalid={error ? true : undefined} className={`${CONTROL} min-h-[44px] ${className}`} {...rest} />
    </FieldShell>
  );
}

export interface TextAreaProps {
  label: string;
  hint?: any;
  error?: string | null;
  id?: string;
  value?: string;
  placeholder?: string;
  onChange?: (event: any) => void;
  rows?: number;
  className?: string;
  disabled?: boolean;
}

export function TextArea({ label, hint, error, className = '', id, rows = 3, ...rest }: TextAreaProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={fieldId}>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={`${CONTROL} resize-none py-3 ${className}`}
        {...rest}
      />
    </FieldShell>
  );
}
