import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid' | 'link';
type Size = 'sm' | 'md' | 'lg';

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-[var(--r-md)] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:brightness-95 active:brightness-90',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-surface-2 active:bg-bg-soft',
  ghost: 'text-muted hover:bg-bg-soft hover:text-ink',
  danger: 'border border-danger/40 bg-danger-soft text-danger-ink hover:border-danger/60',
  // The one irreversible action on a screen: the fill is the alarm colour and
  // the word on it is near-black, because white on #EF5350 measures 3.49:1.
  dangerSolid: 'bg-danger text-on-verdict hover:brightness-95 active:brightness-90',
  link: 'text-accent-strong underline-offset-4 hover:underline',
};

/* A touch target is 44px unless the caller asks for the small size, and the
   small size is only for a row of secondary actions, never for the one action
   a screen is for. */
const SIZES: Record<Size, string> = {
  sm: 'min-h-[36px] px-3 text-[13px]',
  md: 'min-h-[44px] px-4 text-sm',
  lg: 'min-h-[48px] px-5 text-[15px]',
};

export interface ButtonProps {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  full?: boolean;
  icon?: any;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: (event: any) => void;
  className?: string;
  children?: any;
  title?: string;
  'aria-label'?: string;
  'aria-expanded'?: boolean;
  'aria-current'?: 'page' | undefined;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  full = false,
  icon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps {
  label: string;
  onClick?: (event: any) => void;
  children?: any;
  className?: string;
  type?: 'button' | 'submit';
}

/** An icon on its own always carries a label, spoken and hovered. */
export function IconButton({ label, children, className = '', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-[var(--r-md)] text-muted transition-colors hover:bg-bg-soft hover:text-ink ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
