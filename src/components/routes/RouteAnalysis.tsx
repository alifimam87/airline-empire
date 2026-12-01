'use client';
// src/components/routes/RouteAnalysis.tsx
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Lightbulb, BarChart3 } from 'lucide-react';
import type { Route } from '../../types';
import { formatCurrency } from '../../lib/utils';

export default function RouteAnalysis({ route }: { route: Route }) {
  const lfPct = Math.round(route.loadFactor * 100);

  let advice = 'Route performance is healthy. Maintain current fare strategy.';
  let adviceColor = 'text-emerald-300 border-emerald-700/40 bg-emerald-900/15';
  if (route.monthlyProfit < 0 && route.loadFactor < 0.55) {
    advice = 'Low load factor is hurting profitability. Lower Economy fares by 10–15% or assign a smaller aircraft.';
    adviceColor = 'text-red-300 border-red-700/40 bg-red-900/15';
  } else if (route.loadFactor > 0.88) {
    advice = 'Flights are nearly full! Raise ticket prices by 8–12% or increase weekly frequency to capture excess demand.';
    adviceColor = 'text-sky-300 border-sky-700/40 bg-sky-900/15';
  } else if (route.monthlyProfit < 0 && route.loadFactor >= 0.70) {
    advice = 'Load factor is solid, yet route is losing money. Increase fares toward reference levels to improve yield.';
    adviceColor = 'text-amber-300 border-amber-700/40 bg-amber-900/15';
  }

  return (
    <div className="space-y-4">
      {/* Recommendation */}
      <div className={`border rounded-xl p-3.5 text-xs flex items-start gap-2.5 ${adviceColor}`}>
        <Lightbulb size={15} className="shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold mb-0.5">Optimization Insight</p>
          <p className="opacity-90 leading-relaxed">{advice}</p>
        </div>
      </div>

      {/* Cabin LF Breakdown */}
      <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 space-y-2.5 text-xs">
        <p className="font-semibold text-slate-300">Cabin Load Factors</p>
        {[
          { label: 'Economy', val: Math.round(route.economyLoadFactor * 100), color: 'bg-sky-500' },
          { label: 'Business', val: Math.round(route.businessLoadFactor * 100), color: 'bg-indigo-500' },
          { label: 'First', val: Math.round(route.firstLoadFactor * 100), color: 'bg-amber-500' },
        ].map(c => (
          <div key={c.label}>
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">{c.label}</span>
              <span className="font-mono text-slate-200">{c.val}%</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${c.color}`} style={{ width: `${c.val}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Monthly Cost & Stats */}
      <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 space-y-2 text-xs">
        <p className="font-semibold text-slate-300 mb-1">Operational Metrics</p>
        <div className="flex justify-between">
          <span className="text-slate-400">Daily Market Demand</span>
          <span className="font-mono text-slate-200">{route.dailyDemand.toLocaleString()} pax/day</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Connecting Transit Pax</span>
          <span className="font-mono text-cyan-400">{route.connectingPassengers.toLocaleString()} pax/day</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Monthly Fuel Spend</span>
          <span className="font-mono text-red-400">{formatCurrency(route.monthlyFuelCost, 'USD', true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Monthly Airport Fees</span>
          <span className="font-mono text-amber-400">{formatCurrency(route.monthlyAirportFees, 'USD', true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">On-Time Performance</span>
          <span className="font-mono text-emerald-400">{Math.round(route.stats.onTimeRate * 100)}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Competing Carriers</span>
          <span className="font-mono text-slate-200">{route.competitorCount}</span>
        </div>
      </div>

      {/* Historical trend */}
      <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-3">
          <BarChart3 size={14} className="text-sky-400" /> Monthly Profit History
        </div>
        {route.history.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            Monthly history records after the first month closes ({lfPct}% current LF).
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={route.history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
                tickFormatter={v => formatCurrency(v, 'USD', true)} width={52} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '11px', color: 'var(--text-primary)' }}
                itemStyle={{ color: 'var(--text-primary)' }}
                formatter={(v: any) => formatCurrency(v, 'USD', true)}
              />
              <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
