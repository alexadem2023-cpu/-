import React, {useId} from 'react';

interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export interface InputProps
  extends BaseFieldProps,
    React.InputHTMLAttributes<HTMLInputElement> {
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  tabular?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      startIcon,
      endIcon,
      tabular = false,
      containerClassName = '',
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {startIcon && (
            <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[var(--muted)]">
              {startIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            className={`w-full min-h-[44px] rounded-[14px] border bg-[var(--surface)] text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/75 transition-colors focus:outline-none focus:ring-2 ${
              error
                ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20'
                : 'border-[var(--line)] focus:border-[var(--primary)] focus:ring-[var(--primary)]/20'
            } ${startIcon ? 'ps-11' : 'ps-3.5'} ${endIcon ? 'pe-11' : 'pe-3.5'} ${
              tabular ? 'font-mono-tabular' : ''
            } ${className}`}
            {...props}
          />
          {endIcon && (
            <span className="absolute inset-y-0 end-3.5 flex items-center text-[var(--muted)]">
              {endIcon}
            </span>
          )}
        </div>
        {error ? (
          <p className="text-xs font-medium text-[var(--danger)]">{error}</p>
        ) : (
          hint && <p className="text-xs text-[var(--muted)]">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface TextareaProps
  extends BaseFieldProps,
    React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({label, hint, error, containerClassName = '', className = '', id, ...props}, ref) => {
    const generatedId = useId();
    const textareaId = id || generatedId;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[88px] rounded-[14px] border bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/75 transition-colors focus:outline-none focus:ring-2 ${
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20'
              : 'border-[var(--line)] focus:border-[var(--primary)] focus:ring-[var(--primary)]/20'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-[var(--danger)]">{error}</p>
        ) : (
          hint && <p className="text-xs text-[var(--muted)]">{hint}</p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

export interface SelectProps
  extends BaseFieldProps,
    React.SelectHTMLAttributes<HTMLSelectElement> {}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({label, hint, error, containerClassName = '', className = '', id, children, ...props}, ref) => {
    const generatedId = useId();
    const selectId = id || generatedId;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[44px] rounded-[14px] border bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] transition-colors focus:outline-none focus:ring-2 ${
            error
              ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[var(--danger)]/20'
              : 'border-[var(--line)] focus:border-[var(--primary)] focus:ring-[var(--primary)]/20'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <p className="text-xs font-medium text-[var(--danger)]">{error}</p>
        ) : (
          hint && <p className="text-xs text-[var(--muted)]">{hint}</p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
