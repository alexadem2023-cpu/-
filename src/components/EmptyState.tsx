import {Inbox} from 'lucide-react';
import React from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {Button} from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  const {t} = useSettings();

  return (
    <div
      className={`rounded-[18px] border border-dashed border-[var(--line)] bg-[var(--surface)] px-5 py-10 text-center flex flex-col items-center justify-center gap-3 animate-card-in ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-[var(--surface-subtle)] border border-[var(--line)] text-[var(--muted)] flex items-center justify-center">
        {icon || <Inbox size={22} strokeWidth={1.8} />}
      </div>
      <div className="space-y-1 max-w-sm">
        <p className="text-[15px] font-bold text-[var(--ink)]">
          {title || t.common.noData}
        </p>
        {description && (
          <p className="text-xs leading-relaxed text-[var(--muted)]">{description}</p>
        )}
      </div>
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
