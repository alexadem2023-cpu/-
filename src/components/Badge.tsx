import React from 'react';

export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'danger' | 'warning' | 'live';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[var(--surface-subtle)] text-[var(--muted)] border border-[var(--line)]',
  primary: 'bg-[var(--primary-soft)] text-[var(--primary)] border border-transparent',
  success: 'bg-[var(--success-bg)] text-[var(--success)] border border-transparent',
  danger: 'bg-[var(--danger-bg)] text-[var(--danger)] border border-transparent',
  warning: 'bg-[var(--warning-bg)] text-[var(--warning)] border border-transparent',
  live: 'bg-[var(--success-bg)] text-[var(--success)] border border-transparent',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  icon,
  children,
  className = '',
  ...props
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[999px] text-xs font-semibold leading-none whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {variant === 'live' && <span className="live-dot shrink-0" aria-hidden="true" />}
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
