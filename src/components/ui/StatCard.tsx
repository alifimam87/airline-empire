'use client';
// src/components/ui/StatCard.tsx
import { useId } from 'react';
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
  sparkline?: number[];
  sparklineColor?: string;
}

function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  const gradId = useId();
  const safe = data.length >= 2 ? data : [data[0] ?? 10, (data[0] ?? 10) * 1.05];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const w = 96;
  const h = 36;
  const pts = safe.map((val, idx) => {
    const x = (idx / (safe.length - 1)) * w;
    const y = h - 4 - ((val - min) / span) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${pts.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  change,
  icon,
  iconBg = 'bg-[#1E4ED8]/25 border border-[#3B82F6]/30',
  prefix,
  suffix,
  className,
  valueColor,
  size = 'md',
  sparkline,
  sparklineColor = '#3B82F6',
}: StatCardProps) {
  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;
  const isNeutral = change === undefined || change === 0;

  const changeColor = isPositive ? 'text-emerald-400' : isNegative ? 'text-red-400' : 'text-slate-400';
  const valueSizes = { sm: 'text-xl', md: 'text-2xl', lg: 'text-3xl' };

  return (
    <Card className={cn('relative overflow-hidden', className)} hover>
      <CardBody className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', iconBg)}>
                <span className="text-slate-100">{icon}</span>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{label}</p>
              <div className={cn('font-extrabold text-slate-100 font-mono tracking-tight mt-0.5', valueSizes[size], valueColor)}>
                {prefix && <span className="text-slate-400 text-sm mr-0.5">{prefix}</span>}
                {value}
                {suffix && <span className="text-slate-400 text-sm ml-0.5">{suffix}</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2">
          {change !== undefined ? (
            <div className={cn('flex items-center gap-1 text-xs font-semibold', changeColor)}>
              {isPositive && <TrendingUp className="w-3.5 h-3.5" />}
              {isNegative && <TrendingDown className="w-3.5 h-3.5" />}
              {isNeutral && <Minus className="w-3.5 h-3.5" />}
              <span>
                {isPositive ? '+' : ''}{(change * 100).toFixed(1)}%
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-slate-500">Live telemetry</span>
          )}
          {sparkline && <MiniSparkline data={sparkline} color={sparklineColor} />}
        </div>
      </CardBody>
    </Card>
  );
}
