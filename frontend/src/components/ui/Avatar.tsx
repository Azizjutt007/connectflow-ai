import clsx from 'clsx';

interface AvatarProps {
  name: string;
  src?: string | null;
  isOnline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const sizeClasses = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
};

export function Avatar({ name, src, isOnline, size = 'md' }: AvatarProps) {
  return (
    <div className="relative shrink-0">
      {src ? (
        <img src={src} alt={name} className={clsx('rounded-full object-cover', sizeClasses[size])} />
      ) : (
        <div
          className={clsx(
            'flex items-center justify-center rounded-full bg-brand-500/15 font-semibold text-brand-700 dark:text-brand-300',
            sizeClasses[size]
          )}
        >
          {initialsOf(name)}
        </div>
      )}
      {typeof isOnline === 'boolean' && (
        <span
          className={clsx(
            'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900',
            isOnline ? 'bg-emerald-500' : 'bg-slate-400'
          )}
        />
      )}
    </div>
  );
}
