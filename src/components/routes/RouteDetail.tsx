'use client';
// src/components/routes/RouteDetail.tsx
import { useState } from 'react';
import { X, Plane, DollarSign, BarChart3, Calendar, Pause, Play, Trash2, Plus, Unlink } from 'lucide-react';
import type { Route } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { formatCurrency, formatDuration, formatTicketPrice } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import PricingPanel from './PricingPanel';
import RouteAnalysis from './RouteAnalysis';

interface RouteDetailProps {
  route: Route;
  onClose: () => void;
}

export default function RouteDetail({ route, onClose }: RouteDetailProps) {
  const [tab, setTab] = useState<'overview' | 'pricing' | 'schedule' | 'analysis'>('overview');
  const {
    fleet,
    competitors,
    assignAircraftToRoute,
    unassignAircraft,
    updateFlightFrequency,
    suspendRoute,
    resumeRoute,
    closeRoute,
  } = useGameStore();
  const ticketCurrency = useUIStore(s => s.ticketCurrency);

  const origin = AIRPORTS_BY_IATA[route.originIata];
  const dest = AIRPORTS_BY_IATA[route.destIata];

  const assignedIds = route.assignedAircraftIds?.length
    ? route.assignedAircraftIds
    : route.assignedAircraftId ? [route.assignedAircraftId] : [];

  const assignedAircraftList = assignedIds
    .map(id => fleet.find(a => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a);

  const compatibleFleet = fleet.filter(a => a.range >= route.distanceKm && a.status !== 'grounded');
  const totalSeatsOffered = assignedAircraftList.reduce((s, a) => s + a.totalSeats, 0);

  const routeCompetitors = competitors.filter(
    c => c.isActive && (c.routes.includes(`${route.originIata}-${route.destIata}`) || c.routes.includes(`${route.destIata}-${route.originIata}`))
  );

  return (
    <aside className="w-[440px] flex-shrink-0 bg-[#0d1529] border-l border-[#1e293b] flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-sky-400">{route.flightNumber}</span>
            <span className="text-white font-bold">{route.originIata} ↔ {route.destIata}</span>
            <Badge variant={route.status === 'active' ? 'active' : 'warning'} dot>{route.status}</Badge>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {origin?.city} to {dest?.city} · {Math.round(route.distanceKm).toLocaleString()} km ({formatDuration(route.flightDurationHours)})
          </p>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235]">
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 border-b border-[#1e293b] flex gap-1">
        {[
          { id: 'overview', label: 'Overview', icon: Plane },
          { id: 'pricing', label: 'Pricing', icon: DollarSign },
          { id: 'schedule', label: `Fleet (${assignedAircraftList.length})`, icon: Calendar },
          { id: 'analysis', label: 'Analysis', icon: BarChart3 },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              tab === t.id ? 'border-sky-500 text-sky-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <t.icon size={12} /> {t.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Monthly Revenue</p>
                <p className="text-blue-400 font-mono font-bold text-base mt-0.5">{formatCurrency(route.monthlyRevenue, 'USD', true)}</p>
              </div>
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Monthly Profit</p>
                <p className={`font-mono font-bold text-base mt-0.5 ${route.monthlyProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {route.monthlyProfit >= 0 ? '+' : ''}{formatCurrency(route.monthlyProfit, 'USD', true)}
                </p>
              </div>
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Load Factor (Demand: {route.dailyDemand}/d)</p>
                <p className="text-slate-100 font-mono font-bold text-base mt-0.5">{Math.round(route.loadFactor * 100)}%</p>
              </div>
              <div className="bg-[#111827] border border-[#1e293b] rounded-lg p-3">
                <p className="text-slate-500">Economy Fare</p>
                <p className="text-slate-100 font-mono font-bold text-base mt-0.5">{formatTicketPrice(route.prices.economy, ticketCurrency)}</p>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-300">
                  Assigned Fleet ({assignedAircraftList.length} aircraft · {totalSeatsOffered.toLocaleString()} seats/wave)
                </p>
                <button onClick={() => setTab('schedule')} className="text-sky-400 hover:underline font-medium">
                  + Manage Fleet
                </button>
              </div>

              {assignedAircraftList.length === 0 ? (
                <p className="text-amber-400">No aircraft assigned — route is suspended.</p>
              ) : (
                <div className="space-y-2">
                  {assignedAircraftList.map(ac => (
                    <div key={ac.id} className="flex justify-between items-center bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                      <div>
                        <p className="text-sky-400 font-mono font-bold">{ac.registration}</p>
                        <p className="text-slate-400">{ac.modelName} · {ac.totalSeats} seats · Cond {Math.round(ac.condition * 100)}%</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={ac.status}>{ac.status}</Badge>
                        <button
                          onClick={() => unassignAircraft(ac.id)}
                          title="Unassign from route"
                          className="p-1.5 rounded bg-slate-800 hover:bg-red-900/50 text-slate-400 hover:text-red-300"
                        >
                          <Unlink size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 text-xs space-y-2">
              <p className="font-semibold text-slate-300">Competitors on Route ({routeCompetitors.length})</p>
              {routeCompetitors.length === 0 ? (
                <p className="text-emerald-400">Monopoly route! No rival carriers currently fly this city pair.</p>
              ) : (
                routeCompetitors.map(c => (
                  <div key={c.id} className="flex justify-between items-center py-1 border-b border-[#1e293b] last:border-0">
                    <span className="text-slate-200 font-medium">{c.name}</span>
                    <span className="text-slate-400">Price index: {Math.round(c.priceModifier * 100)}%</span>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-2">
              {route.status === 'active' ? (
                <Button variant="amber" className="flex-1" onClick={() => suspendRoute(route.id)}>
                  <Pause size={14} /> Suspend Route
                </Button>
              ) : (
                <Button variant="success" className="flex-1" disabled={assignedAircraftList.length === 0} onClick={() => resumeRoute(route.id)}>
                  <Play size={14} /> Resume Route
                </Button>
              )}
              <Button variant="danger" onClick={() => { closeRoute(route.id); onClose(); }}>
                <Trash2 size={14} /> Close
              </Button>
            </div>
          </div>
        )}

        {tab === 'pricing' && <PricingPanel route={route} aircraftList={assignedAircraftList} />}

        {tab === 'schedule' && (
          <div className="space-y-4">
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-slate-300 font-medium">Frequency per Aircraft</span>
                <span className="font-mono text-sky-400 font-bold">
                  {route.frequencyPerWeek}x / wk ({route.frequencyPerWeek * Math.max(1, assignedAircraftList.length)}x total)
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={28}
                value={route.frequencyPerWeek}
                onChange={e => updateFlightFrequency(route.id, Number(e.target.value))}
                className="w-full accent-sky-500"
              />
              <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                <span>1x/wk</span>
                <span>7x (Daily)</span>
                <span>14x (2x Daily)</span>
                <span>28x (4x Daily)</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase">
                Assign Multiple Aircraft ({assignedAircraftList.length} active · {compatibleFleet.length} in range)
              </p>
              <p className="text-[11px] text-slate-500">
                High-demand routes can operate multiple aircraft simultaneously. Daily market demand ({route.dailyDemand.toLocaleString()} pax/day) is shared across all assigned jets.
              </p>

              {compatibleFleet.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No fleet aircraft can fly {Math.round(route.distanceKm)} km.</p>
              ) : (
                compatibleFleet.map(ac => {
                  const isAssignedHere = assignedIds.includes(ac.id);
                  return (
                    <div
                      key={ac.id}
                      className={`p-3 rounded-lg border text-xs transition-all flex items-center justify-between gap-3 ${
                        isAssignedHere
                          ? 'bg-sky-900/30 border-sky-600 text-sky-100'
                          : 'bg-[#111827] border-[#1e293b] text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold flex items-center gap-2">
                          <span className="font-mono text-sky-400">{ac.registration}</span>
                          <span className="truncate">{ac.modelName}</span>
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {ac.category === 'cargo' ? `${ac.cargoCapacity}t cargo` : `${ac.totalSeats} seats`} · Cond {Math.round(ac.condition * 100)}% ·{' '}
                          {isAssignedHere ? 'Assigned to this route' : ac.assignedRouteLabel ? `Currently on ${ac.assignedRouteLabel}` : 'Idle'}
                        </div>
                      </div>

                      {isAssignedHere ? (
                        <Button size="xs" variant="danger" onClick={() => unassignAircraft(ac.id)}>
                          <Unlink size={12} /> Remove
                        </Button>
                      ) : (
                        <Button size="xs" variant="primary" onClick={() => assignAircraftToRoute(ac.id, route.id)}>
                          <Plus size={12} /> Add
                        </Button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'analysis' && <RouteAnalysis route={route} />}
      </div>
    </aside>
  );
}
