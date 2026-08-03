import { InputHTMLAttributes, forwardRef } from 'react';
import clsx from 'clsx';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({ label, error, className, id, ...rest }, ref) => {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        className={clsx(
          'rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors',
          'bg-white dark:bg-slate-900 dark:text-slate-100',
          'focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20',
          error ? 'border-red-400' : 'border-slate-300 dark:border-slate-700',
          className
        )}
        {...rest}
      />
      {error ? <span className="text-xs text-red-500">{error}</span> : null}
    </div>
  );
});

Input.displayName = 'Input';
