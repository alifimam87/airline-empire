'use client';
// src/components/ui/Badge.tsx
import { cn } from '../../lib/utils';

type BadgeVariant = 'default' | 'active' | 'maintenance' | 'idle' | 'grounded' |
  'startup' | 'regional' | 'national' | 'international' | 'global' |
  'profit' | 'loss' | 'warning' | 'info' | 'success';

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}

const variantMap: Record<BadgeVariant, string> = {
  default: 'bg-slate-700 text-slate-300 border-slate-600',
  active: 'bg-emerald-900/50 text-emerald-400 border-emerald-700/50',
  maintenance: 'bg-amber-900/50 text-amber-400 border-amber-700/50',
  idle: 'bg-blue-900/50 text-blue-400 border-blue-700/50',
  grounded: 'bg-red-900/50 text-red-400 border-red-700/50',
  startup: 'bg-slate-800 text-slate-300 border-slate-600',
  regional: 'bg-blue-900/50 text-blue-400 border-blue-700/50',
  national: 'bg-cyan-900/50 text-cyan-400 border-cyan-700/50',
  international: 'bg-purple-900/50 text-purple-400 border-purple-700/50',
  global: 'bg-amber-900/50 text-amber-400 border-amber-700/50',
  profit: 'bg-emerald-900/50 text-emerald-400 border-emerald-700/50',
  loss: 'bg-red-900/50 text-red-400 border-red-700/50',
  warning: 'bg-amber-900/50 text-amber-400 border-amber-700/50',
  info: 'bg-blue-900/50 text-blue-300 border-blue-700/50',
  success: 'bg-emerald-900/50 text-emerald-300 border-emerald-700/50',
};

const dotMap: Record<BadgeVariant, string> = {
  default: 'bg-slate-400',
  active: 'bg-emerald-400',
  maintenance: 'bg-amber-400',
  idle: 'bg-blue-400',
  grounded: 'bg-red-400',
  startup: 'bg-slate-400',
  regional: 'bg-blue-400',
  national: 'bg-cyan-400',
  international: 'bg-purple-400',
  global: 'bg-amber-400',
  profit: 'bg-emerald-400',
  loss: 'bg-red-400',
  warning: 'bg-amber-400',
  info: 'bg-blue-400',
  success: 'bg-emerald-400',
};

export function Badge({ variant = 'default', className, children, dot }: BadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border',
      variantMap[variant],
      className
    )}>
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotMap[variant])} />}
      {children}
    </span>
  );
}
