'use client';
// src/components/ui/Card.tsx
import { cn } from '../../lib/utils';

interface CardProps {
  className?: string;
  children: React.ReactNode;
  hover?: boolean;
  onClick?: () => void;
  glow?: 'blue' | 'green' | 'red' | 'amber' | 'none';
}

export function Card({ className, children, hover, onClick, glow = 'none' }: CardProps) {
  const glowMap = {
    blue: 'hover:border-blue-500/50 hover:shadow-blue-500/10',
    green: 'hover:border-emerald-500/50 hover:shadow-emerald-500/10',
    red: 'hover:border-red-500/50 hover:shadow-red-500/10',
    amber: 'hover:border-amber-500/50 hover:shadow-amber-500/10',
    none: '',
  };
  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl transition-all duration-200 shadow-[0_8px_30px_rgba(3,9,24,0.35)]',
        hover && 'hover:border-[#3b82f6]/50 hover:shadow-[0_12px_36px_rgba(30,78,216,0.18)] cursor-pointer',
        glow !== 'none' && glowMap[glow],
        className
      )}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  className?: string;
  children: React.ReactNode;
}
export function CardHeader({ className, children }: CardHeaderProps) {
  return (
    <div className={cn('px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-2', className)}>
      {children}
    </div>
  );
}

interface CardBodyProps {
  className?: string;
  children: React.ReactNode;
}
export function CardBody({ className, children }: CardBodyProps) {
  return <div className={cn('p-5', className)}>{children}</div>;
}

interface CardTitleProps {
  className?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}
export function CardTitle({ className, children, icon }: CardTitleProps) {
  return (
    <div className={cn('flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]', className)}>
      {icon && <span className="text-[var(--text-secondary)]">{icon}</span>}
      {children}
    </div>
  );
}
