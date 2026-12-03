import {Loader2} from 'lucide-react';
import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'hero' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] text-[var(--primary-ink)] hover:bg-[var(--primary-hover)] border border-transparent',
  secondary:
    'bg-[var(--hero)] text-[var(--hero-ink)] hover:opacity-95 border border-transparent',
  outline:
    'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--surface-subtle)]',
  ghost:
    'bg-transparent text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] border border-transparent',
  danger:
    'bg-[var(--danger)] text-white hover:opacity-95 border border-transparent',
  success:
    'bg-[var(--success)] text-white hover:opacity-95 border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 text-xs font-semibold rounded-[14px] gap-1.5',
  md: 'min-h-[44px] px-4 text-sm font-semibold rounded-[14px] gap-2',
  lg: 'min-h-[50px] px-5 text-[15px] font-semibold rounded-[15px] gap-2',
  hero: 'min-h-[56px] px-6 text-[15px] font-bold rounded-[16px] gap-2.5',
  icon: 'min-h-[44px] min-w-[44px] p-2 rounded-[14px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      startIcon,
      endIcon,
      disabled,
      type = 'button',
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`btn-press inline-flex items-center justify-center whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:opacity-55 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
        {...props}
      >
        {loading ? (
          <Loader2 size={22} strokeWidth={1.8} className="animate-spin shrink-0" aria-hidden="true" />
        ) : (
          startIcon && <span className="inline-flex shrink-0">{startIcon}</span>
        )}
        {children !== undefined && children !== null && (
          <span className="truncate">{children}</span>
        )}
        {!loading && endIcon && <span className="inline-flex shrink-0">{endIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
