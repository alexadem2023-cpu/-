import React from 'react';

export interface BottomNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{size?: number; strokeWidth?: number; className?: string}>;
  badge?: number;
  onClick?: () => void;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

const GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export const BottomNav: React.FC<BottomNavProps> = ({
  items,
  activeId,
  onSelect,
  ariaLabel,
  className = '',
}) => {
  const visibleItems = items.slice(0, 5);
  const colsClass = GRID_COLS[visibleItems.length] || 'grid-cols-5';

  return (
    <nav
      aria-label={ariaLabel}
      className={`lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-md pb-safe ${className}`}
    >
      <div className={`grid ${colsClass} h-16 items-center px-1`}>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.onClick) {
                  item.onClick();
                } else {
                  onSelect?.(item.id);
                }
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`btn-press relative min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                isActive
                  ? 'text-[var(--primary)] font-bold'
                  : 'text-[var(--muted)] font-medium hover:text-[var(--ink)]'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-9 h-7 rounded-full transition-colors ${
                  isActive ? 'bg-[var(--primary-soft)]' : ''
                }`}
              >
                <Icon size={22} strokeWidth={1.8} className="shrink-0" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="text-[11px] leading-none truncate max-w-full whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
