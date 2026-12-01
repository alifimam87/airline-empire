'use client';
// src/components/dashboard/RevenueChart.tsx
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { TrendingUp } from 'lucide-react';
import { useFinancials } from '../../hooks/useFinancials';
import { formatCurrency } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#0d1529] border border-[#2d3f5e] rounded-lg p-3 shadow-xl text-xs">
      <p className="font-semibold text-slate-300 mb-2">{label}</p>
      {payload.map((entry: any) => (
        <div key={entry.name} className="flex justify-between gap-4">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="font-mono text-slate-200">{formatCurrency(entry.value, 'USD', true)}</span>
        </div>
      ))}
    </div>
  );
};

export function RevenueChart() {
  const { t } = useTranslation();
  const { chartData } = useFinancials();

  const data = chartData.length > 0 ? chartData : Array.from({ length: 6 }, (_, i) => ({
    month: `Month ${i + 1}`, revenue: 0, expenses: 0, profit: 0,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle icon={<TrendingUp className="w-4 h-4" />}>{t('revVsExp')}</CardTitle>
        <span className="text-xs text-slate-500">{t('last12Months')}</span>
      </CardHeader>
      <CardBody className="pt-2">
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false}
              tickFormatter={(v) => formatCurrency(v, 'USD', true)} width={60} />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
              formatter={(value) => <span style={{ color: '#94a3b8' }}>{value}</span>}
            />
            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" fill="url(#revGrad)" strokeWidth={2} dot={false} />
            <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#ef4444" fill="url(#expGrad)" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
