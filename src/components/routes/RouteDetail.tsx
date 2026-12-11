'use client';
// src/components/routes/RouteDetail.tsx
import { useState, useEffect } from 'react';
import { X, Plane, DollarSign, BarChart3, Calendar, Pause, Play, Trash2, Plus, Unlink, Clock, ArrowRight, Armchair, Megaphone } from 'lucide-react';
import type { Route } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { useUIStore } from '../../store/uiStore';
import { AIRPORTS_BY_IATA } from '../../data/airports';
import { GAME_CONFIG } from '../../data/gameConfig';
import { formatCurrency, formatDuration, formatTicketPrice, calculateDistance, getCountryFlag, cn } from '../../lib/utils';
import { sampleDayFraction } from '../../lib/simClock';
import { formatHourHHMM, getDepartureTimeOptions, getEffectiveRouteLegs, getEffectiveRouteWaypoints, resolveRunwaySchedules, generateRouteSchedule } from '../../engine/FlightSchedule';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmModal } from '../ui/ConfirmModal';
import PricingPanel from './PricingPanel';
import RouteAnalysis from './RouteAnalysis';
import CabinConfigurator from '../fleet/CabinConfigurator';

const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface RouteDetailProps {
  route: Route;
  onClose: () => void;
}

export default function RouteDetail({ route, onClose }: RouteDetailProps) {
  const [tab, setTab] = useState<'overview' | 'timetable' | 'cabin' | 'pricing' | 'schedule' | 'analysis'>('overview');
  const [selectedCabinModelId, setSelectedCabinModelId] = useState<string>('');
  const [confirmCloseRoute, setConfirmCloseRoute] = useState(false);
  const {
    cash,
    fleet,
    routes,
    competitors,
    gameDate,
    isPaused,
    isRunning,
    gameSpeed,
    assignAircraftToRoute,
    unassignAircraft,
    unassignAircraftFromRoute,
    updateFlightFrequency,
    updateDepartureHour,
    updateReturnDepartureHour,
    updateFlightNumberTime,
    updateRouteModelCabinConfig,
    suspendRoute,
    resumeRoute,
    closeRoute,
    launchRoutePromo,
    setRoutePricingStrategy,
  } = useGameStore();
  const ticketCurrency = useUIStore(s => s.ticketCurrency);
  const language = useUIStore(s => s.language);
  const selectRoute = useUIStore(s => s.selectRoute);
  const setView = useUIStore(s => s.setView);
  const isId = language === 'id';

  const [currentHour, setCurrentHour] = useState(6);
  useEffect(() => {
    const update = () => {
      const frac = sampleDayFraction(isPaused, isRunning, gameSpeed, GAME_CONFIG.realSecondsPerGameDay);
      setCurrentHour(frac * 24);
    };
    update();
    const id = setInterval(update, 400);
    return () => clearInterval(id);
  }, [isPaused, isRunning, gameSpeed]);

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

  const dayOfWeek = new Date(gameDate).getDay();
  const resolvedMap = resolveRunwaySchedules(routes, fleet, AIRPORTS_BY_IATA, dayOfWeek, true);
  const dailySchedule = resolvedMap.get(route.id) ?? generateRouteSchedule(route, assignedAircraftList, dayOfWeek, true);
  const dayNames = isId ? DAY_NAMES_ID : DAY_NAMES_EN;
  const operatingDaysLabel = dailySchedule.operatingDaysIndices.length === 7
    ? (isId ? 'Setiap Hari (Sen–Min)' : 'Daily (Mon–Sun)')
    : dailySchedule.operatingDaysIndices.map(d => dayNames[d]).join(', ');

  const effectiveWaypoints = getEffectiveRouteWaypoints(route, assignedAircraftList);
  const effectiveLegs = getEffectiveRouteLegs(route, assignedAircraftList);

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-30 xl:hidden"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[440px] xl:static xl:w-[440px] 2xl:w-[480px] flex-shrink-0 bg-[#0d1529] border-l border-[#1e293b] flex flex-col h-full overflow-hidden shadow-2xl xl:shadow-none">
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#1e293b] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-base font-bold text-sky-400">{route.flightNumber}</span>
              <span className="text-white font-bold inline-flex items-center gap-1 flex-wrap font-mono text-sm">
                {effectiveWaypoints.map((code, idx) => (
                  <span key={`${code}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 && <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                    <span>{code}</span>
                  </span>
                ))}
              </span>
              <Badge variant={route.status === 'active' ? 'active' : 'warning'} dot>{route.status}</Badge>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {origin?.city} to {dest?.city} · {Math.round(route.distanceKm).toLocaleString()} km ({formatDuration(route.flightDurationHours)})
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2235] shrink-0">
            <X size={16} />
          </button>
        </div>

      {/* Tabs */}
      <div className="px-3 pt-3 border-b border-[#1e293b] flex gap-0.5 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: Plane },
          { id: 'timetable', label: isId ? `Jadwal (${dailySchedule.tripsToday}× PP)` : `Schedule (${dailySchedule.tripsToday}× RT)`, icon: Clock },
          { id: 'cabin', label: isId ? 'Kursi' : 'Seats', icon: Armchair },
          { id: 'pricing', label: 'Pricing', icon: DollarSign },
          { id: 'schedule', label: `Fleet (${assignedAircraftList.length})`, icon: Calendar },
          { id: 'analysis', label: 'Analysis', icon: BarChart3 },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex items-center gap-1 px-2.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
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

            {/* Route Flash Sale / Marketing Promo */}
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-[#FBBF24]" />
                  {isId ? 'Kampanye Promo Rute (+22% Demand)' : 'Route Marketing Promo (+22% Demand)'}
                </p>
                <p className="text-slate-400 mt-0.5">
                  {(route.promoDaysRemaining ?? 0) > 0
                    ? `${isId ? 'Promo aktif' : 'Promo active'}: ${route.promoDaysRemaining} ${isId ? 'hari lagi' : 'days left'}`
                    : (isId ? 'Dorong okupansi rute selama 14 hari.' : 'Boost route passenger demand for 14 days.')}
                </p>
              </div>
              <Button
                size="xs"
                variant={(route.promoDaysRemaining ?? 0) > 0 ? 'outline' : 'primary'}
                disabled={(route.promoDaysRemaining ?? 0) > 0 || cash < (route.type === 'international' ? 350_000 : 150_000)}
                onClick={() => launchRoutePromo(route.id)}
              >
                {(route.promoDaysRemaining ?? 0) > 0
                  ? `${route.promoDaysRemaining}d`
                  : `Promo (${formatCurrency(route.type === 'international' ? 350_000 : 150_000, 'USD', true)})`}
              </Button>
            </div>

            {/* Dynamic Auto-Pricing Strategy */}
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-200">
                  {isId ? 'Strategi Harga Otomatis' : 'Dynamic Auto-Pricing'}
                </p>
                <span className="text-[11px] font-mono text-sky-400">
                  {route.pricingStrategy ?? 'manual'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {([
                  { id: 'manual', label: 'Manual' },
                  { id: 'undercut', label: isId ? 'Banting (-12%)' : 'Undercut (-12%)' },
                  { id: 'match_market', label: isId ? 'Ikuti Pasar' : 'Match Market' },
                  { id: 'premium_yield', label: isId ? 'Premium (+16%)' : 'Premium (+16%)' },
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRoutePricingStrategy(route.id, opt.id)}
                    className={cn(
                      'py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all',
                      (route.pricingStrategy ?? 'manual') === opt.id
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#0a0f1e] border-[#1e293b] text-slate-400 hover:border-slate-600'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 text-xs space-y-2.5">
              <p className="font-semibold text-slate-300">
                {isId ? `Segmen Rute (${effectiveLegs.length} Leg)` : `Route Segments (${effectiveLegs.length} Legs)`}
              </p>
              <div className="space-y-1.5">
                {effectiveLegs.map((leg) => {
                  const fromAp = AIRPORTS_BY_IATA[leg.fromIata];
                  const toAp = AIRPORTS_BY_IATA[leg.toIata];
                  const segKm = fromAp && toAp ? Math.round(calculateDistance(fromAp.lat, fromAp.lng, toAp.lat, toAp.lng)) : Math.round(route.distanceKm);
                  return (
                    <div
                      key={`detail-leg-${leg.legIndex}`}
                      className="flex items-center justify-between gap-2 bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-mono text-slate-500">#{leg.legIndex + 1}</span>
                        <span className="font-mono font-bold text-slate-100 inline-flex items-center gap-1.5">
                          <span>{getCountryFlag(fromAp?.countryCode ?? '')} {leg.fromIata}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>{getCountryFlag(toAp?.countryCode ?? '')} {leg.toIata}</span>
                        </span>
                        <span className="text-slate-400 truncate hidden sm:inline">
                          ({fromAp?.city ?? leg.fromIata} → {toAp?.city ?? leg.toIata})
                        </span>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">{segKm.toLocaleString()} km</span>
                    </div>
                  );
                })}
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
                          onClick={() => unassignAircraftFromRoute(ac.id, route.id)}
                          title="Unassign from this route"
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
              <Button variant="danger" onClick={() => setConfirmCloseRoute(true)}>
                <Trash2 size={14} /> Close
              </Button>
            </div>

            <ConfirmModal
              isOpen={confirmCloseRoute}
              onClose={() => setConfirmCloseRoute(false)}
              onConfirm={() => {
                closeRoute(route.id);
                onClose();
              }}
              title={isId ? `Tutup Rute ${route.originIata} ↔ ${route.destIata}?` : `Close Route ${route.originIata} ↔ ${route.destIata}?`}
              description={
                isId
                  ? `Menutup rute ${route.flightNumber} akan menghentikan seluruh penerbangan, melepas ${assignedAircraftList.length} pesawat yang terpasang, dan menghapus riwayat performa rute ini secara permanen.`
                  : `Closing route ${route.flightNumber} will halt all flights, unassign ${assignedAircraftList.length} aircraft, and permanently remove route performance history.`
              }
              confirmLabel={isId ? 'Ya, Tutup Rute' : 'Yes, Close Route'}
              cancelLabel={isId ? 'Batal' : 'Cancel'}
              impacts={[
                {
                  label: isId ? 'Pendapatan Bulanan Hilang' : 'Monthly Revenue Lost',
                  value: `-${formatCurrency(route.monthlyRevenue)}/mo`,
                  tone: 'loss',
                },
                {
                  label: isId ? 'Estimasi Profit/Bln' : 'Est. Monthly Profit',
                  value: `${route.monthlyProfit >= 0 ? '+' : ''}${formatCurrency(route.monthlyProfit)}/mo`,
                  tone: route.monthlyProfit >= 0 ? 'warning' : 'gain',
                },
                {
                  label: isId ? 'Armada Dilepas' : 'Aircraft Unassigned',
                  value: `${assignedAircraftList.length} unit`,
                  tone: 'neutral',
                },
              ]}
            />
          </div>
        )}

        {tab === 'timetable' && (
          <div className="space-y-4">
            <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                  <p className="text-slate-500">{isId ? 'PP / Hari' : 'Round-Trips / Day'}</p>
                  <p className="text-base font-bold font-mono text-sky-400">{dailySchedule.tripsToday}× PP</p>
                </div>
                <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                  <p className="text-slate-500">{isId ? 'Total Penerbangan' : 'Flights / Day'}</p>
                  <p className="text-base font-bold font-mono text-slate-100">{dailySchedule.totalLegsToday} leg</p>
                </div>
                <div className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg p-2.5">
                  <p className="text-slate-500">{isId ? 'Rata-rata / Hari' : 'Avg PP / Day'}</p>
                  <p className="text-base font-bold font-mono text-emerald-400">{dailySchedule.roundTripsPerDayAvg}×</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-[#1e293b]">
                <span className="text-slate-400">{isId ? 'Hari Beroperasi:' : 'Operating Days:'}</span>
                <span className="font-semibold text-slate-200">{operatingDaysLabel}</span>
              </div>

              <div className="flex items-center justify-between text-xs gap-3 pt-1 border-t border-[#1e293b]">
                <div>
                  <span className="text-slate-300 font-medium block">
                    {isId ? 'Jam Berangkat Pertama' : 'First Departure Hour'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {route.originIata}: {origin?.runways ?? 1} Runway · Maks {(origin?.runways ?? 1) * 4} gerak/jam
                  </span>
                </div>
                <select
                  value={route.departureHour ?? 7}
                  onChange={(e) => updateDepartureHour(route.id, Number(e.target.value))}
                  className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs font-mono text-sky-400"
                >
                  {getDepartureTimeOptions(route.departureHour ?? 7).map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {!route.isOneWay && (
                <div className="flex items-center justify-between text-xs gap-3 pt-1 border-t border-[#1e293b]">
                  <div>
                    <span className="text-slate-300 font-medium block">
                      {isId ? 'Jam Pulang (Turnaround)' : 'Return Departure Hour'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {isId ? 'Mis. berangkat 05:00, pulang 17:00' : 'Auto fastest or fixed return time'}
                    </span>
                  </div>
                  <select
                    value={route.returnDepartureHour == null ? 'auto' : String(route.returnDepartureHour)}
                    onChange={(e) => updateReturnDepartureHour(route.id, e.target.value === 'auto' ? null : Number(e.target.value))}
                    className="bg-[#0a0f1e] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-400"
                  >
                    <option value="auto">{isId ? 'Auto (Tercepat)' : 'Auto (Fastest)'}</option>
                    {getDepartureTimeOptions(route.returnDepartureHour ?? undefined).map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <Button
                size="xs"
                variant="primary"
                className="w-full"
                onClick={() => {
                  selectRoute(route.id);
                  setView('flight-schedule');
                }}
              >
                <Clock size={12} /> {isId ? 'Buka Tampilan Jadwal Lengkap & Rotasi Pesawat' : 'Open Full Flight Schedule & Rotation View'}
              </Button>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {isId ? 'Jadwal Terbang Harian (Pulang–Pergi)' : 'Daily Round-Trip Timetable (PP)'}
              </p>

              {dailySchedule.roundTrips.map((trip) => {
                const tripLegs = trip.legs?.length ? trip.legs : [trip.outbound, trip.returnLeg];
                const isInWindow = (start: number, end: number) =>
                  (currentHour >= start && currentHour < end) ||
                  (currentHour + 24 >= start && currentHour + 24 < end);

                const anyLive = route.status === 'active' && tripLegs.some(l => isInWindow(l.departHour, l.arriveHour));

                return (
                  <div
                    key={`${trip.tripIndex}-${trip.aircraftId}`}
                    className={cn(
                      'bg-[#111827] border rounded-xl p-3.5 text-xs space-y-2',
                      anyLive ? 'border-sky-500/70' : 'border-[#1e293b]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono font-bold">
                          #{trip.tripIndex} ({tripLegs.length} leg)
                        </span>
                        <span className="font-mono text-slate-200 font-semibold truncate">
                          {trip.aircraftReg}
                        </span>
                        <span className="text-slate-500 truncate">{trip.aircraftModel}</span>
                      </div>
                      {anyLive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-900/40 border border-emerald-600/50 text-emerald-300 shrink-0">
                          ● {isId ? 'TERBANG' : 'IN FLIGHT'}
                        </span>
                      )}
                    </div>

                    {tripLegs.map((leg, lIdx) => {
                      const dep = formatHourHHMM(leg.departHour);
                      const arr = formatHourHHMM(leg.arriveHour);
                      const legLive = route.status === 'active' && isInWindow(leg.departHour, leg.arriveHour);
                      const isReturnLeg = leg.direction === 'return';
                      const nextLeg = tripLegs[lIdx + 1];
                      const nextTransitLive = nextLeg && route.status === 'active' && isInWindow(leg.arriveHour, nextLeg.departHour);

                      return (
                        <div key={leg.legId} className="space-y-1.5">
                          <div className={cn(
                            'flex items-center justify-between rounded-lg px-3 py-2 border',
                            legLive
                              ? (isReturnLeg ? 'bg-cyan-900/25 border-cyan-600/50' : 'bg-sky-900/25 border-sky-600/50')
                              : 'bg-[#0a0f1e] border-[#1e293b]'
                          )}>
                            <div className="flex items-center gap-2">
                              <span className={cn('text-[10px] font-bold uppercase w-14', isReturnLeg ? 'text-cyan-400' : 'text-blue-400')}>
                                Leg {lIdx + 1}
                              </span>
                              <span className="font-mono text-slate-300">{leg.flightNumber}</span>
                              <span className="font-mono font-bold text-white flex items-center gap-1">
                                {leg.fromIata} <ArrowRight size={11} className={isReturnLeg ? 'text-cyan-400' : 'text-blue-400'} /> {leg.toIata}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {leg.runwayNumber && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                  RWY {leg.runwayNumber}{leg.atcDelayMinutes ? ` · +${leg.atcDelayMinutes}m` : ''}
                                </span>
                              )}
                              {(() => {
                                const roundedDep = Math.round((((leg.departHour % 24) + 24) % 24) * 4) / 4;
                                const isCustom = route.flightOverrides?.[leg.flightNumber] != null;
                                return (
                                  <>
                                    <select
                                      title={`Atur jam terbang ${leg.flightNumber}`}
                                      value={roundedDep}
                                      onChange={(e) => updateFlightNumberTime(route.id, leg.flightNumber, Number(e.target.value))}
                                      className={cn(
                                        'bg-[#111827] border rounded px-1.5 py-0.5 font-mono text-[11px] font-bold',
                                        isCustom ? 'border-amber-500/60 text-amber-300' : 'border-[#1e293b] text-sky-400'
                                      )}
                                    >
                                      {getDepartureTimeOptions(roundedDep).map((opt) => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                      ))}
                                    </select>
                                    {isCustom && (
                                      <button
                                        type="button"
                                        onClick={() => updateFlightNumberTime(route.id, leg.flightNumber, null)}
                                        className="text-[10px] px-1 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-amber-300"
                                      >
                                        Auto
                                      </button>
                                    )}
                                  </>
                                );
                              })()}
                              <span className="font-mono text-slate-200">
                                {dep.nextDay ? '+1 ' : ''}→ {arr.time}{arr.nextDay ? '+1' : ''}
                              </span>
                            </div>
                          </div>
                          {nextLeg && (() => {
                            const gapMins = Math.max(0, Math.round((nextLeg.departHour - leg.arriveHour) * 60));
                            const gapLabel = gapMins >= 60 ? `${Math.floor(gapMins / 60)}h ${gapMins % 60}m` : `${gapMins} min`;
                            return (
                              <div className={cn('text-center text-[10px]', nextTransitLive ? 'text-amber-300 font-semibold' : 'text-slate-500')}>
                                {nextTransitLive ? '● ' : ''}Turnaround {gapLabel} @ {leg.toIata}
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'cabin' && (() => {
          const modelGroups = Array.from(
            assignedAircraftList.reduce((map, ac) => {
              const list = map.get(ac.modelId) ?? [];
              list.push(ac);
              map.set(ac.modelId, list);
              return map;
            }, new Map<string, typeof assignedAircraftList>())
          );

          if (modelGroups.length === 0) {
            return (
              <div className="bg-[#111827] border border-[#1e293b] rounded-xl p-6 text-center text-xs text-slate-400">
                {isId
                  ? 'Tugaskan minimal 1 pesawat ke rute ini terlebih dahulu di tab Fleet untuk mengatur kursi khusus rute ini.'
                  : 'Assign at least 1 aircraft on the Fleet tab to configure seat layout for this route.'}
              </div>
            );
          }

          const activeModelId = modelGroups.some(([id]) => id === selectedCabinModelId)
            ? selectedCabinModelId
            : modelGroups[0][0];
          const groupAircraft = modelGroups.find(([id]) => id === activeModelId)![1];
          const repAc = groupAircraft[0];
          const override = route.cabinOverrides?.[activeModelId];
          const effectiveAircraft = override
            ? {
                ...repAc,
                cabinConfig: override,
                economySeats: override.find(c => c.class === 'economy')?.seats ?? 0,
                businessSeats: override.find(c => c.class === 'business')?.seats ?? 0,
                firstSeats: override.find(c => c.class === 'first')?.seats ?? 0,
                totalSeats: override.reduce((s, c) => s + c.seats, 0),
              }
            : repAc;

          return (
            <div className="space-y-4">
              {modelGroups.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {modelGroups.map(([mId, list]) => (
                    <button
                      key={mId}
                      onClick={() => setSelectedCabinModelId(mId)}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs border font-medium transition-all',
                        activeModelId === mId
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-[#111827] border-[#1e293b] text-slate-300 hover:text-white'
                      )}
                    >
                      {list[0].modelName} ({list.length})
                    </button>
                  ))}
                </div>
              )}

              <CabinConfigurator
                aircraft={effectiveAircraft}
                contextKey={`route:${route.id}:model:${activeModelId}`}
                scopeNote={
                  isId
                    ? `Khusus Rute ${route.originIata} ↔ ${route.destIata} · Tipe ${repAc.modelName} (${groupAircraft.length} unit di rute ini). Tidak mengubah pesawat tipe sama di rute lain.`
                    : `Scoped strictly to ${route.originIata} ↔ ${route.destIata} · ${repAc.modelName} (${groupAircraft.length} unit(s) on this route). Other routes remain unchanged.`
                }
                onSave={(cfg) => updateRouteModelCabinConfig(route.id, activeModelId, cfg)}
              />
            </div>
          );
        })()}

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
                        <Button size="xs" variant="danger" onClick={() => unassignAircraftFromRoute(ac.id, route.id)}>
                          <Unlink size={12} /> Remove
                        </Button>
                      ) : (
                        <Button size="xs" variant="primary" onClick={() => assignAircraftToRoute(ac.id, route.id, { keepExisting: true })}>
                          <Plus size={12} /> {ac.assignedRouteId ? 'Multi-Assign' : 'Add'}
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
    </>
  );
}
