'use client';
// src/components/dashboard/LoadFactorChart.tsx
import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { Users } from 'lucide-react';
import { useRoutes } from '../../hooks/useRoutes';
import { formatCurrency } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

export function LoadFactorChart() {
  const { t } = useTranslation();
  const { stats } = useRoutes();
  const lf = stats.avgLoadFactor;
  const pct = Math.round(lf * 100);

  const color = lf >= 0.75 ? '#10b981' : lf >= 0.55 ? '#f59e0b' : '#ef4444';
  const label = lf >= 0.75 ? 'Excellent' : lf >= 0.55 ? 'Average' : 'Below Break-even';

  const data = [{ value: pct, fill: color }];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle icon={<Users className="w-4 h-4" />}>{t('avgLoadFactor')}</CardTitle>
        <span className="text-xs text-slate-500">{t('allActiveRoutes')}</span>
      </CardHeader>
      <CardBody className="flex flex-col items-center pt-2">
        <div className="relative w-48 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              cx="50%" cy="50%"
              innerRadius="65%" outerRadius="90%"
              startAngle={225} endAngle={-45}
              data={[{ value: 100, fill: '#1e293b' }, ...data]}
            >
              <RadialBar dataKey="value" cornerRadius={8} background={{ fill: '#1e293b' }} />
            </RadialBarChart>
          </ResponsiveContainer>
          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold" style={{ color }}>{pct}%</span>
            <span className="text-xs text-slate-500 mt-1">{label}</span>
          </div>
        </div>

        {/* Break-even indicator */}
        <div className="mt-4 text-center">
          <p className="text-xs text-slate-500">Break-even threshold</p>
          <p className="text-sm font-semibold text-amber-400">~70%</p>
        </div>

        {/* Route breakdown */}
        <div className="w-full mt-4 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-500">Routes above break-even</span>
            <span className="text-emerald-400 font-medium">{stats.profitable}/{stats.active}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-500">Monthly route profit</span>
            <span className={stats.netProfit >= 0 ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
              {stats.netProfit >= 0 ? '+' : ''}{formatCurrency(stats.netProfit, 'USD', true)}
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
