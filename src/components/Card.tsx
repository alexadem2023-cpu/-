import React from 'react';

export type CardVariant = 'default' | 'hero' | 'subtle' | 'interactive';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
export type CardRadius = 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  radius?: CardRadius;
  animated?: boolean;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default:
    'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] shadow-[var(--shadow-card)]',
  hero:
    'bg-[var(--hero)] text-[var(--hero-ink)] border border-transparent shadow-[var(--shadow-card)]',
  subtle:
    'bg-[var(--surface-subtle)] text-[var(--ink)] border border-[var(--line)]',
  interactive:
    'btn-press bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] shadow-[var(--shadow-card)] hover:border-[var(--primary)]/50',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

const RADIUS_CLASSES: Record<CardRadius, string> = {
  md: 'rounded-[18px]',
  lg: 'rounded-[22px]',
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      variant = 'default',
      padding = 'md',
      radius = 'md',
      animated = true,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={`${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} ${RADIUS_CLASSES[radius]} ${animated ? 'animate-card-in' : ''} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
