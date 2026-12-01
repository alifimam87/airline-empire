'use client';
// src/components/ui/ProgressBar.tsx
import { cn } from '../../lib/utils';

interface ProgressBarProps {
  value: number; // 0-100
  max?: number;
  className?: string;
  barClassName?: string;
  color?: 'blue' | 'green' | 'amber' | 'red' | 'auto';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  showValue?: boolean;
  animated?: boolean;
}

export function ProgressBar({
  value,
  max = 100,
  className,
  barClassName,
  color = 'auto',
  size = 'md',
  label,
  showValue,
  animated,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  const autoColor = pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
  const colorMap = {
    blue: 'bg-blue-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    auto: autoColor,
  };

  const heightMap = { sm: 'h-1', md: 'h-2', lg: 'h-3' };

  return (
    <div className={cn('w-full', className)}>
      {(label || showValue) && (
        <div className="flex justify-between text-xs text-slate-400 mb-1">
          {label && <span>{label}</span>}
          {showValue && <span>{Math.round(pct)}%</span>}
        </div>
      )}
      <div className={cn('w-full bg-[#1e293b] rounded-full overflow-hidden', heightMap[size])}>
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            colorMap[color],
            animated && 'animate-pulse',
            barClassName
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
