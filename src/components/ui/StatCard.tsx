'use client';
// src/components/ui/StatCard.tsx
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Card, CardBody } from './Card';

interface StatCardProps {
  label: string;
  value: string | number;
  change?: number; // decimal, e.g. 0.05 = +5%
  icon?: React.ReactNode;
  iconBg?: string;
  prefix?: string;
  suffix?: string;
  className?: string;
  valueColor?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function StatCard({
  label,
  value,
  change,
  icon,
  iconBg = 'bg-blue-900/50',
  prefix,
  suffix,
  className,
  valueColor,
  size = 'md',
}: StatCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;
  const isNeutral = change === undefined || change === 0;

  const changeColor = isPositive ? 'text-emerald-400' : isNegative ? 'text-red-400' : 'text-slate-500';

  const valueSizes = { sm: 'text-xl', md: 'text-2xl', lg: 'text-3xl' };

  return (
    <Card className={cn('relative overflow-hidden', className)} hover>
      <CardBody className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">{label}</p>
            <div className={cn('font-bold text-slate-100 font-mono', valueSizes[size], valueColor)}>
              {prefix && <span className="text-slate-400 text-sm mr-0.5">{prefix}</span>}
              {value}
              {suffix && <span className="text-slate-400 text-sm ml-0.5">{suffix}</span>}
            </div>
            {change !== undefined && (
              <div className={cn('flex items-center gap-1 mt-1.5 text-xs font-medium', changeColor)}>
                {isPositive && <TrendingUp className="w-3 h-3" />}
                {isNegative && <TrendingDown className="w-3 h-3" />}
                {isNeutral && <Minus className="w-3 h-3" />}
                <span>
                  {isPositive ? '+' : ''}{(change * 100).toFixed(1)}% vs last month
                </span>
              </div>
            )}
          </div>
          {icon && (
            <div className={cn('p-2.5 rounded-lg shrink-0 ml-3', iconBg)}>
              <span className="text-slate-300">{icon}</span>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
