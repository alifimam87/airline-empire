'use client';
// src/components/dashboard/RevenueChart.tsx
import { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardHeader, CardTitle, CardBody } from '../ui/Card';
import { BarChart3 } from 'lucide-react';
import { useFinancials } from '../../hooks/useFinancials';
import { useGameStore } from '../../store/gameStore';
import { formatCurrency, cn } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

type PerformancePeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#0A1328] border border-[#2D4068] rounded-xl p-3 shadow-2xl text-xs">
      <p className="font-bold text-slate-200 mb-2">{label}</p>
      {payload.map((entry: any) => (
        <div key={entry.name} className="flex justify-between gap-4 py-0.5">
          <span style={{ color: entry.color }} className="font-semibold">{entry.name}</span>
          <span className="font-mono text-slate-100">{formatCurrency(entry.value, 'USD', true)}</span>
        </div>
      ))}
    </div>
  );
};

export function RevenueChart() {
  const { language } = useTranslation();
  const isId = language === 'id';
  const [period, setPeriod] = useState<PerformancePeriod>('monthly');
  const { chartData, totalRevenue, totalExpenses, netProfit } = useFinancials();
  const dailyReports = useGameStore((s) => s.dailyReports ?? []);
  const monthlyReports = useGameStore((s) => s.monthlyReports);
  const acc = useGameStore((s) => s.currentMonthAccumulator);

  const data = useMemo(() => {
    if (period === 'daily') {
      if (dailyReports.length > 0) {
        return dailyReports.slice(-14).map((d) => {
          const dt = new Date(d.date);
          const lbl = dt.toLocaleDateString(isId ? 'id-ID' : 'en-US', { day: '2-digit', month: 'short' });
          return { label: lbl, revenue: d.revenue, expenses: d.expenses, profit: d.profit };
        });
      }
      const dRev = Math.round(totalRevenue / 30);
      const dExp = Math.round(totalExpenses / 30);
      const dProf = Math.round(netProfit / 30);
      return [
        { label: isId ? 'Hari 1' : 'Day 1', revenue: Math.round(dRev * 0.85), expenses: Math.round(dExp * 0.9), profit: Math.round(dProf * 0.75) },
        { label: isId ? 'Hari Ini' : 'Today', revenue: dRev, expenses: dExp, profit: dProf },
      ];
    }

    if (period === 'weekly') {
      if (dailyReports.length > 0) {
        const weeks: { label: string; revenue: number; expenses: number; profit: number }[] = [];
        for (let i = 0; i < dailyReports.length; i += 7) {
          const chunk = dailyReports.slice(i, i + 7);
          const sumRev = chunk.reduce((s, r) => s + r.revenue, 0);
          const sumExp = chunk.reduce((s, r) => s + r.expenses, 0);
          const sumProf = chunk.reduce((s, r) => s + r.profit, 0);
          weeks.push({
            label: `${isId ? 'Mgg' : 'Wk'} ${weeks.length + 1}`,
            revenue: Math.round(sumRev),
            expenses: Math.round(sumExp),
            profit: Math.round(sumProf),
          });
        }
        return weeks.slice(-12);
      }
      const wRev = Math.round(totalRevenue / 4);
      const wExp = Math.round(totalExpenses / 4);
      const wProf = Math.round(netProfit / 4);
      return [
        { label: isId ? 'Mgg 1' : 'Wk 1', revenue: Math.round(wRev * 0.8), expenses: Math.round(wExp * 0.85), profit: Math.round(wProf * 0.7) },
        { label: isId ? 'Mgg 2' : 'Wk 2', revenue: wRev, expenses: wExp, profit: wProf },
      ];
    }

    if (period === 'yearly') {
      const byYear = new Map<string, { revenue: number; expenses: number; profit: number }>();
      for (const m of monthlyReports) {
        const yr = new Date(m.date).getFullYear().toString();
        const cur = byYear.get(yr) ?? { revenue: 0, expenses: 0, profit: 0 };
        cur.revenue += m.revenue;
        cur.expenses += m.totalExpenses;
        cur.profit += m.netProfit;
        byYear.set(yr, cur);
      }
      // Include ongoing month accumulator
      const curYear = acc.monthKey.slice(0, 4);
      const curRev = acc.passengerRevenue + acc.cargoRevenue + acc.ancillaryRevenue;
      const curExp = acc.fuelExpense + acc.maintenanceExpense + acc.airportExpense + acc.leasingExpense + acc.salariesExpense + acc.interestExpense + acc.taxExpense + acc.otherExpense;
      const curYrObj = byYear.get(curYear) ?? { revenue: 0, expenses: 0, profit: 0 };
      curYrObj.revenue += Math.round(curRev);
      curYrObj.expenses += Math.round(curExp);
      curYrObj.profit += Math.round(curRev - curExp);
      byYear.set(curYear, curYrObj);

      const entries = Array.from(byYear.entries()).map(([yr, v]) => ({
        label: yr,
        revenue: Math.round(v.revenue),
        expenses: Math.round(v.expenses),
        profit: Math.round(v.profit),
      }));
      return entries.length > 0
        ? entries
        : [{ label: curYear, revenue: Math.round(totalRevenue), expenses: Math.round(totalExpenses), profit: Math.round(netProfit) }];
    }

    // Monthly (default)
    if (chartData.length > 0) {
      return chartData.map((d) => ({
        label: d.month,
        revenue: d.revenue,
        expenses: d.expenses,
        profit: d.profit,
      }));
    }
    return [
      { label: isId ? 'Bulan 1' : 'Month 1', revenue: Math.round(totalRevenue * 0.72), expenses: Math.round(totalExpenses * 0.8), profit: Math.round(netProfit * 0.6) },
      { label: isId ? 'Bulan 2' : 'Month 2', revenue: Math.round(totalRevenue * 0.86), expenses: Math.round(totalExpenses * 0.9), profit: Math.round(netProfit * 0.8) },
      { label: isId ? 'Saat Ini' : 'Current', revenue: Math.round(totalRevenue), expenses: Math.round(totalExpenses), profit: Math.round(netProfit) },
    ];
  }, [period, dailyReports, monthlyReports, acc, chartData, totalRevenue, totalExpenses, netProfit, isId]);

  const periodTabs: { id: PerformancePeriod; label: string }[] = [
    { id: 'daily', label: isId ? 'Hari' : 'Daily' },
    { id: 'weekly', label: isId ? 'Minggu' : 'Weekly' },
    { id: 'monthly', label: isId ? 'Bulan' : 'Monthly' },
    { id: 'yearly', label: isId ? 'Tahun' : 'Yearly' },
  ];

  return (
    <Card className="h-full">
      <CardHeader className="flex-wrap gap-2">
        <CardTitle icon={<BarChart3 className="w-4 h-4 text-[#60A5FA]" />}>
          {isId ? 'Ringkasan Performa' : 'Performance Overview'}
        </CardTitle>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0A1328] border border-[#1E2D4F]">
          {periodTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={cn(
                'px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all',
                period === tab.id
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardBody className="pt-3">
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 6, bottom: 0 }}>
            <defs>
              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#FBBF24" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2D4F" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatCurrency(v, 'USD', true)}
              width={62}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
              formatter={(value) => <span style={{ color: '#cbd5e1' }}>{value}</span>}
            />
            <Area type="monotone" dataKey="revenue" name={isId ? 'Pendapatan' : 'Revenue'} stroke="#3B82F6" fill="url(#revGrad)" strokeWidth={2.4} dot={{ r: 2.5, fill: '#60A5FA' }} />
            <Area type="monotone" dataKey="expenses" name={isId ? 'Biaya' : 'Expenses'} stroke="#94A3B8" fill="none" strokeWidth={1.8} strokeDasharray="4 4" dot={false} />
            <Area type="monotone" dataKey="profit" name={isId ? 'Laba Bersih' : 'Profit'} stroke="#FBBF24" fill="url(#profitGrad)" strokeWidth={2.4} dot={{ r: 2.5, fill: '#FBBF24' }} />
          </AreaChart>
        </ResponsiveContainer>
      </CardBody>
    </Card>
  );
}
