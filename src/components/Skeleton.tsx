import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

const ROUNDED_CLASSES = {
  sm: 'rounded-[8px]',
  md: 'rounded-[14px]',
  lg: 'rounded-[18px]',
  full: 'rounded-full',
};

export const Skeleton: React.FC<SkeletonProps> = ({
  rounded = 'md',
  className = '',
  ...props
}) => {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[var(--line)]/70 ${ROUNDED_CLASSES[rounded]} ${className}`}
      {...props}
    />
  );
};

export const SkeletonCard: React.FC<{className?: string}> = ({className = ''}) => (
  <div
    aria-hidden="true"
    className={`rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 space-y-3 ${className}`}
  >
    <div className="flex items-center justify-between gap-3">
      <Skeleton className="h-4 w-28" rounded="sm" />
      <Skeleton className="h-6 w-16" rounded="full" />
    </div>
    <Skeleton className="h-8 w-40" rounded="md" />
    <Skeleton className="h-3.5 w-2/3" rounded="sm" />
  </div>
);

export const SkeletonList: React.FC<{count?: number; className?: string}> = ({
  count = 4,
  className = '',
}) => (
  <div aria-hidden="true" className={`space-y-3 ${className}`}>
    {Array.from({length: count}).map((_, idx) => (
      <div
        key={idx}
        className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Skeleton className="w-10 h-10 shrink-0" rounded="full" />
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton className="h-4 w-1/2" rounded="sm" />
            <Skeleton className="h-3 w-1/3" rounded="sm" />
          </div>
        </div>
        <Skeleton className="h-6 w-20 shrink-0" rounded="full" />
      </div>
    ))}
  </div>
);
