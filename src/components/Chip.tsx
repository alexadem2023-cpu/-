import React from 'react';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  icon?: React.ReactNode;
  count?: number | string;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({active = false, icon, count, children, className = '', type = 'button', ...props}, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={active}
        className={`btn-press min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-full border text-sm whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
          active
            ? 'bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] font-semibold'
            : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--surface-subtle)] font-medium'
        } ${className}`}
        {...props}
      >
        {icon && <span className="inline-flex shrink-0">{icon}</span>}
        <span>{children}</span>
        {count !== undefined && (
          <span
            className={`tabular-nums text-xs px-1.5 py-0.5 rounded-full ${
              active
                ? 'bg-white/20 text-[var(--primary-ink)]'
                : 'bg-[var(--surface-subtle)] text-[var(--muted)]'
            }`}
          >
            {count}
          </span>
        )}
      </button>
    );
  }
);

Chip.displayName = 'Chip';
