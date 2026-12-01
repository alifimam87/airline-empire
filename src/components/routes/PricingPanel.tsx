'use client';
// src/components/routes/PricingPanel.tsx
import { useState, useMemo } from 'react';
import { DollarSign, TrendingUp, Check } from 'lucide-react';
import type { Route, Aircraft } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { marketSimulator } from '../../engine/MarketSimulator';
import { routeSimulator } from '../../engine/RouteSimulator';
import { formatCurrency, formatTicketPrice, USD_TO_IDR, cn } from '../../lib/utils';
import { Button } from '../ui/Button';

interface PricingPanelProps {
  route: Route;
  aircraftList: Aircraft[];
}

export default function PricingPanel({ route, aircraftList }: PricingPanelProps) {
  const { updateTicketPrices, airline, competitors, hubs, routes, fuelPrice, economyIndex, gameDate } = useGameStore();
  const { ticketCurrency, setTicketCurrency } = useUIStore();
  const [prices, setPrices] = useState(route.prices);
  const [saved, setSaved] = useState(false);

  const origin = AIRPORTS_BY_IATA[route.originIata];
  const dest = AIRPORTS_BY_IATA[route.destIata];

  const refEcon = marketSimulator.calculateReferencePrice(route.distanceKm, 'economy');
  const refBiz = marketSimulator.calculateReferencePrice(route.distanceKm, 'business');
  const refFirst = marketSimulator.calculateReferencePrice(route.distanceKm, 'first');

  const projection = useMemo(() => {
    if (!origin || !dest || aircraftList.length === 0) return null;
    return routeSimulator.projectRouteMonthly(
      origin,
      dest,
      aircraftList,
      route.frequencyPerWeek,
      prices,
      fuelPrice,
      economyIndex,
      airline,
      competitors,
      hubs,
      routes,
      new Date(gameDate)
    );
  }, [origin, dest, aircraftList, route.frequencyPerWeek, prices, fuelPrice, economyIndex, airline, competitors, hubs, routes, gameDate]);

  const handleSave = () => {
    updateTicketPrices(route.id, prices);
    setSaved(true);
  };

  const isIDR = ticketCurrency === 'IDR';

  const renderCabinControl = (
    cls: 'economy' | 'business' | 'first',
    label: string,
    refUsd: number,
    minMult: number,
    maxMult: number,
    accentClass: string,
    labelColor: string
  ) => {
    const minUsd = Math.max(cls === 'economy' ? 30 : cls === 'business' ? 120 : 250, Math.round(refUsd * minMult));
    const maxUsd = Math.round(refUsd * maxMult);
    const currentUsd = prices[cls];
    const displayValue = isIDR ? Math.round((currentUsd * USD_TO_IDR) / 1000) * 1000 : currentUsd;
    const minDisplay = isIDR ? Math.round((minUsd * USD_TO_IDR) / 1000) * 1000 : minUsd;
    const maxDisplay = isIDR ? Math.round((maxUsd * USD_TO_IDR) / 1000) * 1000 : maxUsd;
    const stepDisplay = isIDR ? (cls === 'economy' ? 50_000 : cls === 'business' ? 200_000 : 500_000) : (cls === 'economy' ? 5 : cls === 'business' ? 20 : 50);

    const handleDisplayChange = (val: number) => {
      const nextUsd = isIDR ? Math.max(20, Math.round(val / USD_TO_IDR)) : Math.max(20, Math.round(val));
      setPrices(p => ({ ...p, [cls]: nextUsd }));
      setSaved(false);
    };

    return (
      <div>
        <div className="flex justify-between items-center text-xs mb-1.5 gap-2">
          <span className={`${labelColor} font-medium`}>{label}</span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">
              {isIDR ? `$${currentUsd}` : formatTicketPrice(currentUsd, 'IDR')}
            </span>
            <input
              type="number"
              min={minDisplay}
              max={maxDisplay * 2}
              step={stepDisplay}
              value={displayValue}
              onChange={e => handleDisplayChange(Number(e.target.value))}
              className="w-32 bg-[#0a0f1e] border border-[#1e293b] rounded px-2 py-1 text-right font-mono text-white font-bold text-xs focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
        <input
          type="range"
          min={minDisplay}
          max={maxDisplay}
          step={stepDisplay}
          value={Math.min(maxDisplay, Math.max(minDisplay, displayValue))}
          onChange={e => handleDisplayChange(Number(e.target.value))}
          className={`w-full ${accentClass}`}
        />
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>Ref: {formatTicketPrice(refUsd, ticketCurrency)}</span>
          <span className="font-mono text-slate-300">{formatTicketPrice(currentUsd, ticketCurrency)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Currency Switcher */}
      <div className="flex items-center justify-between bg-[#111827] border border-[#1e293b] rounded-xl px-4 py-2.5">
        <span className="text-xs text-slate-400">Ticket Price Currency</span>
        <div className="flex gap-1 bg-[#0a0f1e] border border-[#1e293b] p-0.5 rounded-lg">
          {(['USD', 'IDR'] as const).map(cur => (
            <button
              key={cur}
              type="button"
              onClick={() => setTicketCurrency(cur)}
              className={cn(
                'px-2.5 py-1 rounded text-xs font-semibold transition-all',
                ticketCurrency === cur ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              )}
            >
              {cur === 'USD' ? '$ USD' : 'Rp IDR'}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 space-y-4">
        {renderCabinControl('economy', 'Economy Class', refEcon, 0.45, 2.1, 'accent-sky-500', 'text-slate-300')}
        {renderCabinControl('business', 'Business Class', refBiz, 0.5, 2.0, 'accent-indigo-500', 'text-indigo-300')}
        {renderCabinControl('first', 'First Class', refFirst, 0.5, 2.0, 'accent-amber-500', 'text-amber-300')}
      </div>

      {projection && (
        <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
            <TrendingUp size={13} className="text-sky-400" /> Multi-Aircraft Elasticity Forecast ({aircraftList.length} ac)
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Projected Load Factor</span>
            <span className={cn('font-mono font-bold', projection.estimatedLoadFactor >= 0.7 ? 'text-emerald-400' : 'text-amber-400')}>
              {Math.round(projection.estimatedLoadFactor * 100)}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Break-Even Load Factor</span>
            <span className="font-mono text-slate-300">{Math.round(projection.breakEvenLoadFactor * 100)}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Projected Monthly Profit</span>
            <span className={cn('font-mono font-bold', projection.estimatedMonthlyProfit >= 0 ? 'text-emerald-400' : 'text-red-400')}>
              {projection.estimatedMonthlyProfit >= 0 ? '+' : ''}{formatCurrency(projection.estimatedMonthlyProfit, 'USD', true)}
            </span>
          </div>
        </div>
      )}

      <Button onClick={handleSave} variant={saved ? 'success' : 'primary'} className="w-full">
        {saved ? <><Check size={14} /> Ticket Prices Updated</> : <><DollarSign size={14} /> Apply Ticket Prices</>}
      </Button>
    </div>
  );
}
